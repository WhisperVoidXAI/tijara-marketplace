"""Marketplace operations: platform analytics, seller approval, the fraud review queue, commission
rates, payouts, platform coupons, users and the audit trail."""

from __future__ import annotations

import secrets
from collections import Counter, defaultdict
from datetime import timedelta

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import selectinload

from ..deps import DB, Admin, audit
from ..models import (
    NOT_SALES,
    AuditEvent,
    Category,
    Coupon,
    FulfilmentStatus,
    Order,
    OrderItem,
    Payout,
    PayoutStatus,
    Product,
    Role,
    Store,
    StoreOrder,
    StoreStatus,
    User,
    utcnow,
)
from ..schemas import CommissionIn, CouponIn, StoreStatusIn, UserAdminIn, UserPatch
from ..security import hash_password
from ..serializers import category_out, coupon_out, order_out, store_card, user_out
from ..services import announce_to_vendors, catalogue_changed, commit, money, move, notify, store_balance

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.get("/dashboard")
def dashboard(db: DB, _: Admin, days: int = Query(default=30, ge=7, le=365)) -> dict:
    now = utcnow()
    start = now - timedelta(days=days)
    prev_start = start - timedelta(days=days)
    parcels = list(
        db.scalars(
            select(StoreOrder)
            .where(StoreOrder.created_at >= prev_start)
            .options(selectinload(StoreOrder.items).selectinload(OrderItem.product), selectinload(StoreOrder.store))
        )
    )
    orders = list(db.scalars(select(Order).where(Order.created_at >= prev_start)))
    cats = {c.id: c for c in db.scalars(select(Category))}

    def kpis(lo, hi) -> dict:
        ps = [p for p in parcels if lo <= p.created_at < hi and p.status not in NOT_SALES]
        os_ = [o for o in orders if lo <= o.created_at < hi]
        gmv = sum(p.subtotal for p in ps)
        take = sum(p.commission - p.platform_discount for p in ps)
        buyers = {o.customer_id for o in os_}
        return {
            "gmv": money(gmv),
            "take": money(take),
            "orders": len(os_),
            "aov": money(sum(o.total for o in os_) / len(os_)) if os_ else 0,
            "buyers": len(buyers),
            "take_rate": round(take / gmv * 100, 2) if gmv else 0,
        }

    cur, prev = kpis(start, now + timedelta(seconds=1)), kpis(prev_start, start)
    changes = {k: (round((cur[k] - prev[k]) / prev[k] * 100, 1) if prev[k] else None) for k in cur}

    series = {}
    for d in range(days):
        day = (start + timedelta(days=d + 1)).date()
        series[day] = {"date": day.isoformat(), "gmv": 0.0, "take": 0.0, "orders": 0}
    by_cat: dict[int, float] = defaultdict(float)
    by_store: dict[int, list] = defaultdict(lambda: [0.0, 0, None])
    for p in parcels:
        if p.created_at < start or p.status in NOT_SALES:
            continue
        row = series.get(p.created_at.date())
        if row:
            row["gmv"] = money(row["gmv"] + p.subtotal)
            row["take"] = money(row["take"] + p.commission - p.platform_discount)
        s = by_store[p.store_id]
        s[0] += p.subtotal
        s[1] += 1
        s[2] = p.store
        for i in p.items:
            parent = cats[i.product.category_id].parent_id or i.product.category_id
            by_cat[parent] += i.line_total
    for o in orders:
        if o.created_at >= start and (row := series.get(o.created_at.date())):
            row["orders"] += 1
    recent = [o for o in orders if o.created_at >= start]
    methods = Counter(o.payment_method.value for o in recent)
    cities = Counter(str(o.address.get("city", "")) for o in recent)
    held = db.scalar(
        select(func.count(func.distinct(StoreOrder.order_id))).where(StoreOrder.status == FulfilmentStatus.on_hold)
    )
    return {
        "days": days,
        "kpis": {**cur, "changes": changes},
        "series": list(series.values()),
        "categories": [
            {**category_out(cats[cid]), "gmv": money(v)} for cid, v in sorted(by_cat.items(), key=lambda kv: -kv[1])
        ],
        "top_stores": [
            {
                "id": sid,
                "name_en": v[2].name_en,
                "name_ar": v[2].name_ar,
                "color": v[2].color,
                "gmv": money(v[0]),
                "orders": v[1],
            }
            for sid, v in sorted(by_store.items(), key=lambda kv: -kv[1][0])[:8]
        ],  # fmt: skip
        "payment_methods": methods,
        "cities": cities.most_common(6),
        "todo": {
            "held_orders": held or 0,
            "pending_stores": db.scalar(select(func.count(Store.id)).where(Store.status == StoreStatus.pending)) or 0,
            "payout_requests": db.scalar(select(func.count(Payout.id)).where(Payout.status == PayoutStatus.requested))
            or 0,
        },
        "totals": {
            "customers": db.scalar(select(func.count(User.id)).where(User.role == Role.customer)) or 0,
            "stores": db.scalar(select(func.count(Store.id)).where(Store.status == StoreStatus.approved)) or 0,
            "products": db.scalar(select(func.count(Product.id))) or 0,
        },
    }


# ── Stores ──────────────────────────────────────────────────────────────


@router.get("/stores")
def stores(db: DB, _: Admin) -> list[dict]:
    rows = db.execute(
        select(StoreOrder.store_id, func.sum(StoreOrder.subtotal), func.count(StoreOrder.id))
        .where(StoreOrder.status.not_in(NOT_SALES))
        .group_by(StoreOrder.store_id)
    ).all()
    sales = {sid: (gmv or 0, n) for sid, gmv, n in rows}
    products = dict(db.execute(select(Product.store_id, func.count(Product.id)).group_by(Product.store_id)).all())
    out = []
    for s in db.scalars(select(Store).order_by(Store.status, Store.name_en).options(selectinload(Store.owner))):
        gmv, n = sales.get(s.id, (0, 0))
        out.append(
            store_card(
                s,
                {
                    "gmv": money(gmv),
                    "orders": n,
                    "products": products.get(s.id, 0),
                    "owner": {"name": s.owner.name, "email": s.owner.email},
                },
            )
        )
    return out


@router.patch("/stores/{store_id}")
def set_store_status(store_id: int, body: StoreStatusIn, db: DB, admin: Admin) -> dict:
    s = db.get(Store, store_id)
    if s is None:
        raise HTTPException(404, "Store not found")
    s.status = body.status
    message = {
        StoreStatus.approved: "Your store is live on Tijara",
        StoreStatus.suspended: "Your store was suspended",
        StoreStatus.pending: "Your store is under review",
    }[body.status]
    notify(db, s.owner_id, "store", message, s.name_en, "/app")
    audit(db, admin, body.status.value, "store", s.id)
    commit(db)
    catalogue_changed()
    return store_card(s)


# ── Risk queue ──────────────────────────────────────────────────────────


@router.get("/risk")
def risk_queue(db: DB, _: Admin, held_only: bool = True, limit: int = Query(default=50, le=200)) -> list[dict]:
    stmt = select(Order).options(
        selectinload(Order.store_orders).selectinload(StoreOrder.items), selectinload(Order.customer)
    )
    if held_only:
        stmt = stmt.where(
            Order.id.in_(select(StoreOrder.order_id).where(StoreOrder.status == FulfilmentStatus.on_hold))
        )
    else:
        stmt = stmt.where(Order.risk_score >= 40)
    rows = db.scalars(stmt.order_by(Order.risk_score.desc(), Order.created_at.desc()).limit(limit))
    return [
        {
            **order_out(o),
            "risk": {"score": o.risk_score, "reasons": o.risk_reasons},
            "customer": {
                "id": o.customer.id,
                "name": o.customer.name,
                "email": o.customer.email,
                "since": o.customer.created_at,
            },
        }
        for o in rows
    ]


def _held(db, order_id: int) -> tuple[Order, list[StoreOrder]]:
    order = db.get(Order, order_id)
    if order is None:
        raise HTTPException(404, "Order not found")
    held = [s for s in order.store_orders if s.status == FulfilmentStatus.on_hold]
    if not held:
        raise HTTPException(status.HTTP_409_CONFLICT, "This order is not waiting for review")
    return order, held


@router.post("/risk/{order_id}/approve")
def approve_order(order_id: int, db: DB, admin: Admin) -> dict:
    order, held = _held(db, order_id)
    for so in held:
        move(db, so, FulfilmentStatus.pending, "Approved after a risk review")
    announce_to_vendors(db, order)
    audit(db, admin, "approve", "order", order.id, f"risk {order.risk_score}")
    commit(db)
    return order_out(order)


@router.post("/risk/{order_id}/cancel")
def cancel_order(order_id: int, db: DB, admin: Admin) -> dict:
    order, held = _held(db, order_id)
    for so in held:
        move(db, so, FulfilmentStatus.cancelled, "Cancelled after a risk review")
    audit(db, admin, "cancel", "order", order.id, f"risk {order.risk_score}")
    commit(db)
    return order_out(order)


# ── Categories and commission ───────────────────────────────────────────


@router.get("/categories")
def categories(db: DB, _: Admin) -> list[dict]:
    cats = list(db.scalars(select(Category).order_by(Category.position, Category.id)))
    since = utcnow() - timedelta(days=90)
    rows = db.execute(
        select(Product.category_id, func.sum(OrderItem.unit_price * OrderItem.quantity))
        .join(OrderItem, OrderItem.product_id == Product.id)
        .join(StoreOrder, StoreOrder.id == OrderItem.store_order_id)
        .where(StoreOrder.created_at >= since, StoreOrder.status.not_in(NOT_SALES))
        .group_by(Product.category_id)
    ).all()
    gmv = {cid: v or 0 for cid, v in rows}
    counts = dict(db.execute(select(Product.category_id, func.count(Product.id)).group_by(Product.category_id)).all())
    out = []
    for c in cats:
        if c.parent_id is not None:
            continue
        children = [x for x in cats if x.parent_id == c.id]
        total = gmv.get(c.id, 0) + sum(gmv.get(x.id, 0) for x in children)
        out.append(
            {
                **category_out(c),
                "gmv_90d": money(total),
                "commission_90d": money(total * c.commission_rate),
                "products": counts.get(c.id, 0) + sum(counts.get(x.id, 0) for x in children),
                "children": [category_out(x) for x in children],
            }
        )
    return out


@router.patch("/categories/{category_id}")
def set_commission(category_id: int, body: CommissionIn, db: DB, admin: Admin) -> dict:
    """Applies to new orders. A top-level change also updates its sub-categories."""
    c = db.get(Category, category_id)
    if c is None:
        raise HTTPException(404, "Category not found")
    c.commission_rate = body.commission_rate
    if c.parent_id is None:
        for child in db.scalars(select(Category).where(Category.parent_id == c.id)):
            child.commission_rate = body.commission_rate
    audit(db, admin, "commission", "category", c.id, f"{body.commission_rate:.3f}")
    db.commit()
    return category_out(c)


# ── Payouts ─────────────────────────────────────────────────────────────


@router.get("/payouts")
def payouts(db: DB, _: Admin) -> dict:
    rows = list(
        db.scalars(select(Payout).options(selectinload(Payout.store)).order_by(Payout.status, Payout.created_at.desc()))
    )
    balances = {
        s.id: store_balance(db, s.id) for s in db.scalars(select(Store).where(Store.status == StoreStatus.approved))
    }
    names = {s.id: s for s in db.scalars(select(Store))}
    return {
        "items": [
            {
                "id": p.id,
                "store": {"id": p.store.id, "name_en": p.store.name_en, "name_ar": p.store.name_ar},
                "amount": p.amount,
                "status": p.status.value,
                "reference": p.reference,
                "created_at": p.created_at,
                "paid_at": p.paid_at,
            }
            for p in rows
        ],
        "balances": [
            {"store_id": sid, "name_en": names[sid].name_en, "name_ar": names[sid].name_ar, **b}
            for sid, b in sorted(balances.items(), key=lambda kv: -kv[1]["available"])
        ],
    }


@router.post("/payouts/{payout_id}/pay")
def mark_paid(payout_id: int, db: DB, admin: Admin) -> dict:
    """Records a bank transfer made outside the platform."""
    p = db.get(Payout, payout_id)
    if p is None:
        raise HTTPException(404, "Payout not found")
    if p.status == PayoutStatus.paid:
        raise HTTPException(status.HTTP_409_CONFLICT, "Already paid")
    p.status = PayoutStatus.paid
    p.paid_at = utcnow()
    p.reference = f"TRF-{secrets.token_hex(4).upper()}"
    notify(db, p.store.owner_id, "payout", f"Payout sent: {p.amount:.2f} JOD", p.reference, "/app/payouts")
    audit(db, admin, "pay", "payout", p.id, p.reference)
    commit(db)
    return {"id": p.id, "status": p.status.value, "reference": p.reference}


# ── Platform coupons ────────────────────────────────────────────────────


@router.get("/coupons")
def coupons(db: DB, _: Admin) -> list[dict]:
    return [
        coupon_out(c)
        for c in db.scalars(select(Coupon).order_by(Coupon.store_id.is_not(None), Coupon.created_at.desc()))
    ]


@router.post("/coupons", status_code=201)
def create_coupon(body: CouponIn, db: DB, admin: Admin) -> dict:
    """A marketplace-funded coupon, valid in every store."""
    code = body.code.upper()
    if db.scalar(select(Coupon.id).where(func.upper(Coupon.code) == code)):
        raise HTTPException(status.HTTP_409_CONFLICT, "This code is taken")
    c = Coupon(store_id=None, **{**body.model_dump(), "code": code})
    db.add(c)
    db.flush()
    audit(db, admin, "create", "coupon", c.id, code)
    db.commit()
    return coupon_out(c)


# ── Users ───────────────────────────────────────────────────────────────


@router.get("/users")
def users(
    db: DB,
    _: Admin,
    role: Role | None = None,
    q: str | None = Query(default=None, max_length=100),
    limit: int = Query(default=100, le=500),
) -> list[dict]:
    stmt = select(User).options(selectinload(User.store))
    if role:
        stmt = stmt.where(User.role == role)
    if q:
        like = f"%{q.lower()}%"
        stmt = stmt.where(func.lower(User.name).like(like) | func.lower(User.email).like(like))
    rows = list(db.scalars(stmt.order_by(User.created_at.desc()).limit(limit)))
    spend = dict(
        db.execute(
            select(Order.customer_id, func.sum(Order.total - Order.refunded))
            .where(Order.customer_id.in_([u.id for u in rows]))
            .group_by(Order.customer_id)
        ).all()
    )
    return [{**user_out(u), "spend": money(spend.get(u.id) or 0)} for u in rows]


@router.post("/users", status_code=201)
def create_user(body: UserAdminIn, db: DB, admin: Admin) -> dict:
    if db.scalar(select(User).where(func.lower(User.email) == body.email.lower())):
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists")
    if body.role == Role.vendor:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Sellers join through the seller application")
    u = User(name=body.name, email=body.email.lower(), password_hash=hash_password(body.password), role=body.role)
    db.add(u)
    db.flush()
    audit(db, admin, "create", "user", u.id, body.role.value)
    db.commit()
    return user_out(u)


@router.patch("/users/{user_id}")
def patch_user(user_id: int, body: UserPatch, db: DB, admin: Admin) -> dict:
    u = db.get(User, user_id)
    if u is None:
        raise HTTPException(404, "User not found")
    if u.id == admin.id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "You cannot disable your own account")
    if body.active is not None:
        u.active = body.active
    audit(db, admin, "update", "user", u.id, f"active={u.active}")
    db.commit()
    return user_out(u)


@router.get("/audit")
def audit_log(db: DB, _: Admin, limit: int = Query(default=100, le=500)) -> list[dict]:
    rows = db.scalars(
        select(AuditEvent).options(selectinload(AuditEvent.user)).order_by(AuditEvent.id.desc()).limit(limit)
    )
    return [
        {
            "id": e.id,
            "user": e.user.name if e.user else None,
            "role": e.user.role.value if e.user else None,
            "action": e.action,
            "entity": e.entity,
            "entity_id": e.entity_id,
            "detail": e.detail,
            "created_at": e.created_at,
        }
        for e in rows
    ]
