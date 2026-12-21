"""Response shapes shared by the routers."""

from __future__ import annotations

from datetime import datetime, timedelta

from .config import get_settings
from .models import (
    Category,
    Coupon,
    FulfilmentStatus,
    Order,
    OrderItem,
    Product,
    Review,
    Store,
    StoreOrder,
    User,
    Variant,
    utcnow,
)
from .services import Quote, item_refund_amount


def user_out(u: User) -> dict:
    return {
        "id": u.id,
        "name": u.name,
        "email": u.email,
        "phone": u.phone,
        "city": u.city,
        "role": u.role.value,
        "active": u.active,
        "created_at": u.created_at,
        "store_id": u.store.id if u.store else None,
    }


def category_out(c: Category) -> dict:
    return {
        "id": c.id,
        "slug": c.slug,
        "parent_id": c.parent_id,
        "name_en": c.name_en,
        "name_ar": c.name_ar,
        "icon": c.icon,
        "commission_rate": c.commission_rate,
    }


def store_card(s: Store, stats: dict | None = None) -> dict:
    return {
        "id": s.id,
        "slug": s.slug,
        "name_en": s.name_en,
        "name_ar": s.name_ar,
        "tagline_en": s.tagline_en,
        "tagline_ar": s.tagline_ar,
        "city": s.city,
        "color": s.color,
        "banner": s.banner,
        "status": s.status.value,
        "shipping_fee": s.shipping_fee,
        "free_shipping_over": s.free_shipping_over,
        "ships_in_days": s.ships_in_days,
        "created_at": s.created_at,
        **(stats or {}),
    }


def _discount(p: Product) -> int | None:
    if p.compare_at and p.compare_at > p.price:
        return round((1 - p.price / p.compare_at) * 100)
    return None


def product_card(p: Product) -> dict:
    stock = sum(v.stock for v in p.variants)
    return {
        "id": p.id,
        "title_en": p.title_en,
        "title_ar": p.title_ar,
        "brand": p.brand,
        "price": p.price,
        "compare_at": p.compare_at,
        "discount_pct": _discount(p),
        "image": (p.images or [None])[0],
        "image_alt": p.images[1] if len(p.images) > 1 else None,
        "rating_avg": p.rating_avg,
        "rating_count": p.rating_count,
        "sold_count": p.sold_count,
        "in_stock": stock > 0,
        "low_stock": 0 < stock <= 5,
        "store": {"id": p.store.id, "slug": p.store.slug, "name_en": p.store.name_en, "name_ar": p.store.name_ar},
        "category_id": p.category_id,
        "free_shipping": p.store.free_shipping_over is not None
        and p.price >= p.store.free_shipping_over
        or p.store.shipping_fee == 0,
        "default_variant_id": next((v.id for v in p.variants if v.stock > 0), p.variants[0].id if p.variants else None),
        "variant_count": len(p.variants),
    }


def variant_out(v: Variant) -> dict:
    return {
        "id": v.id,
        "sku": v.sku,
        "options": v.options,
        "label": v.label,
        "price_delta": v.price_delta,
        "price": v.price,
        "stock": v.stock,
    }


def product_detail(p: Product, parent: Category | None) -> dict:
    axes: dict[str, list[str]] = {}
    for v in p.variants:
        for k, value in v.options.items():
            axes.setdefault(k, [])
            if value not in axes[k]:
                axes[k].append(value)
    eta = utcnow() + timedelta(days=p.store.ships_in_days + 1)
    return {
        **product_card(p),
        "sku": p.sku,
        "description_en": p.description_en,
        "description_ar": p.description_ar,
        "images": p.images,
        "attributes": p.attributes,
        "tags": p.tags,
        "status": p.status.value,
        "views": p.views,
        "variants": [variant_out(v) for v in p.variants],
        "axes": axes,
        "category": category_out(p.category),
        "parent_category": category_out(parent) if parent else None,
        "store": store_card(p.store),
        "delivery_by": eta.date().isoformat(),
        "created_at": p.created_at,
    }


def review_out(r: Review) -> dict:
    return {
        "id": r.id,
        "product_id": r.product_id,
        "user_name": r.user.name.split(" ")[0] + (f" {r.user.name.split(' ')[-1][0]}." if " " in r.user.name else ""),
        "rating": r.rating,
        "title": r.title,
        "body": r.body,
        "language": r.language,
        "sentiment": r.sentiment,
        "aspects": r.aspects,
        "helpful": r.helpful,
        "reply": r.reply,
        "verified": r.item_id is not None,
        "created_at": r.created_at,
    }


def quote_out(q: Quote) -> dict:
    return {
        "stores": [
            {
                "store": {
                    "id": s.store.id,
                    "slug": s.store.slug,
                    "name_en": s.store.name_en,
                    "name_ar": s.store.name_ar,
                    "ships_in_days": s.store.ships_in_days,
                },
                "lines": [
                    {
                        "variant_id": line.variant.id,
                        "product_id": line.product.id,
                        "title_en": line.product.title_en,
                        "title_ar": line.product.title_ar,
                        "variant_label": line.variant.label,
                        "options": line.variant.options,
                        "image": (line.product.images or [None])[0],
                        "unit_price": line.unit_price,
                        "compare_at": round(line.product.compare_at + line.variant.price_delta, 2)
                        if line.product.compare_at
                        else None,
                        "quantity": line.quantity,
                        "line_total": line.line_total,
                        "available": line.available,
                        "issue": line.issue,
                    }
                    for line in s.lines
                ],
                "subtotal": s.subtotal,
                "shipping": s.shipping,
                "discount": round(s.store_discount + s.platform_discount, 2),
                "free_shipping_gap": s.free_shipping_gap,
                "free_shipping_over": s.store.free_shipping_over,
                "total": s.total,
            }
            for s in q.stores
        ],
        "subtotal": q.subtotal,
        "shipping": q.shipping,
        "discount": q.discount,
        "total": q.total,
        "coupon": {"code": q.coupon.code, "store_id": q.coupon.store_id} if q.coupon else None,
        "coupon_error": q.coupon_message,
        "issues": q.issues,
        "count": sum(line.quantity for s in q.stores for line in s.lines),
    }


def _item_out(i: OrderItem, so: StoreOrder, now: datetime) -> dict:
    window = timedelta(days=get_settings().return_window_days)
    returnable = (
        so.status == FulfilmentStatus.delivered
        and so.delivered_at is not None
        and now - so.delivered_at <= window
        and i.return_request is None
    )
    return {
        "id": i.id,
        "product_id": i.product_id,
        "variant_id": i.variant_id,
        "title": i.title,
        "title_ar": i.product.title_ar if i.product else i.title,
        "variant_label": i.variant_label,
        "image": i.image,
        "unit_price": i.unit_price,
        "quantity": i.quantity,
        "line_total": i.line_total,
        "refund_amount": item_refund_amount(i),
        "returnable": returnable,
        "return": {
            "id": i.return_request.id,
            "status": i.return_request.status.value,
            "reason": i.return_request.reason,
            "amount": i.return_request.amount,
        }
        if i.return_request
        else None,
        "reviewable": so.status == FulfilmentStatus.delivered and i.review is None,
        "review_id": i.review.id if i.review else None,
    }


def store_order_out(so: StoreOrder, *, vendor: bool = False) -> dict:
    now = utcnow()
    data = {
        "id": so.id,
        "order_id": so.order_id,
        "number": so.order.number,
        "status": so.status.value,
        "store": {"id": so.store.id, "slug": so.store.slug, "name_en": so.store.name_en, "name_ar": so.store.name_ar},
        "subtotal": so.subtotal,
        "shipping": so.shipping,
        "discount": round(so.store_discount + so.platform_discount, 2),
        "total": so.payable,
        "carrier": so.carrier,
        "tracking_number": so.tracking_number,
        "created_at": so.created_at,
        "shipped_at": so.shipped_at,
        "delivered_at": so.delivered_at,
        "items": [_item_out(i, so, now) for i in so.items],
        "events": [{"status": e.status, "note": e.note, "created_at": e.created_at} for e in so.events],
        "cancellable": so.status in (FulfilmentStatus.pending, FulfilmentStatus.processing),
    }
    if vendor:
        order = so.order
        data.update(
            {
                "store_discount": so.store_discount,
                "platform_discount": so.platform_discount,
                "commission": so.commission,
                "net": so.vendor_net,
                "customer": {"name": order.address.get("name"), "city": order.address.get("city")},
                "address": order.address,
                "payment_method": order.payment_method.value,
                "payment_status": order.payment_status.value,
                "units": sum(i.quantity for i in so.items),
            }
        )
    return data


def order_out(o: Order) -> dict:
    live = [s for s in o.store_orders if s.status != FulfilmentStatus.cancelled]
    statuses = {s.status for s in o.store_orders}
    if statuses == {FulfilmentStatus.cancelled}:
        overall = "cancelled"
    elif live and all(s.status == FulfilmentStatus.delivered for s in live):
        overall = "delivered"
    elif any(s.status == FulfilmentStatus.on_hold for s in live):
        overall = "on_hold"
    elif all(s.status in (FulfilmentStatus.shipped, FulfilmentStatus.delivered) for s in live):
        overall = "shipped"
    elif any(s.status in (FulfilmentStatus.shipped, FulfilmentStatus.delivered) for s in live):
        overall = "partially_shipped"  # some sellers have shipped, others are still preparing
    elif any(s.status == FulfilmentStatus.processing for s in live):
        overall = "processing"
    else:
        overall = "pending"
    return {
        "id": o.id,
        "number": o.number,
        "status": overall,
        "payment_method": o.payment_method.value,
        "payment_status": o.payment_status.value,
        "coupon_code": o.coupon_code,
        "subtotal": o.subtotal,
        "shipping": o.shipping,
        "discount": o.discount,
        "total": o.total,
        "refunded": o.refunded,
        "address": o.address,
        "created_at": o.created_at,
        "items_count": sum(i.quantity for s in o.store_orders for i in s.items),
        "images": [i.image for s in o.store_orders for i in s.items][:4],
        "store_orders": [store_order_out(s) for s in o.store_orders],
    }


def coupon_out(c: Coupon) -> dict:
    return {
        "id": c.id,
        "code": c.code,
        "store_id": c.store_id,
        "store_name": c.store.name_en if c.store else None,
        "kind": c.kind.value,
        "value": c.value,
        "min_subtotal": c.min_subtotal,
        "max_discount": c.max_discount,
        "usage_limit": c.usage_limit,
        "used_count": c.used_count,
        "ends_at": c.ends_at,
        "active": c.active,
        "created_at": c.created_at,
    }
