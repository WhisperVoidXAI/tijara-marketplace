"""Demo marketplace: 12 stores, ~110 products with variants, 80+ shoppers and a year of orders
with seasonality (Ramadan, Eid, White Friday), returns, bilingual reviews, coupons and payouts.

Deterministic (fixed random seed) so screenshots, tests and the README numbers stay stable.
"""

from __future__ import annotations

import itertools
import math
import random
from collections import defaultdict
from datetime import date, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .ai import reviews as review_ai
from .ai.copy import _template
from .ai.risk import OrderSignals, score_order
from .catalog_data import (
    ARABIC_FIRST,
    AXES,
    CATEGORIES,
    CITIES,
    LAST,
    LATIN_FIRST,
    PENDING_STORE,
    PRODUCTS,
    STORES,
    P,
    img,
)
from .models import (
    AuditEvent,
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
    Review,
    Role,
    Store,
    StoreOrder,
    StoreStatus,
    User,
    Variant,
    Wish,
    utcnow,
)
from .security import hash_password
from .services import money

DEMO_PASSWORD = "tijara12345"
HIGH_RESALE = {"phones", "laptops", "cameras", "wearables"}

# Review phrase bank: aspect → (positive en, positive ar, negative en, negative ar)
PHRASES: dict[str, tuple[list[str], list[str], list[str], list[str]]] = {
    "quality": (
        ["Excellent quality, feels premium", "Solid build and great material", "The quality is really good"],
        ["الجودة ممتازة وخامة فخمة", "جودة التصنيع رائعة", "خامة جيدة جدا"],
        ["Poor quality for this price", "The material feels cheap and flimsy", "Build quality is disappointing"],
        ["الجودة سيئة والخامة ضعيفة", "الخامة رديئة للأسف", "جودة التصنيع ضعيفة"],
    ),
    "value": (
        ["Great value for money", "Worth every dinar", "Good price for what you get"],
        ["السعر ممتاز ويستاهل", "يستاهل كل قرش", "سعره جيد مقارنة بالسوق"],
        ["Overpriced for what it is", "Too expensive for the quality"],
        ["غالي على الفاضي", "السعر غالي مقارنة بالجودة"],
    ),
    "delivery": (
        ["Fast delivery, arrived in two days", "Delivery was quick", "Arrived earlier than expected"],
        ["التوصيل سريع جدا", "وصل بسرعة خلال يومين", "التوصيل ممتاز"],
        ["Delivery was late by a week", "Shipping was very slow"],
        ["التوصيل تأخر كثير", "التوصيل بطيء جدا"],
    ),
    "packaging": (
        ["Well packed in a nice box", "Packaging was perfect"],
        ["التغليف ممتاز ومرتب", "مغلف بشكل جميل"],
        ["The box arrived damaged", "Packaging was poor and the box was broken"],
        ["الكرتونه وصلت مكسورة", "التغليف سيء"],
    ),
    "fit": (
        ["Fits perfectly, true to size", "The size is just right"],
        ["المقاس مضبوط تماما", "المقاس ممتاز"],
        ["Runs small, order one size up", "The size is too tight"],
        ["المقاس صغير اطلبوا أكبر", "المقاس ضيق"],
    ),
    "comfort": (
        ["Very comfortable all day", "Soft and comfortable"],
        ["مريح جدا", "ناعم ومريح"],
        ["Uncomfortable after an hour"],
        ["غير مريح أبدا"],
    ),
    "battery": (
        ["Battery lasts for days", "Great battery life"],
        ["البطارية ممتازة وتدوم", "البطارية قوية"],
        ["The battery dies too fast", "Battery is weak"],
        ["البطارية ضعيفة وبتخلص بسرعة", "البطارية ضعيفة"],
    ),
    "sound": (
        ["Amazing sound with deep bass", "The sound is crisp and clear"],
        ["الصوت رائع والباس قوي", "الصوت واضح جدا"],
        ["Sound is weak at high volume", "The audio is noisy"],
        ["الصوت ضعيف", "الصوت مزعج على العالي"],
    ),
    "screen": (
        ["The screen is bright and sharp", "Beautiful display"],
        ["الشاشة واضحة وجميلة", "الشاشة ممتازة"],
        ["The screen is not bright enough outdoors"],
        ["الشاشة باهتة تحت الشمس"],
    ),
    "performance": (
        ["Performance is smooth, no lag", "Excellent performance"],
        ["الأداء سريع وممتاز", "الأداء ممتاز بدون تعليق"],
        ["Performance is slow with many apps", "It gets laggy"],
        ["الأداء بطيء", "بطيء ويعلق أحيانا"],
    ),
    "taste": (
        ["Delicious and fresh", "The taste is amazing"],
        ["الطعم لذيذ جدا", "طازج ولذيذ"],
        ["Tasted stale", "The flavour was disappointing"],
        ["الطعم مش طازج", "النكهة ضعيفة"],
    ),
    "scent": (
        ["The scent is lovely and lasting", "Beautiful fragrance"],
        ["الريحة رائعة وثابتة", "رائحة فخمة"],
        ["The scent fades after an hour"],
        ["الرائحة ثباتها ضعيف"],
    ),
    "design": (
        ["Beautiful design, looks elegant", "Love the color and style"],
        ["التصميم جميل وأنيق", "اللون حلو جدا"],
        ["The color looks different from the photos"],
        ["اللون مختلف عن الصور"],
    ),
    "seller": (
        ["The seller was very responsive", "Great service from the store"],
        ["تعامل البائع ممتاز", "خدمة المتجر رائعة"],
        ["The seller ignored my messages, poor service"],
        ["البائع ما رد على رسائلي، خدمة سيئة"],
    ),
}
GROUP_ASPECTS = {
    "phones": ["quality", "battery", "screen", "performance", "value", "delivery"],
    "laptops": ["performance", "screen", "battery", "quality", "value", "delivery"],
    "audio": ["sound", "battery", "comfort", "quality", "value"],
    "wearables": ["battery", "design", "screen", "comfort", "value"],
    "cameras": ["quality", "design", "value", "delivery"],
    "computer-accessories": ["quality", "design", "value", "delivery"],
    "fashion": ["fit", "quality", "design", "comfort", "value", "delivery"],
    "home": ["quality", "design", "packaging", "delivery", "value"],
    "beauty": ["quality", "scent", "value", "packaging", "delivery"],
    "fragrance": ["scent", "packaging", "value", "design"],
    "sports": ["quality", "comfort", "value", "delivery"],
    "kids": ["quality", "design", "value", "packaging"],
    "grocery": ["taste", "packaging", "value", "delivery"],
    "stationery": ["quality", "design", "value", "delivery"],
    "shoes": ["comfort", "fit", "quality", "design", "value"],
}
TITLES = {
    5: (["Love it", "Highly recommend", "Excellent", "Perfect"], ["ممتاز", "أنصح فيه", "رائع", "خرافي"]),
    4: (["Very good", "Happy with it", "Good buy"], ["جيد جدا", "مبسوط فيه", "شراء موفق"]),
    3: (["It's okay", "Mixed feelings"], ["مقبول", "عادي"]),
    2: (["Not great", "Disappointed"], ["مش كويس", "ندمت"]),
    1: (["Terrible", "Waste of money"], ["سيء جدا", "خسارة"]),
}


def _aspect_group(sub: str, parent: str) -> str:
    if sub in GROUP_ASPECTS:
        return sub
    return {"fragrance": "fragrance"}.get(sub, parent)


def _review_text(rng: random.Random, rating: int, aspects: list[str], lang: str) -> tuple[str, str]:
    pick = rng.sample(aspects, k=min(len(aspects), rng.choice([1, 2, 2, 3])))
    parts = []
    for k, aspect in enumerate(pick):
        pos_en, pos_ar, neg_en, neg_ar = PHRASES[aspect]
        positive = rating >= 4 or (rating == 3 and k == 0)
        if rating == 4 and k == len(pick) - 1 and len(pick) > 1 and rng.random() < 0.35:
            positive = False
        if rating <= 2 and rng.random() < 0.15:
            positive = True
        bank = (pos_en if positive else neg_en) if lang == "en" else (pos_ar if positive else neg_ar)
        parts.append(rng.choice(bank))
    joiner = ". " if lang == "en" else "، "
    body = joiner.join(parts) + ("." if lang == "en" else "")
    titles_en, titles_ar = TITLES[rating]
    return rng.choice(titles_en if lang == "en" else titles_ar), body


def _season(day: date) -> float:
    m = 1.0
    if date(2026, 2, 18) <= day <= date(2026, 3, 19):  # Ramadan
        m *= 1.35
    if date(2026, 3, 12) <= day <= date(2026, 3, 22):  # Eid al-Fitr shopping
        m *= 1.5
    if date(2026, 5, 22) <= day <= date(2026, 5, 29):  # Eid al-Adha
        m *= 1.3
    if date(2026, 11, 23) <= day <= date(2026, 11, 30):  # White Friday week
        m *= 2.4
    if date(2026, 8, 20) <= day <= date(2026, 9, 5):  # back to school
        m *= 1.2
    if day.weekday() in (3, 4):  # Thursday and Friday
        m *= 1.18
    return m


def seed(db: Session, orders_target: int = 2200, seed_value: int = 7) -> bool:
    if db.scalar(select(func.count(User.id))):
        return False
    rng = random.Random(seed_value)
    now = utcnow()
    today = now.date()
    password = hash_password(DEMO_PASSWORD)  # hashed once and shared by every demo account

    # ── People ──────────────────────────────────────────────────────────
    admin = User(name="Hala Mansour", email="admin@tijara.dev", phone="+962790000001", city="Amman",
                 password_hash=password, role=Role.admin, created_at=now - timedelta(days=420))  # fmt: skip
    db.add(admin)

    # ── Categories ──────────────────────────────────────────────────────
    cat_by_slug: dict[str, Category] = {}
    parent_of: dict[str, str] = {}
    for pos, (slug, en, ar, icon, rate, subs) in enumerate(CATEGORIES):
        parent = Category(slug=slug, name_en=en, name_ar=ar, icon=icon, commission_rate=rate, position=pos)
        db.add(parent)
        db.flush()
        cat_by_slug[slug] = parent
        for k, (sslug, sen, sar) in enumerate(subs):
            child = Category(slug=sslug, name_en=sen, name_ar=sar, icon=icon, commission_rate=rate, position=k,
                             parent_id=parent.id)  # fmt: skip
            db.add(child)
            cat_by_slug[sslug] = child
            parent_of[sslug] = slug
    db.flush()

    # ── Stores and products ─────────────────────────────────────────────
    stores: list[Store] = []
    products: list[Product] = []
    weight: dict[int, float] = {}
    quality: dict[int, float] = {}
    sub_of: dict[int, str] = {}
    for idx, spec in enumerate([*STORES, PENDING_STORE]):
        slug, en, ar, tag_en, tag_ar, city, color, banner, subs, (owner_name, email), fee, free_over, ship_days = spec
        pending = spec is PENDING_STORE
        owner = User(name=owner_name, email=email, phone=f"+96279{1000000 + idx * 7919:07d}", city=city,
                     password_hash=password, role=Role.vendor,
                     created_at=now - timedelta(days=3 if pending else 400 - idx * 6))  # fmt: skip
        db.add(owner)
        db.flush()
        store = Store(owner_id=owner.id, slug=slug, name_en=en, name_ar=ar, tagline_en=tag_en, tagline_ar=tag_ar,
                      city=city, color=color, banner=img(P[banner]),
                      status=StoreStatus.pending if pending else StoreStatus.approved, shipping_fee=fee,
                      free_shipping_over=free_over, ships_in_days=ship_days, created_at=owner.created_at)  # fmt: skip
        db.add(store)
        db.flush()
        if pending:
            continue
        stores.append(store)
        for sub in subs:
            cat = cat_by_slug[sub]
            group = parent_of[sub]
            for k, (title_en, title_ar, brand, price, photos, attrs, tags) in enumerate(PRODUCTS[sub]):
                sale = rng.random() < 0.32
                copy = _template(title_en, title_ar, brand, group, attrs)
                age = rng.choice([rng.randint(20, 380), rng.randint(20, 380), rng.randint(2, 40)])
                product = Product(
                    store_id=store.id,
                    category_id=cat.id,
                    sku=f"{slug[:4].upper()}-{cat.id:02d}{k:02d}",
                    brand=brand,
                    title_en=title_en,
                    title_ar=title_ar,
                    description_en=copy["description_en"],
                    description_ar=copy["description_ar"],
                    price=float(price),
                    compare_at=money(price * rng.choice([1.15, 1.2, 1.25, 1.3, 1.4])) if sale else None,
                    images=[img(P[ph]) for ph in photos],
                    attributes=attrs,
                    tags=tags.split() + [cat.name_en.lower(), cat.name_ar],
                    status=ProductStatus.active,
                    created_at=now - timedelta(days=age),
                )
                axes = AXES.get(sub, {})
                combos = list(itertools.product(*[[(name, v, d) for v, d in values] for name, values in axes.items()]))
                if not combos:
                    combos = [()]
                rng.shuffle(combos)
                combos = sorted(combos[:12], key=lambda c: [x[1] for x in c])
                for n, combo in enumerate(combos):
                    product.variants.append(
                        Variant(
                            sku=f"{product.sku}-{n + 1:02d}",
                            options={name: value for name, value, _ in combo},
                            price_delta=float(sum(d for _, _, d in combo)),
                            stock=0,
                        )
                    )
                db.add(product)
                products.append(product)
    db.flush()
    for p in products:
        # Cheaper everyday items sell more; a lognormal factor makes a few of them hits.
        weight[p.id] = rng.lognormvariate(0, 0.7) * (1 / math.sqrt(max(p.price, 3)))
        quality[p.id] = min(4.9, max(3.2, rng.gauss(4.35, 0.35)))
        sub_of[p.id] = next(c for c in cat_by_slug.values() if c.id == p.category_id).slug
    by_parent: dict[str, list[Product]] = defaultdict(list)
    by_store: dict[int, list[Product]] = defaultdict(list)
    for p in products:
        by_parent[parent_of[sub_of[p.id]]].append(p)
        by_store[p.store_id].append(p)

    # ── Coupons ─────────────────────────────────────────────────────────
    store_by_slug = {s.slug: s for s in stores}
    coupons = [
        Coupon(code="WELCOME10", kind=CouponKind.percent, value=10, max_discount=15, min_subtotal=20,
               created_at=now - timedelta(days=360)),
        Coupon(code="TIJARA5", kind=CouponKind.fixed, value=5, min_subtotal=40, created_at=now - timedelta(days=200)),
        Coupon(code="WHITEFRIDAY", kind=CouponKind.percent, value=20, max_discount=40, min_subtotal=50,
               starts_at=datetime(2026, 11, 23), ends_at=datetime(2026, 11, 30, 23, 59), created_at=datetime(2026, 11, 1)),
        Coupon(code="NOVA25", store_id=store_by_slug["nova-electronics"].id, kind=CouponKind.fixed, value=25,
               min_subtotal=400, created_at=now - timedelta(days=150)),
        Coupon(code="GLOW15", store_id=store_by_slug["dead-sea-glow"].id, kind=CouponKind.percent, value=15,
               min_subtotal=20, created_at=now - timedelta(days=120)),
        Coupon(code="MOCHA10", store_id=store_by_slug["mocha-roastery"].id, kind=CouponKind.percent, value=10,
               min_subtotal=15, created_at=now - timedelta(days=90)),
        Coupon(code="STEP20", store_id=store_by_slug["step-up"].id, kind=CouponKind.percent, value=20, max_discount=15,
               min_subtotal=50, usage_limit=200, created_at=now - timedelta(days=60)),
    ]  # fmt: skip
    db.add_all(coupons)
    db.flush()

    # ── Shoppers ────────────────────────────────────────────────────────
    customers: list[User] = []
    demo_customer = User(name="Layla Haddad", email="customer@tijara.dev", phone="+962795550123", city="Amman",
                         password_hash=password, role=Role.customer, created_at=now - timedelta(days=330))  # fmt: skip
    db.add(demo_customer)
    customers.append(demo_customer)
    city_names = [c for c, _ in CITIES]
    city_weights = [w for _, w in CITIES]
    used = set()
    for i in range(84):
        while True:
            k = rng.randrange(len(LATIN_FIRST))
            last = rng.choice(LAST)
            if (k, last) not in used:
                used.add((k, last))
                break
        first = LATIN_FIRST[k] if rng.random() < 0.6 else ARABIC_FIRST[k]
        latin = LATIN_FIRST[k].lower()
        u = User(
            name=f"{first} {last}",
            email=f"{latin}.{last.lower()}{i}@example.com",
            phone=f"+96277{rng.randrange(10**6, 10**7)}",
            city=rng.choices(city_names, city_weights)[0],
            password_hash=password,
            role=Role.customer,
            created_at=now - timedelta(days=rng.randint(20, 400)),
        )
        db.add(u)
        customers.append(u)
    db.flush()
    loyalty = {u.id: rng.paretovariate(1.6) for u in customers}
    loyalty[demo_customer.id] = 4.0

    # ── Orders ──────────────────────────────────────────────────────────
    start_day = today - timedelta(days=365)
    days = [start_day + timedelta(days=d) for d in range(1, 366)]
    raw = [(0.65 + 0.35 * d / 365) * _season(day) for d, day in enumerate(days)]
    scale = orders_target / sum(raw)
    plist = list(products)
    pweights = [weight[p.id] for p in plist]
    history: dict[int, list[Order]] = defaultdict(list)
    item_rows: list[tuple[OrderItem, StoreOrder, Order]] = []
    seq = 0

    def pick_basket() -> list[tuple[Variant, int]]:
        first = rng.choices(plist, pweights)[0]
        basket = [first]
        extra = rng.choices([0, 1, 2, 3], [0.55, 0.3, 0.11, 0.04])[0]
        for _ in range(extra):
            r = rng.random()
            if r < 0.45:
                pool = by_parent[parent_of[sub_of[first.id]]]
            elif r < 0.7:
                pool = by_store[first.store_id]
            else:
                pool = plist
            candidate = rng.choices(pool, [weight[p.id] for p in pool])[0]
            if candidate not in basket:
                basket.append(candidate)
        lines = []
        for p in basket:
            qty = 1 if p.price > 30 else rng.choices([1, 2, 3], [0.75, 0.2, 0.05])[0]
            lines.append((rng.choice(p.variants), qty))
        return lines

    def make_order(customer: User, at: datetime, lines: list[tuple[Variant, int]], method: PaymentMethod,
                   coupon: Coupon | None, final_status: FulfilmentStatus | None, address_city: str | None = None) -> Order:  # fmt: skip
        nonlocal seq
        seq += 1
        groups: dict[int, list[tuple[Variant, int]]] = defaultdict(list)
        for v, q in lines:
            groups[v.product.store_id].append((v, q))
        store_map = {s.id: s for s in stores}
        parcels = []
        for sid, glines in groups.items():
            s = store_map[sid]
            sub = money(sum(v.price * q for v, q in glines))
            ship = 0.0 if (s.free_shipping_over is not None and sub >= s.free_shipping_over) else s.shipping_fee
            commission = money(sum(v.price * q * cat_rate[v.product.category_id] for v, q in glines))
            parcels.append([s, glines, sub, ship, 0.0, 0.0, commission])
        subtotal = money(sum(p[2] for p in parcels))
        if coupon is not None:
            if coupon.store_id is None:
                amount = coupon.value if coupon.kind == CouponKind.fixed else subtotal * coupon.value / 100
                amount = min(amount, coupon.max_discount or amount, subtotal)
                allocated = 0.0
                for k, p in enumerate(parcels):
                    share = money(amount - allocated) if k == len(parcels) - 1 else money(amount * p[2] / subtotal)
                    p[5] = share
                    allocated += share
            else:
                for p in parcels:
                    if p[0].id == coupon.store_id:
                        amount = coupon.value if coupon.kind == CouponKind.fixed else p[2] * coupon.value / 100
                        p[4] = money(min(amount, coupon.max_discount or amount, p[2]))
            coupon.used_count += 1
        shipping = money(sum(p[3] for p in parcels))
        discount = money(sum(p[4] + p[5] for p in parcels))
        total = money(subtotal + shipping - discount)
        city = address_city or customer.city or "Amman"
        past = history[customer.id]
        resale = sum(v.price * q for v, q in lines if sub_of[v.product_id] in HIGH_RESALE)
        risk = score_order(
            OrderSignals(
                total=total,
                payment_method=method.value,
                max_quantity=max(q for _, q in lines),
                electronics_share=resale / subtotal if subtotal else 0,
                account_age_days=(at - customer.created_at).total_seconds() / 86400,
                previous_orders=len(past),
                previous_average=sum(o.total for o in past) / len(past) if past else 0,
                previous_refunds=sum(1 for o in past if o.refunded > 0),
                orders_last_hour=sum(1 for o in past if timedelta(0) <= at - o.created_at <= timedelta(hours=1)),
                city_matches_profile=(customer.city or city) == city,
            )
        )
        order = Order(
            number=f"TJ-{at:%y%m}-{seq:05d}-{rng.randrange(16, 256):02X}",
            customer_id=customer.id,
            address={
                "name": customer.name,
                "phone": customer.phone or "",
                "city": city,
                "area": rng.choice(
                    [
                        "Abdoun",
                        "Sweifieh",
                        "Khalda",
                        "Jabal Amman",
                        "Tla' Al Ali",
                        "Shmeisani",
                        "Downtown",
                        "University St.",
                    ]
                ),
                "street": f"{rng.choice(['Al Rawabi', 'Mecca', 'Zahran', 'Wasfi Al Tal', 'Al Madina', 'King Abdullah II'])} St. {rng.randint(3, 120)}",
            },  # fmt: skip
            payment_method=method,
            payment_status=PaymentStatus.pending if method == PaymentMethod.cod else PaymentStatus.paid,
            coupon_code=coupon.code if coupon else None,
            subtotal=subtotal,
            shipping=shipping,
            discount=discount,
            total=total,
            risk_score=risk.score,
            risk_reasons=risk.reasons,
            refunded=0.0,
            created_at=at,
        )
        for s, glines, sub, ship, sdisc, pdisc, commission in parcels:
            so = StoreOrder(store_id=s.id, status=FulfilmentStatus.pending, subtotal=sub, shipping=ship,
                            store_discount=sdisc, platform_discount=pdisc, commission=commission, created_at=at)  # fmt: skip
            so.store = s
            for v, q in glines:
                item = OrderItem(product_id=v.product_id, variant_id=v.id, title=v.product.title_en,
                                 variant_label=v.label, image=(v.product.images or [None])[0], unit_price=v.price,
                                 quantity=q, commission_rate=cat_rate[v.product.category_id])  # fmt: skip
                item.product = v.product
                so.items.append(item)
                v.product.sold_count += q
                item_rows.append((item, so, order))
            order.store_orders.append(so)
            _advance(rng, so, at, now, final_status, s.ships_in_days)
        live = [so for so in order.store_orders if so.status != FulfilmentStatus.cancelled]
        if method == PaymentMethod.cod and live and all(so.status == FulfilmentStatus.delivered for so in live):
            order.payment_status = PaymentStatus.paid
        if not live:
            if order.payment_status == PaymentStatus.paid:
                order.refunded = order.total
                order.payment_status = PaymentStatus.refunded
            for so in order.store_orders:
                for it in so.items:
                    it.product.sold_count -= it.quantity
        db.add(order)
        history[customer.id].append(order)
        return order

    cat_rate = {c.id: c.commission_rate for c in cat_by_slug.values()}
    active_coupons = [c for c in coupons if c.code not in ("WHITEFRIDAY",)]
    white_friday = next(c for c in coupons if c.code == "WHITEFRIDAY")
    for d, day in enumerate(days):
        n = _poisson(rng, raw[d] * scale)
        for _ in range(n):
            at = datetime.combine(day, datetime.min.time()) + timedelta(
                minutes=rng.choices(range(24), [1, 1, 1, 1, 1, 1, 2, 3, 4, 5, 6, 7, 7, 6, 6, 6, 7, 8, 9, 10, 10, 9, 6, 3])[0] * 60
                + rng.randint(0, 59)
            )  # fmt: skip
            if at >= now:
                at = now - timedelta(minutes=rng.randint(5, 600))
            eligible = [c for c in customers if c.created_at <= at]
            customer = rng.choices(eligible, [loyalty[c.id] for c in eligible])[0]
            lines = pick_basket()
            method = rng.choices(list(PaymentMethod), [0.45, 0.25, 0.30])[0]
            coupon = None
            if date(2026, 11, 23) <= day <= date(2026, 11, 30) and rng.random() < 0.45:
                coupon = white_friday
            elif rng.random() < 0.1:
                c = rng.choice(active_coupons)
                if c.created_at <= at and (
                    c.store_id is None or any(v.product.store_id == c.store_id for v, _ in lines)
                ):
                    coupon = c
            if coupon is not None:
                stores_sub = defaultdict(float)
                for v, q in lines:
                    stores_sub[v.product.store_id] += v.price * q
                base = stores_sub[coupon.store_id] if coupon.store_id else sum(stores_sub.values())
                if base < coupon.min_subtotal:
                    coupon = None
            make_order(customer, at, lines, method, coupon, None)
        if d % 20 == 0:
            db.flush()  # small units of work keep the flush fast
    db.flush()

    # Orders held by the risk engine: brand-new accounts, big cash-on-delivery electronics baskets.
    phones = [p for p in products if sub_of[p.id] in ("phones", "laptops")]
    for k in range(3):
        fresh = User(name=f"{rng.choice(LATIN_FIRST)} {rng.choice(LAST)}", email=f"new.buyer{k}@example.com",
                     phone=f"+96278{rng.randrange(10**6, 10**7)}", city="Irbid", password_hash=password,
                     role=Role.customer, created_at=now - timedelta(hours=5 + k * 3))  # fmt: skip
        db.add(fresh)
        db.flush()
        loyalty[fresh.id] = 0.0
        p = rng.choice(phones)
        lines = [(p.variants[0], rng.choice([3, 5, 6]))] + ([(rng.choice(phones).variants[-1], 1)] if k == 2 else [])
        make_order(fresh, now - timedelta(hours=2 + k), lines, PaymentMethod.cod, None, FulfilmentStatus.on_hold,
                   address_city="Aqaba" if k else "Zarqa")  # fmt: skip

    # A clear recent history for the demo shopper and the demo vendor (Nova Electronics).
    nova = store_by_slug["nova-electronics"]
    nova_items = by_store[nova.id]
    demo_lines = [
        (now - timedelta(days=6, hours=3), [(rng.choice(by_parent["beauty"]).variants[0], 1), (nova_items[-1].variants[0], 1)], FulfilmentStatus.delivered),
        (now - timedelta(days=2, hours=5), [(nova_items[0].variants[1], 1)], FulfilmentStatus.shipped),
        (now - timedelta(hours=20), [(rng.choice(by_parent["grocery"]).variants[0], 2), (rng.choice(by_parent["home"]).variants[0], 1)], FulfilmentStatus.processing),
    ]  # fmt: skip
    for at, lines, final in demo_lines:
        make_order(demo_customer, at, lines, PaymentMethod.card, None, final)
    for hours in (1, 3, 7):
        buyer = rng.choice(customers[1:])
        make_order(buyer, now - timedelta(hours=hours), [(rng.choice(nova_items).variants[0], 1)], PaymentMethod.cliq,
                   None, FulfilmentStatus.pending)  # fmt: skip
    db.flush()

    # ── Returns ─────────────────────────────────────────────────────────
    reasons = ["damaged", "not_as_described", "wrong_item", "size", "changed_mind"]
    returned: set[int] = set()
    for item, so, order in item_rows:
        if so.status != FulfilmentStatus.delivered or so.delivered_at is None:
            continue
        sub = sub_of[item.product_id]
        rate = 0.09 if parent_of[sub] == "fashion" else 0.03
        if rng.random() >= rate or order.customer_id == demo_customer.id:
            continue
        age = (now - so.delivered_at).days
        share = (so.store_discount + so.platform_discount) / so.subtotal if so.subtotal else 0
        amount = money(item.line_total * (1 - share))
        status = ReturnStatus.requested if age <= 5 else rng.choices([ReturnStatus.refunded, ReturnStatus.rejected], [0.85, 0.15])[0]  # fmt: skip
        rr = ReturnRequest(reason="size" if parent_of[sub] == "fashion" and rng.random() < 0.6 else rng.choice(reasons),
                           note="", status=status, amount=amount,
                           created_at=so.delivered_at + timedelta(days=rng.randint(1, 5)))  # fmt: skip
        rr.item_id = item.id
        returned.add(item.id)
        if status != ReturnStatus.requested:
            rr.resolved_at = rr.created_at + timedelta(days=rng.randint(1, 4))
        if status == ReturnStatus.refunded:
            item.product.sold_count -= item.quantity
            if order.payment_status == PaymentStatus.pending:
                order.payment_status = PaymentStatus.paid
            order.refunded = money(min(order.total, order.refunded + amount))
            order.payment_status = (
                PaymentStatus.refunded if order.refunded >= order.total - 0.005 else PaymentStatus.partially_refunded
            )
        db.add(rr)

    # ── Reviews ─────────────────────────────────────────────────────────
    for item, so, order in item_rows:
        if so.status != FulfilmentStatus.delivered or so.delivered_at is None or item.id in returned:
            continue
        if order.customer_id == demo_customer.id and so.delivered_at > now - timedelta(days=10):
            continue  # leave the demo shopper something to review
        if rng.random() > 0.42:
            continue
        q = quality[item.product_id]
        rating = max(1, min(5, round(rng.gauss(q, 0.85))))
        sub = sub_of[item.product_id]
        group = _aspect_group(sub, parent_of[sub])
        lang = "ar" if rng.random() < 0.5 else "en"
        title, body = _review_text(rng, rating, GROUP_ASPECTS.get(group, GROUP_ASPECTS["home"]), lang)
        analysis = review_ai.analyze(f"{title}. {body}", rating)
        r = Review(product_id=item.product_id, user_id=order.customer_id, rating=rating, title=title, body=body,
                   language=lang, sentiment=analysis.sentiment, aspects=analysis.aspects,
                   helpful=int(rng.expovariate(0.4)),
                   created_at=min(now, so.delivered_at + timedelta(days=rng.randint(1, 12))))  # fmt: skip
        r.item_id = item.id
        if rating <= 3 and rng.random() < 0.55:
            r.reply = (
                "We're sorry to hear this. Please message us and we'll make it right."
                if lang == "en"
                else "نعتذر عن ذلك، تواصل معنا وسنحل المشكلة بأسرع وقت."
            )
        elif rating == 5 and rng.random() < 0.15:
            r.reply = "Thank you for your support!" if lang == "en" else "شكرًا لثقتك بنا!"
        db.add(r)
    db.flush()
    for p in products:
        avg, count = db.execute(
            select(func.avg(Review.rating), func.count(Review.id)).where(Review.product_id == p.id)
        ).one()
        p.rating_avg = round(float(avg or 0), 2)
        p.rating_count = int(count or 0)
        p.views = int(p.sold_count * rng.uniform(18, 40) + rng.randint(40, 400))

    # ── Stock levels: a realistic mix of healthy, low and sold-out items ──
    recent_units: dict[int, int] = defaultdict(int)
    for item, so, _order in item_rows:
        if so.created_at >= now - timedelta(days=28) and so.status != FulfilmentStatus.cancelled:
            recent_units[item.product_id] += item.quantity
    for p in products:
        weekly = max(recent_units[p.id] / 4, 0.4)
        cover_weeks = rng.choices([0, 0.6, 1.5, 3, 6, 10], [0.05, 0.1, 0.15, 0.25, 0.3, 0.15])[0]
        total = round(weekly * cover_weeks)
        if cover_weeks and total == 0:
            total = rng.randint(2, 6)
        shares = [rng.random() + 0.2 for _ in p.variants]
        for v, s in zip(p.variants, shares, strict=True):
            v.stock = int(round(total * s / sum(shares)))
        if total and all(v.stock == 0 for v in p.variants):
            p.variants[0].stock = total
    # Demo-account items must be in stock so the checkout demo always works.
    for v in itertools.chain.from_iterable(p.variants for p in nova_items[:3]):
        v.stock = max(v.stock, 8)

    # ── Payouts: monthly transfers of cleared earnings ─────────────────
    db.flush()
    hold = timedelta(days=7)
    for s in stores:
        cleared: dict[tuple[int, int], float] = defaultdict(float)
        sos = db.scalars(
            select(StoreOrder).where(StoreOrder.store_id == s.id, StoreOrder.status == FulfilmentStatus.delivered)
        )
        for so in sos:
            if so.delivered_at and so.delivered_at <= now - hold:
                month = (so.delivered_at + hold).replace(day=1)
                cleared[(month.year, month.month)] += so.vendor_net
        months = sorted(cleared)
        for year, month in months[:-1]:
            paid_at = datetime(year, month, 1) + timedelta(days=rng.randint(31, 36))
            if paid_at >= now:
                continue
            db.add(Payout(store_id=s.id, amount=money(cleared[(year, month)] * 0.92), status=PayoutStatus.paid,
                          reference=f"TRF-{rng.randrange(16**8):08X}", created_at=paid_at - timedelta(days=2),
                          paid_at=paid_at))  # fmt: skip
    for slug in ("soundhouse", "bayt-living"):
        db.add(Payout(store_id=store_by_slug[slug].id, amount=round(rng.uniform(180, 420), 2),
                      status=PayoutStatus.requested, created_at=now - timedelta(days=1)))  # fmt: skip

    # ── An audit trail of the platform's history ───────────────────────
    db.flush()
    trail: list[AuditEvent] = []
    for s in stores:
        if s.status == StoreStatus.approved:
            trail.append(
                AuditEvent(
                    user_id=s.owner_id,
                    action="register",
                    entity="store",
                    entity_id=s.id,
                    detail=s.name_en,
                    created_at=s.created_at,
                )
            )
            trail.append(
                AuditEvent(
                    user_id=admin.id,
                    action="approved",
                    entity="store",
                    entity_id=s.id,
                    detail=s.name_en,
                    created_at=s.created_at + timedelta(hours=rng.randint(3, 30)),
                )
            )
    for po in db.scalars(select(Payout).where(Payout.status == PayoutStatus.paid)):
        trail.append(
            AuditEvent(
                user_id=po.store.owner_id,
                action="request",
                entity="payout",
                entity_id=po.id,
                detail=f"{po.amount:.2f} JOD",
                created_at=po.created_at,
            )
        )
        trail.append(
            AuditEvent(
                user_id=admin.id,
                action="pay",
                entity="payout",
                entity_id=po.id,
                detail=po.reference,
                created_at=po.paid_at,
            )
        )
    recent = db.scalars(
        select(StoreOrder).where(StoreOrder.created_at >= now - timedelta(days=10)).order_by(StoreOrder.created_at)
    )
    for so in recent:
        if so.status in (FulfilmentStatus.shipped, FulfilmentStatus.delivered):
            trail.append(
                AuditEvent(
                    user_id=so.store.owner_id,
                    action="ship",
                    entity="store_order",
                    entity_id=so.id,
                    detail=so.carrier,
                    created_at=so.created_at + timedelta(hours=rng.randint(6, 30)),
                )
            )
    for c in rng.sample([c for c in cat_by_slug.values() if c.parent_id is None], 2):
        trail.append(
            AuditEvent(
                user_id=admin.id,
                action="commission",
                entity="category",
                entity_id=c.id,
                detail=f"{c.commission_rate * 100:.0f}%",
                created_at=now - timedelta(days=rng.randint(5, 40)),
            )
        )
    db.add_all([e for e in trail if e.created_at and e.created_at <= now])  # fmt: skip

    # ── Wishlist and a few notifications for the demo accounts ──────────
    for p in rng.sample(products, 6):
        db.add(Wish(user_id=demo_customer.id, product_id=p.id, created_at=now - timedelta(days=rng.randint(1, 60))))
    vendor = nova.owner
    db.add_all(
        [
            Notification(user_id=vendor.id, kind="order", title="3 new orders today", body="Ready to accept",
                         link="/app/orders", created_at=now - timedelta(hours=1)),
            Notification(user_id=vendor.id, kind="stock", title="Low stock on best sellers",
                         body="See the inventory forecast", link="/app/inventory", created_at=now - timedelta(hours=6)),
            Notification(user_id=demo_customer.id, kind="order", title="Your parcel has shipped",
                         body="Track it from your orders", link="/app/orders", created_at=now - timedelta(days=2)),
            Notification(user_id=admin.id, kind="risk", title="3 orders held for review",
                         body="High-value cash on delivery from new accounts", link="/app/risk",
                         created_at=now - timedelta(hours=2)),
            Notification(user_id=admin.id, kind="store", title="New seller application: Zaytouna Organics",
                         body="Ajloun", link="/app/stores", created_at=now - timedelta(days=3)),
        ]
    )  # fmt: skip
    db.commit()
    return True


def _poisson(rng: random.Random, lam: float) -> int:
    threshold, k, prod = math.exp(-lam), 0, rng.random()
    while prod > threshold:
        k += 1
        prod *= rng.random()
    return k


def _advance(rng: random.Random, so: StoreOrder, at: datetime, now: datetime, final: FulfilmentStatus | None,
             ship_days: int) -> None:  # fmt: skip
    """Walk a parcel through its life according to its age (or to a forced final state)."""
    age = now - at
    events = [OrderEvent(status="placed", created_at=at)]
    if final is None:
        if rng.random() < 0.03 and age > timedelta(hours=6):
            final = FulfilmentStatus.cancelled
        elif age > timedelta(days=ship_days + 4):
            final = FulfilmentStatus.delivered
        elif age > timedelta(days=ship_days + 1):
            final = rng.choice([FulfilmentStatus.shipped, FulfilmentStatus.delivered])
        elif age > timedelta(hours=10):
            final = rng.choice([FulfilmentStatus.processing, FulfilmentStatus.shipped])
        else:
            final = rng.choice([FulfilmentStatus.pending, FulfilmentStatus.processing])
    if final == FulfilmentStatus.on_hold:
        events = [OrderEvent(status="on_hold", note="Waiting for a risk review", created_at=at)]
    if final == FulfilmentStatus.cancelled:
        events.append(OrderEvent(status="cancelled", note="Cancelled by the customer",
                                 created_at=at + timedelta(hours=rng.randint(1, 8))))  # fmt: skip
    order = [FulfilmentStatus.processing, FulfilmentStatus.shipped, FulfilmentStatus.delivered]
    if final in order:
        t = at + timedelta(hours=rng.randint(1, 10))
        events.append(OrderEvent(status="processing", created_at=t))
        if final in order[1:]:
            late = rng.random() < 0.08
            t = at + timedelta(days=ship_days + (rng.randint(1, 3) if late else 0), hours=rng.randint(0, 12))
            t = min(t, now - timedelta(minutes=30))
            so.shipped_at = t
            so.carrier = rng.choice(["Aramex", "SMSA", "Jordan Post", "Naqel"])
            so.tracking_number = f"{so.carrier[:2].upper()}{rng.randrange(10**8, 10**9)}"
            events.append(OrderEvent(status="shipped", created_at=t))
        if final == FulfilmentStatus.delivered:
            t = min(
                so.shipped_at + timedelta(days=rng.randint(1, 3), hours=rng.randint(0, 8)), now - timedelta(minutes=10)
            )
            so.delivered_at = t
            events.append(OrderEvent(status="delivered", created_at=t))
    so.status = final
    so.events.extend(events)
