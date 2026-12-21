"""Marketplace rules: cart pricing, coupons, checkout, the fulfilment state machine, refunds,
vendor balances and the loaders that feed the AI indexes."""

from __future__ import annotations

import math
import secrets
from dataclasses import dataclass, field
from datetime import datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from .ai import recommend, search
from .ai.risk import OrderSignals, score_order
from .config import get_settings
from .models import (
    NOT_SALES,
    Category,
    Coupon,
    CouponKind,
    FulfilmentStatus,
    Notification,
    Order,
    OrderEvent,
    OrderItem,
    PaymentMethod,
    PaymentStatus,
    Payout,
    PayoutStatus,
    Product,
    ProductStatus,
    ReturnRequest,
    ReturnStatus,
    Role,
    Store,
    StoreOrder,
    StoreStatus,
    User,
    Variant,
    utcnow,
)
from .realtime import hub

HIGH_RESALE = {"phones", "laptops", "cameras", "wearables"}


def money(value: float) -> float:
    return round(value + 1e-9, 2)


# ── Notifications (stored, then pushed live after commit) ───────────────


def notify(db: Session, user_id: int | None, kind: str, title: str, body: str = "", link: str | None = None) -> None:
    if user_id is None:
        return
    n = Notification(user_id=user_id, kind=kind, title=title, body=body[:400], link=link)
    db.add(n)
    db.info.setdefault("outbox", []).append(n)


def commit(db: Session) -> None:
    """Commit, then push the notifications created in this unit of work to online users."""
    outbox: list[Notification] = db.info.pop("outbox", [])
    db.commit()
    for n in outbox:
        hub.publish(
            n.user_id,
            {
                "type": "notification",
                "notification": {
                    "id": n.id,
                    "kind": n.kind,
                    "title": n.title,
                    "body": n.body,
                    "link": n.link,
                    "read": False,
                    "created_at": n.created_at.isoformat(),
                },
            },
        )


def admins(db: Session) -> list[int]:
    return list(db.scalars(select(User.id).where(User.role == Role.admin, User.active.is_(True))))


# ── Catalogue visibility ────────────────────────────────────────────────


def public_products():
    """Products a shopper may see: active, from an approved store."""
    return (
        select(Product)
        .join(Store, Store.id == Product.store_id)
        .where(Product.status == ProductStatus.active, Store.status == StoreStatus.approved)
    )


def catalogue_changed() -> None:
    search.registry.invalidate()
    recommend.registry.invalidate()


def refresh_rating(db: Session, product: Product) -> None:
    from .models import Review  # local import keeps the model list above readable

    avg, count = db.execute(
        select(func.avg(Review.rating), func.count(Review.id)).where(Review.product_id == product.id)
    ).one()
    product.rating_avg = round(float(avg or 0), 2)
    product.rating_count = int(count or 0)


# ── Cart quote ──────────────────────────────────────────────────────────


@dataclass
class QuoteLine:
    variant: Variant
    quantity: int
    issue: str | None = None  # unavailable | out_of_stock | limited
    available: int = 0

    @property
    def product(self) -> Product:
        return self.variant.product

    @property
    def unit_price(self) -> float:
        return self.variant.price

    @property
    def line_total(self) -> float:
        return money(self.unit_price * self.quantity)


@dataclass
class StoreQuote:
    store: Store
    lines: list[QuoteLine]
    subtotal: float = 0
    shipping: float = 0
    store_discount: float = 0
    platform_discount: float = 0
    commission: float = 0
    free_shipping_gap: float | None = None

    @property
    def total(self) -> float:
        return money(self.subtotal + self.shipping - self.store_discount - self.platform_discount)


@dataclass
class Quote:
    stores: list[StoreQuote] = field(default_factory=list)
    coupon: Coupon | None = None
    coupon_message: str | None = None
    issues: list[str] = field(default_factory=list)

    @property
    def subtotal(self) -> float:
        return money(sum(s.subtotal for s in self.stores))

    @property
    def shipping(self) -> float:
        return money(sum(s.shipping for s in self.stores))

    @property
    def discount(self) -> float:
        return money(sum(s.store_discount + s.platform_discount for s in self.stores))

    @property
    def total(self) -> float:
        return money(self.subtotal + self.shipping - self.discount)


def _coupon_discount(coupon: Coupon, base: float) -> float:
    amount = base * coupon.value / 100 if coupon.kind == CouponKind.percent else coupon.value
    if coupon.max_discount:
        amount = min(amount, coupon.max_discount)
    return money(min(amount, base))


def find_coupon(db: Session, code: str | None, now: datetime) -> tuple[Coupon | None, str | None]:
    if not code:
        return None, None
    coupon = db.scalar(select(Coupon).where(func.upper(Coupon.code) == code.strip().upper()))
    if coupon is None or not coupon.active:
        return None, "invalid"
    if (coupon.starts_at and now < coupon.starts_at) or (coupon.ends_at and now > coupon.ends_at):
        return None, "expired"
    if coupon.usage_limit is not None and coupon.used_count >= coupon.usage_limit:
        return None, "used_up"
    if coupon.store and coupon.store.status != StoreStatus.approved:
        return None, "invalid"
    return coupon, None


def build_quote(db: Session, items: list[tuple[int, int]], coupon_code: str | None = None) -> Quote:
    now = utcnow()
    wanted: dict[int, int] = {}
    for variant_id, qty in items:
        if qty > 0:
            wanted[variant_id] = min(wanted.get(variant_id, 0) + qty, 20)
    variants = {
        v.id: v
        for v in db.scalars(
            select(Variant)
            .where(Variant.id.in_(wanted))
            .options(selectinload(Variant.product).selectinload(Product.store))
            .options(selectinload(Variant.product).selectinload(Product.category))
        )
    }
    quote = Quote()
    by_store: dict[int, StoreQuote] = {}
    for variant_id, qty in wanted.items():
        v = variants.get(variant_id)
        if v is None:
            quote.issues.append(f"Item {variant_id} no longer exists")
            continue
        line = QuoteLine(v, qty, available=v.stock)
        visible = v.product.status == ProductStatus.active and v.product.store.status == StoreStatus.approved
        if not visible:
            line.issue = "unavailable"
        elif v.stock <= 0:
            line.issue = "out_of_stock"
        elif v.stock < qty:
            line.issue = "limited"
        sq = by_store.setdefault(v.product.store_id, StoreQuote(v.product.store, []))
        sq.lines.append(line)
    for sq in by_store.values():
        billable = [line for line in sq.lines if line.issue is None]
        sq.subtotal = money(sum(line.line_total for line in billable))
        sq.commission = money(sum(line.line_total * line.product.category.commission_rate for line in billable))
        threshold = sq.store.free_shipping_over
        if sq.subtotal == 0 or threshold is not None and sq.subtotal >= threshold:
            sq.shipping = 0
        else:
            sq.shipping = sq.store.shipping_fee
            if threshold is not None:
                sq.free_shipping_gap = money(threshold - sq.subtotal)
        quote.stores.append(sq)
    quote.stores.sort(key=lambda s: s.store.name_en)

    coupon, error = find_coupon(db, coupon_code, now)
    if error:
        quote.coupon_message = error
    elif coupon is not None:
        if coupon.store_id is not None:
            target = next((s for s in quote.stores if s.store.id == coupon.store_id), None)
            if target is None:
                quote.coupon_message = "not_applicable"
            elif target.subtotal < coupon.min_subtotal:
                quote.coupon_message = "min_subtotal"
            else:
                target.store_discount = _coupon_discount(coupon, target.subtotal)
                quote.coupon = coupon
        else:
            base = quote.subtotal
            if base < coupon.min_subtotal or base == 0:
                quote.coupon_message = "min_subtotal"
            else:
                amount = _coupon_discount(coupon, base)
                allocated = 0.0
                payable = [s for s in quote.stores if s.subtotal > 0]
                for k, s in enumerate(payable):  # split by goods value; the last store takes the rounding
                    share = money(amount - allocated) if k == len(payable) - 1 else money(amount * s.subtotal / base)
                    s.platform_discount = share
                    allocated += share
                quote.coupon = coupon
    return quote


# ── Checkout ────────────────────────────────────────────────────────────


def order_number(db: Session, now: datetime) -> str:
    count = db.scalar(select(func.count(Order.id))) or 0
    return f"TJ-{now:%y%m}-{count + 1:05d}-{secrets.token_hex(1).upper()}"


def risk_for(db: Session, customer: User, quote: Quote, method: PaymentMethod, city: str, now: datetime):
    history = list(
        db.scalars(select(Order).where(Order.customer_id == customer.id).order_by(Order.created_at.desc()).limit(50))
    )
    refunds = sum(1 for o in history if o.refunded > 0)
    resale_value = sum(
        line.line_total
        for s in quote.stores
        for line in s.lines
        if line.issue is None and line.product.category.slug in HIGH_RESALE
    )
    signals = OrderSignals(
        total=quote.total,
        payment_method=method.value,
        max_quantity=max((line.quantity for s in quote.stores for line in s.lines), default=0),
        electronics_share=resale_value / quote.subtotal if quote.subtotal else 0,
        account_age_days=(now - customer.created_at).total_seconds() / 86400,
        previous_orders=len(history),
        previous_average=sum(o.total for o in history) / len(history) if history else 0,
        previous_refunds=refunds,
        orders_last_hour=sum(1 for o in history if (now - o.created_at) <= timedelta(hours=1)),
        city_matches_profile=not customer.city or customer.city.lower() == city.lower(),
        created_at=now,
    )
    return score_order(signals)


def place_order(db: Session, customer: User, quote: Quote, address: dict, method: PaymentMethod) -> Order:
    problems = [line for s in quote.stores for line in s.lines if line.issue]
    if problems:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            {
                "message": "Some items changed",
                "items": [{"variant_id": p.variant.id, "issue": p.issue} for p in problems],
            },
        )
    if not quote.stores or quote.subtotal <= 0:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Your cart is empty")
    now = utcnow()
    risk = risk_for(db, customer, quote, method, address.get("city", ""), now)
    held = risk.score >= get_settings().risk_hold_threshold
    order = Order(
        number=order_number(db, now),
        customer_id=customer.id,
        address=address,
        payment_method=method,
        payment_status=PaymentStatus.pending if method == PaymentMethod.cod else PaymentStatus.paid,
        coupon_code=quote.coupon.code if quote.coupon else None,
        subtotal=quote.subtotal,
        shipping=quote.shipping,
        discount=quote.discount,
        total=quote.total,
        risk_score=risk.score,
        risk_reasons=risk.reasons,
        created_at=now,
    )
    db.add(order)
    for sq in quote.stores:
        if sq.subtotal <= 0:
            continue
        so = StoreOrder(
            store_id=sq.store.id,
            status=FulfilmentStatus.on_hold if held else FulfilmentStatus.pending,
            subtotal=sq.subtotal,
            shipping=sq.shipping,
            store_discount=sq.store_discount,
            platform_discount=sq.platform_discount,
            commission=sq.commission,
            created_at=now,
        )
        order.store_orders.append(so)
        for line in sq.lines:
            # Guarded decrement: two shoppers racing for the last unit cannot both win it.
            updated = db.execute(
                Variant.__table__.update()
                .where(Variant.id == line.variant.id, Variant.stock >= line.quantity)
                .values(stock=Variant.stock - line.quantity)
            )
            if updated.rowcount != 1:
                db.rollback()
                raise HTTPException(status.HTTP_409_CONFLICT, f"{line.product.title_en} just sold out")
            db.expire(line.variant, ["stock"])
            line.product.sold_count += line.quantity
            so.items.append(
                OrderItem(
                    product_id=line.product.id,
                    variant_id=line.variant.id,
                    title=line.product.title_en,
                    variant_label=line.variant.label,
                    image=(line.product.images or [None])[0],
                    unit_price=line.unit_price,
                    quantity=line.quantity,
                    commission_rate=line.product.category.commission_rate,
                )
            )
        so.events.append(
            OrderEvent(status="on_hold" if held else "placed", note="Waiting for a risk review" if held else None)
        )
    if quote.coupon:
        quote.coupon.used_count += 1
    db.flush()
    if held:
        for admin_id in admins(db):
            notify(
                db,
                admin_id,
                "risk",
                f"Order {order.number} held for review",
                f"Risk score {risk.score}: {risk.reasons[0]['en'] if risk.reasons else ''}",
                "/app/risk",
            )
    else:
        announce_to_vendors(db, order)
    notify(
        db, customer.id, "order", f"Order {order.number} confirmed", f"{order.total:.2f} JOD", f"/app/orders/{order.id}"
    )
    recommend.registry.invalidate()
    return order


def announce_to_vendors(db: Session, order: Order) -> None:
    for so in order.store_orders:
        units = sum(i.quantity for i in so.items)
        notify(
            db,
            so.store.owner_id if so.store else db.get(Store, so.store_id).owner_id,
            "order",
            f"New order {order.number}",
            f"{units} item(s) · {so.subtotal:.2f} JOD",
            f"/app/orders/{so.id}",
        )


# ── Fulfilment ──────────────────────────────────────────────────────────

TRANSITIONS: dict[FulfilmentStatus, set[FulfilmentStatus]] = {
    FulfilmentStatus.on_hold: {FulfilmentStatus.pending, FulfilmentStatus.cancelled},
    FulfilmentStatus.pending: {FulfilmentStatus.processing, FulfilmentStatus.cancelled},
    FulfilmentStatus.processing: {FulfilmentStatus.shipped, FulfilmentStatus.cancelled},
    FulfilmentStatus.shipped: {FulfilmentStatus.delivered},
    FulfilmentStatus.delivered: set(),
    FulfilmentStatus.cancelled: set(),
}
CARRIERS = ("Aramex", "SMSA", "Jordan Post", "Naqel")


def move(db: Session, so: StoreOrder, target: FulfilmentStatus, note: str | None = None, **extra) -> StoreOrder:
    if target not in TRANSITIONS[so.status]:
        raise HTTPException(status.HTTP_409_CONFLICT, f"Cannot move an order from {so.status.value} to {target.value}")
    now = utcnow()
    so.status = target
    if target == FulfilmentStatus.shipped:
        so.carrier = extra.get("carrier") or CARRIERS[so.id % len(CARRIERS)]
        so.tracking_number = extra.get("tracking_number") or f"{so.carrier[:2].upper()}{secrets.randbelow(10**9):09d}"
        so.shipped_at = now
    elif target == FulfilmentStatus.delivered:
        so.delivered_at = now
    elif target == FulfilmentStatus.cancelled:
        restock(so.items)
        refund(so.order, so.payable)
    so.events.append(OrderEvent(status=target.value, note=note, created_at=now))
    order = so.order
    live = [s for s in order.store_orders if s.status != FulfilmentStatus.cancelled]
    if order.payment_method == PaymentMethod.cod and live and all(s.status == FulfilmentStatus.delivered for s in live):
        order.payment_status = PaymentStatus.paid  # cash collected with the last parcel
    labels = {
        FulfilmentStatus.processing: "is being prepared",
        FulfilmentStatus.shipped: "has shipped",
        FulfilmentStatus.delivered: "was delivered",
        FulfilmentStatus.cancelled: "was cancelled",
        FulfilmentStatus.pending: "was approved",
    }
    store_name = so.store.name_en if so.store else ""
    notify(
        db,
        order.customer_id,
        "order",
        f"Your {store_name} parcel {labels.get(target, 'was updated')}",
        f"Order {order.number}"
        + (f" · {so.carrier} {so.tracking_number}" if target == FulfilmentStatus.shipped else ""),
        f"/app/orders/{order.id}",
    )
    return so


def restock(items: list[OrderItem]) -> None:
    for item in items:
        variant = item.product and next((v for v in item.product.variants if v.id == item.variant_id), None)
        if variant is not None:
            variant.stock += item.quantity
        if item.product is not None:
            item.product.sold_count = max(0, item.product.sold_count - item.quantity)


def refund(order: Order, amount: float) -> None:
    if order.payment_status == PaymentStatus.pending:  # cash on delivery: nothing was collected yet
        return
    order.refunded = money(min(order.total, order.refunded + amount))
    order.payment_status = (
        PaymentStatus.refunded if order.refunded >= order.total - 0.005 else PaymentStatus.partially_refunded
    )


def item_refund_amount(item: OrderItem) -> float:
    """The customer's money back: the line less its share of every discount on the parcel."""
    so = item.store_order
    share = (so.store_discount + so.platform_discount) / so.subtotal if so.subtotal else 0
    return money(item.line_total * (1 - share))


def vendor_refund_cost(item: OrderItem) -> float:
    """What a refund costs the vendor: the line less their own discount share, with the commission returned."""
    so = item.store_order
    share = so.store_discount / so.subtotal if so.subtotal else 0
    return money(item.line_total * (1 - share) - item.line_total * item.commission_rate)


def resolve_return(db: Session, rr: ReturnRequest, approve: bool) -> ReturnRequest:
    if rr.status != ReturnStatus.requested:
        raise HTTPException(status.HTTP_409_CONFLICT, "This return was already resolved")
    rr.status = ReturnStatus.refunded if approve else ReturnStatus.rejected
    rr.resolved_at = utcnow()
    order = rr.item.store_order.order
    if approve:
        restock([rr.item])
        if order.payment_status == PaymentStatus.pending:
            order.payment_status = PaymentStatus.paid
        refund(order, rr.amount)
    notify(
        db,
        order.customer_id,
        "return",
        f"Return {'refunded' if approve else 'declined'}: {rr.item.title}",
        f"{rr.amount:.2f} JOD" if approve else "Contact the seller for details",
        f"/app/orders/{order.id}",
    )
    return rr


# ── Vendor balance ──────────────────────────────────────────────────────


def store_balance(db: Session, store_id: int, now: datetime | None = None) -> dict:
    now = now or utcnow()
    hold = timedelta(days=get_settings().payout_hold_days)
    orders = list(
        db.scalars(
            select(StoreOrder)
            .where(StoreOrder.store_id == store_id, StoreOrder.status.not_in(NOT_SALES))
            .options(selectinload(StoreOrder.items).selectinload(OrderItem.return_request))
        )
    )
    cleared = pending = in_transit = refunds = 0.0
    for so in orders:
        if so.status == FulfilmentStatus.delivered and so.delivered_at and so.delivered_at <= now - hold:
            cleared += so.vendor_net
        elif so.status == FulfilmentStatus.delivered:
            pending += so.vendor_net
        else:
            in_transit += so.vendor_net
        for item in so.items:
            if item.return_request and item.return_request.status == ReturnStatus.refunded:
                refunds += vendor_refund_cost(item)
    payouts = list(db.scalars(select(Payout).where(Payout.store_id == store_id)))
    paid = sum(p.amount for p in payouts if p.status == PayoutStatus.paid)
    requested = sum(p.amount for p in payouts if p.status == PayoutStatus.requested)
    return {
        "available": money(max(0.0, cleared - refunds - paid - requested)),
        "pending": money(pending),
        "in_transit": money(in_transit),
        "refunds": money(refunds),
        "paid_out": money(paid),
        "requested": money(requested),
        "lifetime_net": money(cleared + pending - refunds),
    }


# ── AI index loaders ────────────────────────────────────────────────────


def _categories(db: Session) -> dict[int, Category]:
    return {c.id: c for c in db.scalars(select(Category))}


def search_docs(db: Session) -> list[search.Doc]:
    cats = _categories(db)
    products = list(db.scalars(public_products().options(selectinload(Product.variants))))
    top = max((p.sold_count for p in products), default=1) or 1
    docs = []
    for p in products:
        cat = cats[p.category_id]
        parent = cats.get(cat.parent_id) if cat.parent_id else None
        parent_names = f"{parent.name_en} {parent.name_ar}" if parent else ""
        options = " ".join(str(v) for variant in p.variants for v in variant.options.values())
        docs.append(
            search.Doc(
                id=p.id,
                title=f"{p.title_en} {p.title_ar}",
                brand=p.brand,
                category=f"{cat.name_en} {cat.name_ar} {parent_names}",
                tags=" ".join(p.tags),
                attributes=" ".join(f"{k} {v}" for k, v in p.attributes.items()) + " " + options,
                description=f"{p.description_en} {p.description_ar}",
                popularity=0.7 * math.log1p(p.sold_count) / math.log1p(top) + 0.3 * (p.rating_avg / 5),
            )
        )
    return docs


def recommender_data(db: Session) -> tuple[list[recommend.Item], list[recommend.Purchase]]:
    cats = _categories(db)
    products = list(db.scalars(public_products().options(selectinload(Product.variants))))
    top = max((p.sold_count for p in products), default=1) or 1
    items = [
        recommend.Item(
            id=p.id,
            text=f"{p.title_en} {p.title_ar} {p.brand} {cats[p.category_id].name_en} {' '.join(p.tags)}",
            category_id=p.category_id,
            parent_id=cats[p.category_id].parent_id or p.category_id,
            price=p.price,
            available=any(v.stock > 0 for v in p.variants),
            popularity=math.log1p(p.sold_count) / math.log1p(top),
        )
        for p in products
    ]
    rows = db.execute(
        select(Order.id, Order.customer_id, OrderItem.product_id, Order.created_at)
        .join(StoreOrder, StoreOrder.order_id == Order.id)
        .join(OrderItem, OrderItem.store_order_id == StoreOrder.id)
        .where(StoreOrder.status != FulfilmentStatus.cancelled)
    ).all()
    return items, [recommend.Purchase(*row) for row in rows]


def search_index(db: Session) -> search.SearchIndex:
    return search.registry.get(lambda: search_docs(db))


def recommender(db: Session) -> recommend.Recommender:
    return recommend.registry.get(lambda: recommender_data(db))
