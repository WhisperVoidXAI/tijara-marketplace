"""Seller Center: a vendor's dashboard, orders, catalogue, inventory forecast, returns, reviews,
coupons, payouts and AI listing tools. Every query is scoped to the vendor's own store."""

from __future__ import annotations

import secrets
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import selectinload

from ..ai.copy import describe, price_position
from ..ai.forecast import forecast_demand
from ..deps import DB, VendorStore, audit
from ..models import (
    NOT_SALES,
    Category,
    Coupon,
    FulfilmentStatus,
    OrderItem,
    Payout,
    PayoutStatus,
    Product,
    ProductStatus,
    ReturnRequest,
    ReturnStatus,
    Review,
    StoreOrder,
    Variant,
    utcnow,
)
from ..schemas import (
    CouponIn,
    CouponPatch,
    DescribeIn,
    NoteIn,
    PriceCheckIn,
    ProductIn,
    ProductPatch,
    ReplyIn,
    ResolveIn,
    ShipIn,
    StockIn,
    StoreSettingsIn,
)
from ..serializers import coupon_out, product_card, review_out, store_card, store_order_out, variant_out
from ..services import (
    admins,
    catalogue_changed,
    commit,
    money,
    move,
    notify,
    resolve_return,
    search_index,
    store_balance,
)

router = APIRouter(prefix="/api/vendor", tags=["vendor"])


def _so(db, store, so_id: int) -> StoreOrder:
    so = db.get(StoreOrder, so_id)
    if so is None or so.store_id != store.id:
        raise HTTPException(404, "Order not found")
    return so


def _product(db, store, product_id: int) -> Product:
    p = db.get(Product, product_id)
    if p is None or p.store_id != store.id:
        raise HTTPException(404, "Product not found")
    return p


# ── Dashboard ───────────────────────────────────────────────────────────


def _period(orders: list[StoreOrder], start: datetime, end: datetime) -> dict:
    rows = [o for o in orders if start <= o.created_at < end and o.status not in NOT_SALES]
    gross = sum(o.subtotal for o in rows)
    net = sum(o.vendor_net for o in rows)
    units = sum(i.quantity for o in rows for i in o.items)
    return {
        "revenue": money(gross),
        "net": money(net),
        "orders": len(rows),
        "units": units,
        "aov": money(gross / len(rows)) if rows else 0,
    }


@router.get("/dashboard")
def dashboard(db: DB, store: VendorStore, days: int = Query(default=30, ge=7, le=365)) -> dict:
    now = utcnow()
    start = now - timedelta(days=days)
    orders = list(
        db.scalars(
            select(StoreOrder)
            .where(StoreOrder.store_id == store.id, StoreOrder.created_at >= start - timedelta(days=days))
            .options(selectinload(StoreOrder.items))
        )
    )
    current = _period(orders, start, now + timedelta(seconds=1))  # include this second
    previous = _period(orders, start - timedelta(days=days), start)

    def change(key: str) -> float | None:
        return round((current[key] - previous[key]) / previous[key] * 100, 1) if previous[key] else None

    series: dict[date, dict] = {}
    for d in range(days):
        day = (start + timedelta(days=d + 1)).date()
        series[day] = {"date": day.isoformat(), "revenue": 0.0, "orders": 0}
    product_sales: dict[int, list] = defaultdict(lambda: [0, 0.0, ""])
    for o in orders:
        if o.created_at < start or o.status in NOT_SALES:
            continue
        bucket = series.get(o.created_at.date())
        if bucket:
            bucket["revenue"] = money(bucket["revenue"] + o.subtotal)
            bucket["orders"] += 1
        for i in o.items:
            row = product_sales[i.product_id]
            row[0] += i.quantity
            row[1] += i.line_total
            row[2] = i.title
    top_ids = sorted(product_sales, key=lambda k: -product_sales[k][1])[:6]
    images = dict(db.execute(select(Product.id, Product.images).where(Product.id.in_(top_ids))).all())
    status_counts = Counter(
        s.value for (s,) in db.execute(select(StoreOrder.status).where(StoreOrder.store_id == store.id))
    )
    views = db.scalar(select(func.sum(Product.views)).where(Product.store_id == store.id)) or 0
    rating = db.execute(
        select(func.sum(Product.rating_avg * Product.rating_count), func.sum(Product.rating_count)).where(
            Product.store_id == store.id
        )
    ).one()
    open_returns = db.scalar(
        select(func.count(ReturnRequest.id))
        .join(OrderItem, OrderItem.id == ReturnRequest.item_id)
        .join(StoreOrder, StoreOrder.id == OrderItem.store_order_id)
        .where(StoreOrder.store_id == store.id, ReturnRequest.status == ReturnStatus.requested)
    )
    unanswered = db.scalar(
        select(func.count(Review.id))
        .join(Product, Product.id == Review.product_id)
        .where(Product.store_id == store.id, Review.reply.is_(None), Review.rating <= 3)
    )
    alerts = [row for row in _inventory_rows(db, store) if row["status"] in ("out", "critical")]
    return {
        "store": store_card(store),
        "days": days,
        "kpis": {**current, "changes": {k: change(k) for k in ("revenue", "net", "orders", "aov")}},
        "series": list(series.values()),
        "top_products": [
            {
                "product_id": pid,
                "title": product_sales[pid][2],
                "units": product_sales[pid][0],
                "revenue": money(product_sales[pid][1]),
                "image": (images.get(pid) or [None])[0],
            }
            for pid in top_ids
        ],
        "status_counts": status_counts,
        "conversion": round(sum(status_counts.values()) / views * 100, 2) if views else 0,
        "rating": round((rating[0] or 0) / rating[1], 2) if rating[1] else 0,
        "reviews": int(rating[1] or 0),
        "todo": {
            "to_accept": status_counts.get("pending", 0),
            "to_ship": status_counts.get("processing", 0),
            "returns": open_returns or 0,
            "low_ratings": unanswered or 0,
            "stock_alerts": len(alerts),
        },
        "balance": store_balance(db, store.id, now),
    }


# ── Orders ──────────────────────────────────────────────────────────────


@router.get("/orders")
def orders(
    db: DB,
    store: VendorStore,
    status_filter: str | None = Query(default=None, alias="status"),
    q: str | None = Query(default=None, max_length=60),
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=100),
) -> dict:
    stmt = select(StoreOrder).where(StoreOrder.store_id == store.id)
    if status_filter:
        stmt = stmt.where(StoreOrder.status == FulfilmentStatus(status_filter))
    rows = list(
        db.scalars(
            stmt.order_by(StoreOrder.created_at.desc()).options(
                selectinload(StoreOrder.items).selectinload(OrderItem.return_request),
                selectinload(StoreOrder.events),
                selectinload(StoreOrder.order),
            )
        )
    )
    if q:
        needle = q.lower()
        rows = [
            r
            for r in rows
            if needle in r.order.number.lower() or needle in str(r.order.address.get("name", "")).lower()
        ]
    counts = Counter(s.value for (s,) in db.execute(select(StoreOrder.status).where(StoreOrder.store_id == store.id)))
    return {
        "items": [store_order_out(r, vendor=True) for r in rows[(page - 1) * size : page * size]],
        "total": len(rows),
        "counts": counts,
    }


@router.get("/orders/{so_id}")
def order(so_id: int, db: DB, store: VendorStore) -> dict:
    return store_order_out(_so(db, store, so_id), vendor=True)


@router.post("/orders/{so_id}/accept")
def accept(so_id: int, db: DB, store: VendorStore) -> dict:
    so = move(db, _so(db, store, so_id), FulfilmentStatus.processing, "Seller is preparing the parcel")
    audit(db, store.owner, "accept", "store_order", so.id)
    commit(db)
    return store_order_out(so, vendor=True)


@router.post("/orders/{so_id}/ship")
def ship(so_id: int, body: ShipIn, db: DB, store: VendorStore) -> dict:
    so = move(db, _so(db, store, so_id), FulfilmentStatus.shipped, None, **body.model_dump())
    audit(db, store.owner, "ship", "store_order", so.id, so.tracking_number)
    commit(db)
    return store_order_out(so, vendor=True)


@router.post("/orders/{so_id}/deliver")
def deliver(so_id: int, db: DB, store: VendorStore) -> dict:
    so = move(db, _so(db, store, so_id), FulfilmentStatus.delivered, "Delivered to the customer")
    audit(db, store.owner, "deliver", "store_order", so.id)
    commit(db)
    return store_order_out(so, vendor=True)


@router.post("/orders/{so_id}/cancel")
def cancel(so_id: int, body: NoteIn, db: DB, store: VendorStore) -> dict:
    so = move(db, _so(db, store, so_id), FulfilmentStatus.cancelled, body.note or "Cancelled by the seller")
    audit(db, store.owner, "cancel", "store_order", so.id, body.note)
    commit(db)
    return store_order_out(so, vendor=True)


# ── Catalogue ───────────────────────────────────────────────────────────


def _vendor_product(p: Product) -> dict:
    return {
        **product_card(p),
        "sku": p.sku,
        "status": p.status.value,
        "stock": sum(v.stock for v in p.variants),
        "views": p.views,
        "variants": [variant_out(v) for v in p.variants],
        "updated_at": p.updated_at,
    }


@router.get("/products")
def products(
    db: DB,
    store: VendorStore,
    q: str | None = Query(default=None, max_length=100),
    status_filter: str | None = Query(default=None, alias="status"),
) -> list[dict]:
    stmt = select(Product).where(Product.store_id == store.id).options(selectinload(Product.variants))
    if status_filter:
        stmt = stmt.where(Product.status == ProductStatus(status_filter))
    rows = list(db.scalars(stmt.order_by(Product.sold_count.desc())))
    if q:
        needle = q.lower()
        rows = [p for p in rows if needle in p.title_en.lower() or q in p.title_ar or needle in p.sku.lower()]
    return [_vendor_product(p) for p in rows]


@router.get("/products/{product_id}")
def product(product_id: int, db: DB, store: VendorStore) -> dict:
    p = _product(db, store, product_id)
    return {
        **_vendor_product(p),
        "description_en": p.description_en,
        "description_ar": p.description_ar,
        "images": p.images,
        "attributes": p.attributes,
        "tags": p.tags,
    }


def _check_category(db, category_id: int) -> Category:
    cat = db.get(Category, category_id)
    if cat is None or cat.parent_id is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Choose a sub-category")
    return cat


def _apply(db, p: Product, body: ProductIn, store) -> None:
    if body.compare_at is not None and body.compare_at <= body.price:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "The list price must be higher than the sale price")
    for field in (
        "category_id",
        "title_en",
        "title_ar",
        "brand",
        "description_en",
        "description_ar",
        "price",
        "compare_at",
        "images",
        "attributes",
        "tags",
        "status",
    ):
        setattr(p, field, getattr(body, field))
    existing = {v.id: v for v in p.variants}
    keep = []
    for spec in body.variants:
        v = existing.get(spec.id) if spec.id else None
        if v is None:
            v = Variant(sku=f"{p.sku}-{secrets.token_hex(2).upper()}")
            p.variants.append(v)
        v.options, v.price_delta, v.stock = spec.options, spec.price_delta, spec.stock
        if p.price + v.price_delta <= 0:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "A variant price must stay above zero")
        keep.append(v)
    for v in list(p.variants):
        if v not in keep:
            sold = db.scalar(select(func.count(OrderItem.id)).where(OrderItem.variant_id == v.id)) if v.id else 0
            if sold:
                v.stock = 0  # keep variants that appear on orders; just take them off sale
            else:
                p.variants.remove(v)


@router.post("/products", status_code=201)
def create_product(body: ProductIn, db: DB, store: VendorStore) -> dict:
    _check_category(db, body.category_id)
    p = Product(store_id=store.id, sku=f"{store.slug[:4].upper()}-{secrets.token_hex(3).upper()}", variants=[])
    _apply(db, p, body, store)
    db.add(p)
    db.flush()
    audit(db, store.owner, "create", "product", p.id, p.title_en)
    commit(db)
    catalogue_changed()
    return product(p.id, db, store)


@router.put("/products/{product_id}")
def update_product(product_id: int, body: ProductIn, db: DB, store: VendorStore) -> dict:
    p = _product(db, store, product_id)
    _check_category(db, body.category_id)
    _apply(db, p, body, store)
    audit(db, store.owner, "update", "product", p.id)
    commit(db)
    catalogue_changed()
    return product(p.id, db, store)


@router.patch("/products/{product_id}")
def patch_product(product_id: int, body: ProductPatch, db: DB, store: VendorStore) -> dict:
    p = _product(db, store, product_id)
    data = body.model_dump(exclude_unset=True)
    if "compare_at" in data and data["compare_at"] == 0:
        data["compare_at"] = None
    for k, v in data.items():
        setattr(p, k, v)
    if p.compare_at is not None and p.compare_at <= p.price:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "The list price must be higher than the sale price")
    audit(db, store.owner, "patch", "product", p.id, ",".join(data))
    commit(db)
    catalogue_changed()
    return _vendor_product(p)


@router.patch("/variants/{variant_id}/stock")
def set_stock(variant_id: int, body: StockIn, db: DB, store: VendorStore) -> dict:
    v = db.get(Variant, variant_id)
    if v is None or v.product.store_id != store.id:
        raise HTTPException(404, "Variant not found")
    v.stock = body.stock
    audit(db, store.owner, "stock", "variant", v.id, str(body.stock))
    commit(db)
    catalogue_changed()
    return variant_out(v)


# ── Inventory forecast ──────────────────────────────────────────────────

WEEKS = 16


def _inventory_rows(db, store) -> list[dict]:
    now = utcnow()
    since = now - timedelta(weeks=WEEKS)
    sales: dict[int, list[float]] = defaultdict(lambda: [0.0] * WEEKS)
    rows = db.execute(
        select(OrderItem.product_id, OrderItem.quantity, StoreOrder.created_at)
        .join(StoreOrder, StoreOrder.id == OrderItem.store_order_id)
        .where(
            StoreOrder.store_id == store.id,
            StoreOrder.created_at >= since,
            StoreOrder.status.not_in(NOT_SALES),
        )
    ).all()
    for pid, qty, at in rows:
        week = min(WEEKS - 1, int((at - since).days // 7))
        sales[pid][week] += qty
    out = []
    for p in db.scalars(
        select(Product)
        .where(Product.store_id == store.id, Product.status == ProductStatus.active)
        .options(selectinload(Product.variants))
    ):
        stock = sum(v.stock for v in p.variants)
        f = forecast_demand(sales[p.id], stock, now.date())
        if stock == 0:
            level = "out"
        elif f.days_of_cover is not None and f.days_of_cover <= 7:
            level = "critical"
        elif f.days_of_cover is not None and f.days_of_cover <= 21:
            level = "low"
        else:
            level = "ok"
        out.append(
            {
                "product_id": p.id,
                "title_en": p.title_en,
                "title_ar": p.title_ar,
                "image": (p.images or [None])[0],
                "sku": p.sku,
                "stock": stock,
                "variants": [{"id": v.id, "label": v.label, "stock": v.stock} for v in p.variants],
                "history": f.history,
                "forecast": f.forecast,
                "daily_rate": f.daily_rate,
                "days_of_cover": f.days_of_cover,
                "stockout_date": f.stockout_date.isoformat() if f.stockout_date else None,
                "reorder_qty": f.reorder_qty,
                "trend": f.trend,
                "mape": f.mape,
                "status": level,
            }
        )
    rank = {"out": 0, "critical": 1, "low": 2, "ok": 3}
    out.sort(key=lambda r: (rank[r["status"]], r["days_of_cover"] if r["days_of_cover"] is not None else 1e9))
    return out


@router.get("/inventory")
def inventory(db: DB, store: VendorStore) -> dict:
    rows = _inventory_rows(db, store)
    return {
        "items": rows,
        "summary": {k: sum(1 for r in rows if r["status"] == k) for k in ("out", "critical", "low", "ok")},
        "weeks": WEEKS,
    }


# ── Returns ─────────────────────────────────────────────────────────────


@router.get("/returns")
def returns(db: DB, store: VendorStore) -> list[dict]:
    rows = db.scalars(
        select(ReturnRequest)
        .join(OrderItem, OrderItem.id == ReturnRequest.item_id)
        .join(StoreOrder, StoreOrder.id == OrderItem.store_order_id)
        .where(StoreOrder.store_id == store.id)
        .order_by(ReturnRequest.created_at.desc())
    )
    return [
        {
            "id": r.id,
            "status": r.status.value,
            "reason": r.reason,
            "note": r.note,
            "amount": r.amount,
            "created_at": r.created_at,
            "resolved_at": r.resolved_at,
            "item": {
                "id": r.item.id,
                "title": r.item.title,
                "variant_label": r.item.variant_label,
                "image": r.item.image,
                "quantity": r.item.quantity,
            },
            "order_number": r.item.store_order.order.number,
            "store_order_id": r.item.store_order_id,
            "customer": r.item.store_order.order.address.get("name"),
        }
        for r in rows
    ]


@router.post("/returns/{return_id}/resolve")
def resolve(return_id: int, body: ResolveIn, db: DB, store: VendorStore) -> dict:
    rr = db.get(ReturnRequest, return_id)
    if rr is None or rr.item.store_order.store_id != store.id:
        raise HTTPException(404, "Return not found")
    resolve_return(db, rr, body.approve)
    audit(db, store.owner, "refund" if body.approve else "reject", "return", rr.id)
    commit(db)
    return {"id": rr.id, "status": rr.status.value}


# ── Reviews ─────────────────────────────────────────────────────────────


@router.get("/reviews")
def reviews(
    db: DB,
    store: VendorStore,
    unanswered: bool = False,
    rating: int | None = Query(default=None, ge=1, le=5),
) -> list[dict]:
    stmt = (
        select(Review)
        .join(Product, Product.id == Review.product_id)
        .where(Product.store_id == store.id)
        .options(selectinload(Review.user), selectinload(Review.product))
    )
    if unanswered:
        stmt = stmt.where(Review.reply.is_(None))
    if rating:
        stmt = stmt.where(Review.rating == rating)
    rows = db.scalars(stmt.order_by(Review.created_at.desc()).limit(200))
    return [
        {
            **review_out(r),
            "product": {
                "id": r.product.id,
                "title_en": r.product.title_en,
                "title_ar": r.product.title_ar,
                "image": (r.product.images or [None])[0],
            },
        }  # fmt: skip
        for r in rows
    ]


@router.post("/reviews/{review_id}/reply")
def reply(review_id: int, body: ReplyIn, db: DB, store: VendorStore) -> dict:
    r = db.get(Review, review_id)
    if r is None or r.product.store_id != store.id:
        raise HTTPException(404, "Review not found")
    r.reply = body.reply
    notify(
        db, r.user_id, "review", f"{store.name_en} replied to your review", body.reply[:140], f"/product/{r.product_id}"
    )
    commit(db)
    return review_out(r)


# ── Coupons ─────────────────────────────────────────────────────────────


@router.get("/coupons")
def coupons(db: DB, store: VendorStore) -> list[dict]:
    return [
        coupon_out(c)
        for c in db.scalars(select(Coupon).where(Coupon.store_id == store.id).order_by(Coupon.created_at.desc()))
    ]


@router.post("/coupons", status_code=201)
def create_coupon(body: CouponIn, db: DB, store: VendorStore) -> dict:
    code = body.code.upper()
    if db.scalar(select(Coupon.id).where(func.upper(Coupon.code) == code)):
        raise HTTPException(status.HTTP_409_CONFLICT, "This code is taken")
    c = Coupon(store_id=store.id, **{**body.model_dump(), "code": code})
    db.add(c)
    db.flush()
    audit(db, store.owner, "create", "coupon", c.id, code)
    db.commit()
    return coupon_out(c)


@router.patch("/coupons/{coupon_id}")
def toggle_coupon(coupon_id: int, body: CouponPatch, db: DB, store: VendorStore) -> dict:
    c = db.get(Coupon, coupon_id)
    if c is None or c.store_id != store.id:
        raise HTTPException(404, "Coupon not found")
    c.active = body.active
    db.commit()
    return coupon_out(c)


# ── Payouts ─────────────────────────────────────────────────────────────


@router.get("/payouts")
def payouts(db: DB, store: VendorStore) -> dict:
    rows = db.scalars(select(Payout).where(Payout.store_id == store.id).order_by(Payout.created_at.desc()))
    return {
        "balance": store_balance(db, store.id),
        "items": [
            {
                "id": p.id,
                "amount": p.amount,
                "status": p.status.value,
                "reference": p.reference,
                "created_at": p.created_at,
                "paid_at": p.paid_at,
            }
            for p in rows
        ],
    }


@router.post("/payouts", status_code=201)
def request_payout(db: DB, store: VendorStore) -> dict:
    balance = store_balance(db, store.id)
    if balance["available"] < 10:
        raise HTTPException(status.HTTP_409_CONFLICT, "The minimum payout is 10 JOD")
    p = Payout(store_id=store.id, amount=balance["available"], status=PayoutStatus.requested)
    db.add(p)
    db.flush()
    for admin_id in admins(db):
        notify(db, admin_id, "payout", f"Payout request from {store.name_en}", f"{p.amount:.2f} JOD", "/app/payouts")
    audit(db, store.owner, "request", "payout", p.id, f"{p.amount:.2f}")
    commit(db)
    return {"id": p.id, "amount": p.amount, "status": p.status.value}


# ── Store settings ──────────────────────────────────────────────────────


@router.put("/settings")
def settings(body: StoreSettingsIn, db: DB, store: VendorStore) -> dict:
    for k, v in body.model_dump().items():
        setattr(store, k, v)
    audit(db, store.owner, "settings", "store", store.id)
    db.commit()
    return store_card(store)


# ── AI listing tools ────────────────────────────────────────────────────


@router.post("/ai/describe")
def ai_describe(body: DescribeIn, db: DB, store: VendorStore) -> dict:
    cat = _check_category(db, body.category_id)
    group = cat.parent.slug if cat.parent else cat.slug
    return describe(body.title_en, body.title_ar or body.title_en, body.brand, group, body.attributes)


@router.post("/ai/price-check")
def ai_price_check(body: PriceCheckIn, db: DB, store: VendorStore) -> dict:
    """Where a price sits among the most similar active listings in the same sub-category."""
    peers = list(
        db.scalars(
            select(Product).where(
                Product.category_id == body.category_id,
                Product.status == ProductStatus.active,
                Product.id != (body.product_id or 0),
            )
        )
    )
    scores = search_index(db).search(body.title_en, prefix=False).scores
    peers.sort(key=lambda p: -scores.get(p.id, 0))
    close = [p for p in peers if scores.get(p.id, 0) > 0][:12] or peers[:12]
    result = price_position(body.price, [p.price for p in close])
    result["compared_with"] = [
        {"id": p.id, "title_en": p.title_en, "title_ar": p.title_ar, "price": p.price, "store": p.store.name_en}
        for p in close[:5]
    ]
    return result
