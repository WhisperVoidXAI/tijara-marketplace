"""Storefront: categories, search with facets, product pages, reviews, stores, recommendations, wishlist."""

from __future__ import annotations

import math
from collections import Counter
from datetime import timedelta

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import selectinload

from ..ai import reviews as review_ai
from ..ai.search import parse_query
from ..deps import DB, CurrentUser, MaybeUser
from ..models import (
    Category,
    FulfilmentStatus,
    Order,
    OrderItem,
    Product,
    Review,
    Store,
    StoreOrder,
    StoreStatus,
    Wish,
    utcnow,
)
from ..serializers import category_out, product_card, product_detail, review_out, store_card
from ..services import public_products, recommender, search_index

router = APIRouter(prefix="/api", tags=["catalog"])

SORTS = ("relevance", "popular", "price_asc", "price_desc", "rating", "newest", "discount")


def _catalogue(db) -> list[Product]:
    return list(db.scalars(public_products().options(selectinload(Product.variants), selectinload(Product.store))))


def _categories(db) -> dict[int, Category]:
    return {c.id: c for c in db.scalars(select(Category).order_by(Category.position, Category.id))}


def _descendants(cats: dict[int, Category], slug: str) -> set[int]:
    root = next((c for c in cats.values() if c.slug == slug), None)
    if root is None:
        raise HTTPException(404, "Category not found")
    return {root.id} | {c.id for c in cats.values() if c.parent_id == root.id}


def _free_shipping(p: Product) -> bool:
    s = p.store
    return s.shipping_fee == 0 or (s.free_shipping_over is not None and p.price >= s.free_shipping_over)


def _has_color(p: Product, color: str) -> bool:
    c = color.lower()
    if any(str(v).lower() == c for variant in p.variants for v in variant.options.values()):
        return True
    return c in (t.lower() for t in p.tags) or c in p.title_en.lower()


@router.get("/categories")
def categories(db: DB) -> list[dict]:
    cats = _categories(db)
    counts = Counter(p.category_id for p in _catalogue(db))
    out = []
    for c in cats.values():
        if c.parent_id is not None:
            continue
        children = [x for x in cats.values() if x.parent_id == c.id]
        out.append(
            {
                **category_out(c),
                "count": counts[c.id] + sum(counts[x.id] for x in children),
                "children": [{**category_out(x), "count": counts[x.id]} for x in children],
            }
        )
    return out


@router.get("/products")
def products(
    db: DB,
    q: str = Query(default="", max_length=200),
    category: str | None = None,
    store: str | None = None,
    brand: list[str] = Query(default=[]),
    min_price: float | None = Query(default=None, ge=0),
    max_price: float | None = Query(default=None, ge=0),
    rating: float | None = Query(default=None, ge=0, le=5),
    color: str | None = None,
    in_stock: bool = False,
    on_sale: bool = False,
    free_shipping: bool = False,
    sort: str = Query(default="relevance", pattern="^(" + "|".join(SORTS) + ")$"),
    page: int = Query(default=1, ge=1),
    size: int = Query(default=24, ge=1, le=60),
) -> dict:
    """Search and browse. A free-text query is parsed for filters too ("red sneakers under 60",
    "سماعات بلوتوث أقل من 50") and ranked with BM25, typo correction and popularity."""
    cats = _categories(db)
    parsed = parse_query(q) if q.strip() else None
    if parsed:
        min_price = min_price if min_price is not None else parsed.min_price
        max_price = max_price if max_price is not None else parsed.max_price
        rating = rating if rating is not None else parsed.min_rating
        color = color or parsed.color
        on_sale = on_sale or parsed.on_sale
        free_shipping = free_shipping or parsed.free_shipping
    items = _catalogue(db)
    scores: dict[int, float] | None = None
    corrected = None
    if parsed and parsed.text:
        result = search_index(db).search(parsed.text)
        scores, corrected = result.scores, result.corrected
        if scores:
            top = max(scores.values())
            scores = {k: v for k, v in scores.items() if v >= top * 0.18}  # drop the long tail of weak matches
        items = [p for p in items if p.id in scores]

    # Filters that the facet lists are computed before (so a facet never hides its own options)
    if category:
        allowed = _descendants(cats, category)
        items = [p for p in items if p.category_id in allowed]
    if store:
        items = [p for p in items if p.store.slug == store]
    if min_price is not None:
        items = [p for p in items if p.price >= min_price]
    if max_price is not None:
        items = [p for p in items if p.price <= max_price]
    if rating:
        items = [p for p in items if p.rating_avg >= rating]
    if color:
        items = [p for p in items if _has_color(p, color)]
    if in_stock:
        items = [p for p in items if any(v.stock > 0 for v in p.variants)]
    if on_sale:
        items = [p for p in items if p.compare_at and p.compare_at > p.price]
    if free_shipping:
        items = [p for p in items if _free_shipping(p)]

    brand_counts = Counter(p.brand for p in items if p.brand)
    if brand:
        wanted = {b.lower() for b in brand}
        items = [p for p in items if p.brand.lower() in wanted]

    # Facets
    cat_counts: Counter[int] = Counter()
    for p in items:
        cat_counts[p.category_id] += 1
        parent = cats[p.category_id].parent_id
        if parent:
            cat_counts[parent] += 1
    store_counts = Counter(p.store_id for p in items)
    stores = {p.store_id: p.store for p in items}
    prices = [p.price for p in items]
    facets = {
        "categories": [
            {**category_out(cats[cid]), "count": n}
            for cid, n in sorted(cat_counts.items(), key=lambda kv: (-kv[1], kv[0]))
        ],
        "brands": [{"name": b, "count": n} for b, n in brand_counts.most_common(14)],
        "stores": [
            {"slug": stores[sid].slug, "name_en": stores[sid].name_en, "name_ar": stores[sid].name_ar, "count": n}
            for sid, n in store_counts.most_common(10)
        ],
        "price": {"min": math.floor(min(prices)) if prices else 0, "max": math.ceil(max(prices)) if prices else 0},
        "ratings": [{"min": r, "count": sum(1 for p in items if p.rating_avg >= r)} for r in (4.5, 4, 3)],
        "on_sale": sum(1 for p in items if p.compare_at and p.compare_at > p.price),
        "free_shipping": sum(1 for p in items if _free_shipping(p)),
    }

    if sort == "relevance" and scores is None:
        sort = "popular"
    keys = {
        "relevance": lambda p: -scores.get(p.id, 0) if scores else 0,
        "popular": lambda p: -(p.sold_count + p.rating_avg * 4),
        "price_asc": lambda p: p.price,
        "price_desc": lambda p: -p.price,
        "rating": lambda p: (-p.rating_avg, -p.rating_count),
        "newest": lambda p: -p.created_at.timestamp(),
        "discount": lambda p: -(1 - p.price / p.compare_at if p.compare_at else 0),
    }
    items.sort(key=keys[sort])
    total = len(items)
    page_items = items[(page - 1) * size : page * size]
    return {
        "items": [product_card(p) for p in page_items],
        "total": total,
        "page": page,
        "pages": max(1, math.ceil(total / size)),
        "sort": sort,
        "facets": facets,
        "query": parsed.as_dict() if parsed else None,
        "corrected": corrected,
    }


@router.get("/search/suggest")
def suggest(db: DB, q: str = Query(min_length=1, max_length=100)) -> dict:
    parsed = parse_query(q)
    index = search_index(db)
    ids = index.suggest(parsed.text or q, limit=6) if (parsed.text or q).strip() else []
    by_id = {p.id: p for p in _catalogue(db)}
    cats = _categories(db)
    needle = q.strip().lower()
    cat_hits = [c for c in cats.values() if needle in c.name_en.lower() or needle in c.name_ar][:4]
    return {
        "products": [
            {
                "id": i,
                "title_en": by_id[i].title_en,
                "title_ar": by_id[i].title_ar,
                "price": by_id[i].price,
                "image": (by_id[i].images or [None])[0],
            }
            for i in ids
            if i in by_id
        ],
        "categories": [category_out(c) for c in cat_hits],
        "chips": [c.__dict__ for c in parsed.chips],
    }


@router.get("/home")
def home(db: DB) -> dict:
    items = _catalogue(db)
    cats = _categories(db)
    now = utcnow()
    deals = sorted(
        (p for p in items if p.compare_at and p.compare_at > p.price),
        key=lambda p: -(1 - p.price / p.compare_at) * (1 + math.log1p(p.sold_count) / 6),
    )
    best = sorted(items, key=lambda p: -p.sold_count)
    rated = sorted((p for p in items if p.rating_count >= 5), key=lambda p: (-p.rating_avg, -p.rating_count))
    newest = sorted(items, key=lambda p: -p.created_at.timestamp())
    trending_ids = Counter(
        pid
        for (pid,) in db.execute(
            select(OrderItem.product_id)
            .join(StoreOrder, StoreOrder.id == OrderItem.store_order_id)
            .where(StoreOrder.created_at >= now - timedelta(days=14), StoreOrder.status != FulfilmentStatus.cancelled)
        )
    )
    by_id = {p.id: p for p in items}
    trending = [by_id[i] for i, _ in trending_ids.most_common(12) if i in by_id]
    store_rows = _store_stats(db)
    return {
        "categories": [{**category_out(c)} for c in cats.values() if c.parent_id is None],
        "deals": [product_card(p) for p in deals[:12]],
        "bestsellers": [product_card(p) for p in best[:12]],
        "top_rated": [product_card(p) for p in rated[:12]],
        "new_arrivals": [product_card(p) for p in newest[:12]],
        "trending": [product_card(p) for p in trending[:12]],
        "stores": sorted(store_rows, key=lambda s: -s["sold"])[:8],
        "stats": {
            "products": len(items),
            "stores": len(store_rows),
            "brands": len({p.brand for p in items}),
            "orders": db.scalar(select(func.count(Order.id))) or 0,
        },
    }


def _store_stats(db, only: int | None = None) -> list[dict]:
    q = select(Store).where(Store.status == StoreStatus.approved)
    if only is not None:
        q = select(Store).where(Store.id == only)
    stores = list(db.scalars(q))
    rows = db.execute(
        select(
            Product.store_id,
            func.count(Product.id),
            func.sum(Product.sold_count),
            func.sum(Product.rating_avg * Product.rating_count),
            func.sum(Product.rating_count),
        ).group_by(Product.store_id)
    ).all()
    stats = {sid: (n, sold or 0, (wr or 0) / rc if rc else 0, rc or 0) for sid, n, sold, wr, rc in rows}
    out = []
    for s in stores:
        n, sold, rating, reviews = stats.get(s.id, (0, 0, 0, 0))
        out.append(
            store_card(s, {"products": n, "sold": int(sold), "rating": round(rating, 2), "reviews": int(reviews)})
        )
    return out


@router.get("/stores")
def stores(db: DB) -> list[dict]:
    return sorted(_store_stats(db), key=lambda s: s["name_en"])


@router.get("/stores/{slug}")
def store_page(slug: str, db: DB) -> dict:
    s = db.scalar(select(Store).where(Store.slug == slug))
    if s is None or s.status != StoreStatus.approved:
        raise HTTPException(404, "Store not found")
    data = _store_stats(db, only=s.id)[0]
    delivered = list(
        db.scalars(
            select(StoreOrder).where(
                StoreOrder.store_id == s.id,
                StoreOrder.status == FulfilmentStatus.delivered,
                StoreOrder.shipped_at.is_not(None),
            )
        )
    )
    on_time = [so for so in delivered if (so.shipped_at - so.created_at).days <= s.ships_in_days]
    data["on_time_rate"] = round(len(on_time) / len(delivered), 3) if delivered else None
    data["since"] = s.created_at.date().isoformat()
    return data


@router.get("/products/{product_id}")
def product(product_id: int, db: DB) -> dict:
    p = db.get(Product, product_id)
    if p is None or p.store.status != StoreStatus.approved or p.status.value != "active":
        raise HTTPException(404, "Product not found")
    p.views += 1
    db.commit()
    cat = p.category
    parent = db.get(Category, cat.parent_id) if cat.parent_id else None
    return product_detail(p, parent)


def _cards(db, ids: list[int]) -> list[dict]:
    if not ids:
        return []
    by_id = {
        p.id: p
        for p in db.scalars(
            select(Product)
            .where(Product.id.in_(ids))
            .options(selectinload(Product.variants), selectinload(Product.store))
        )
    }
    return [product_card(by_id[i]) for i in ids if i in by_id]


@router.get("/products/{product_id}/similar")
def similar(product_id: int, db: DB, limit: int = Query(default=8, le=20)) -> list[dict]:
    return _cards(db, recommender(db).similar(product_id, limit))


@router.get("/products/{product_id}/bought-together")
def bought_together(product_id: int, db: DB, limit: int = Query(default=4, le=8)) -> list[dict]:
    return _cards(db, recommender(db).bought_together(product_id, limit))


@router.get("/recommendations")
def for_you(db: DB, user: MaybeUser, limit: int = Query(default=12, le=30)) -> dict:
    """Personal picks from what the shopper bought (recent purchases count more) and saved."""
    if user is None:
        best = sorted(_catalogue(db), key=lambda p: -p.sold_count)[:limit]
        return {"personal": False, "items": [product_card(p) for p in best]}
    now = utcnow()
    seeds: dict[int, float] = {}
    rows = db.execute(
        select(OrderItem.product_id, Order.created_at)
        .join(StoreOrder, StoreOrder.id == OrderItem.store_order_id)
        .join(Order, Order.id == StoreOrder.order_id)
        .where(Order.customer_id == user.id)
    ).all()
    for pid, at in rows:
        seeds[pid] = seeds.get(pid, 0) + math.exp(-(now - at).days / 90)
    for (pid,) in db.execute(select(Wish.product_id).where(Wish.user_id == user.id)):
        seeds[pid] = seeds.get(pid, 0) + 0.8
    if not seeds:
        best = sorted(_catalogue(db), key=lambda p: -p.sold_count)[:limit]
        return {"personal": False, "items": [product_card(p) for p in best]}
    bought = {pid for pid, _ in rows}
    return {"personal": True, "items": _cards(db, recommender(db).for_user(seeds, bought, limit))}


@router.get("/products/{product_id}/reviews")
def product_reviews(
    product_id: int,
    db: DB,
    sort: str = Query(default="helpful", pattern="^(helpful|newest|highest|lowest)$"),
    rating: int | None = Query(default=None, ge=1, le=5),
    aspect: str | None = None,
    page: int = Query(default=1, ge=1),
    size: int = Query(default=8, ge=1, le=30),
) -> dict:
    all_reviews = list(
        db.scalars(select(Review).where(Review.product_id == product_id).options(selectinload(Review.user)))
    )
    summary = review_ai.summarize([(r.rating, r.aspects, r.sentiment) for r in all_reviews])
    rows = all_reviews
    if rating:
        rows = [r for r in rows if r.rating == rating]
    if aspect:
        rows = [r for r in rows if aspect in r.aspects]
    order = {
        "helpful": lambda r: (-r.helpful, -r.created_at.timestamp()),
        "newest": lambda r: -r.created_at.timestamp(),
        "highest": lambda r: (-r.rating, -r.created_at.timestamp()),
        "lowest": lambda r: (r.rating, -r.created_at.timestamp()),
    }[sort]
    rows.sort(key=order)
    return {
        "summary": summary,
        "items": [review_out(r) for r in rows[(page - 1) * size : page * size]],
        "total": len(rows),
        "pages": max(1, math.ceil(len(rows) / size)),
    }


@router.post("/reviews/{review_id}/helpful")
def helpful(review_id: int, db: DB, user: CurrentUser) -> dict:
    r = db.get(Review, review_id)
    if r is None:
        raise HTTPException(404, "Review not found")
    if r.user_id == user.id:
        raise HTTPException(400, "You cannot vote on your own review")
    r.helpful += 1
    db.commit()
    return {"helpful": r.helpful}


# ── Wishlist ────────────────────────────────────────────────────────────


@router.get("/wishlist")
def wishlist(db: DB, user: CurrentUser) -> list[dict]:
    ids = list(db.scalars(select(Wish.product_id).where(Wish.user_id == user.id).order_by(Wish.created_at.desc())))
    return _cards(db, ids)


@router.get("/wishlist/ids")
def wishlist_ids(db: DB, user: CurrentUser) -> list[int]:
    return list(db.scalars(select(Wish.product_id).where(Wish.user_id == user.id)))


@router.put("/wishlist/{product_id}", status_code=204)
def save(product_id: int, db: DB, user: CurrentUser) -> None:
    if db.get(Product, product_id) is None:
        raise HTTPException(404, "Product not found")
    if not db.scalar(select(Wish.id).where(Wish.user_id == user.id, Wish.product_id == product_id)):
        db.add(Wish(user_id=user.id, product_id=product_id))
        db.commit()


@router.delete("/wishlist/{product_id}", status_code=204)
def unsave(product_id: int, db: DB, user: CurrentUser) -> None:
    w = db.scalar(select(Wish).where(Wish.user_id == user.id, Wish.product_id == product_id))
    if w:
        db.delete(w)
        db.commit()
