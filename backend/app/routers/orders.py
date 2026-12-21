"""Shopper flows: cart pricing, checkout, order history, cancellation, returns and reviews."""

from datetime import timedelta

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from ..ai import reviews as review_ai
from ..config import get_settings
from ..deps import DB, CurrentUser, Customer, audit
from ..models import (
    FulfilmentStatus,
    Order,
    OrderItem,
    ReturnRequest,
    Review,
    Role,
    StoreOrder,
    utcnow,
)
from ..schemas import CheckoutIn, QuoteIn, ReturnIn, ReviewIn
from ..serializers import order_out, quote_out, review_out
from ..services import build_quote, commit, item_refund_amount, move, notify, place_order, refresh_rating

router = APIRouter(prefix="/api", tags=["orders"])


@router.post("/cart/quote")
def quote(body: QuoteIn, db: DB) -> dict:
    """Price a cart: per-store groups, shipping and free-shipping progress, coupons and stock problems."""
    return quote_out(build_quote(db, [(i.variant_id, i.quantity) for i in body.items], body.coupon))


@router.post("/orders", status_code=201)
def checkout(body: CheckoutIn, db: DB, user: Customer) -> dict:
    """Place an order. Payment is simulated: no card details are collected or stored."""
    q = build_quote(db, [(i.variant_id, i.quantity) for i in body.items], body.coupon)
    if body.coupon and q.coupon is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Coupon not applied: {q.coupon_message}")
    order = place_order(db, user, q, body.address.model_dump(), body.payment_method)
    audit(db, user, "checkout", "order", order.id, f"{order.total:.2f}")
    commit(db)
    db.refresh(order)
    return order_out(order)


def _load(db, order_id: int) -> Order:
    order = db.scalar(
        select(Order)
        .where(Order.id == order_id)
        .options(
            selectinload(Order.store_orders).selectinload(StoreOrder.items).selectinload(OrderItem.return_request),
            selectinload(Order.store_orders).selectinload(StoreOrder.events),
        )
    )
    if order is None:
        raise HTTPException(404, "Order not found")
    return order


@router.get("/orders")
def my_orders(
    db: DB,
    user: CurrentUser,
    status_filter: str | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    size: int = Query(default=10, ge=1, le=50),
) -> dict:
    orders = list(
        db.scalars(
            select(Order)
            .where(Order.customer_id == user.id)
            .order_by(Order.created_at.desc())
            .options(selectinload(Order.store_orders).selectinload(StoreOrder.items))
        )
    )
    rows = [order_out(o) for o in orders]
    if status_filter:
        wanted = {status_filter, "partially_shipped"} if status_filter == "shipped" else {status_filter}
        rows = [r for r in rows if r["status"] in wanted]
    return {"items": rows[(page - 1) * size : page * size], "total": len(rows)}


@router.get("/orders/{order_id}")
def order_detail(order_id: int, db: DB, user: CurrentUser) -> dict:
    order = _load(db, order_id)
    if order.customer_id != user.id and user.role != Role.admin:
        raise HTTPException(404, "Order not found")
    data = order_out(order)
    if user.role == Role.admin:
        data["risk"] = {"score": order.risk_score, "reasons": order.risk_reasons}
    return data


@router.post("/orders/{order_id}/parcels/{store_order_id}/cancel")
def cancel_parcel(order_id: int, store_order_id: int, db: DB, user: CurrentUser) -> dict:
    """A shopper may cancel a parcel the seller has not started preparing yet; the money goes back."""
    order = _load(db, order_id)
    if order.customer_id != user.id:
        raise HTTPException(404, "Order not found")
    so = next((s for s in order.store_orders if s.id == store_order_id), None)
    if so is None:
        raise HTTPException(404, "Parcel not found")
    if so.status not in (FulfilmentStatus.pending, FulfilmentStatus.on_hold):
        raise HTTPException(status.HTTP_409_CONFLICT, "The seller is already preparing this parcel")
    move(db, so, FulfilmentStatus.cancelled, "Cancelled by the customer")
    notify(
        db, so.store.owner_id, "order", f"Order {order.number} was cancelled", "By the customer", f"/app/orders/{so.id}"
    )
    audit(db, user, "cancel", "store_order", so.id)
    commit(db)
    return order_out(_load(db, order_id))


def _own_item(db, user, item_id: int) -> OrderItem:
    item = db.get(OrderItem, item_id)
    if item is None or item.store_order.order.customer_id != user.id:
        raise HTTPException(404, "Item not found")
    return item


@router.post("/returns", status_code=201)
def request_return(body: ReturnIn, db: DB, user: CurrentUser) -> dict:
    item = _own_item(db, user, body.item_id)
    so = item.store_order
    window = timedelta(days=get_settings().return_window_days)
    if so.status != FulfilmentStatus.delivered or so.delivered_at is None:
        raise HTTPException(status.HTTP_409_CONFLICT, "Only delivered items can be returned")
    if utcnow() - so.delivered_at > window:
        raise HTTPException(status.HTTP_409_CONFLICT, "The return window has closed")
    if item.return_request is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, "A return was already requested for this item")
    rr = ReturnRequest(item_id=item.id, reason=body.reason, note=body.note, amount=item_refund_amount(item))
    db.add(rr)
    db.flush()
    notify(
        db,
        so.store.owner_id,
        "return",
        f"Return requested: {item.title}",
        body.reason.replace("_", " "),
        "/app/returns",
    )
    audit(db, user, "return", "order_item", item.id, body.reason)
    commit(db)
    return {"id": rr.id, "status": rr.status.value, "amount": rr.amount}


def _language(text: str) -> str:
    arabic = sum(1 for ch in text if "\u0600" <= ch <= "\u06ff")
    return "ar" if arabic > len(text) * 0.3 else "en"


@router.post("/reviews", status_code=201)
def write_review(body: ReviewIn, db: DB, user: CurrentUser) -> dict:
    """Only verified buyers of a delivered item can review it, once."""
    item = _own_item(db, user, body.item_id)
    if item.store_order.status != FulfilmentStatus.delivered:
        raise HTTPException(status.HTTP_409_CONFLICT, "You can review an item once it is delivered")
    if item.review is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, "You already reviewed this item")
    text = f"{body.title}. {body.body}".strip(". ")
    analysis = review_ai.analyze(text, body.rating)
    r = Review(
        product_id=item.product_id,
        user_id=user.id,
        item_id=item.id,
        rating=body.rating,
        title=body.title,
        body=body.body,
        language=_language(text),
        sentiment=analysis.sentiment,
        aspects=analysis.aspects,
    )
    db.add(r)
    db.flush()
    refresh_rating(db, item.product)
    notify(
        db,
        item.store_order.store.owner_id,
        "review",
        f"New {body.rating}★ review on {item.title}",
        body.body[:140],
        "/app/reviews",
    )
    commit(db)
    db.refresh(r)
    return review_out(r)
