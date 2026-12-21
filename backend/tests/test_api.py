import pytest
from sqlalchemy import select

from app.db import SessionLocal
from app.models import Order, Product, Store, StoreOrder, Variant

from .conftest import PASSWORD, login

ADDRESS = {
    "name": "Layla Haddad",
    "phone": "+962795550123",
    "city": "Amman",
    "area": "Abdoun",
    "street": "Zahran St. 12",
}


def variant_of(store_slug: str, *, min_price: float = 0, max_price: float = 1e9, skip: int = 0) -> Variant:
    with SessionLocal() as db:
        store = db.scalar(select(Store).where(Store.slug == store_slug))
        products = db.scalars(
            select(Product)
            .where(Product.store_id == store.id, Product.price >= min_price, Product.price <= max_price)
            .order_by(Product.id)
        ).all()
        p = products[skip]
        v = p.variants[0]
        v.stock = max(v.stock, 30)
        db.commit()
        db.refresh(v)
        return v


def quote(client, items, coupon=None):
    r = client.post("/api/cart/quote", json={"items": items, "coupon": coupon})
    assert r.status_code == 200, r.text
    return r.json()


def checkout(client, headers, items, method="card", coupon=None):
    return client.post(
        "/api/orders",
        json={"items": items, "coupon": coupon, "address": ADDRESS, "payment_method": method},
        headers=headers,
    )


# ── Auth ────────────────────────────────────────────────────────────────


def test_health(client):
    assert client.get("/api/health").json()["status"] == "ok"


def test_login_and_me(client, vendor):
    me = client.get("/api/auth/me", headers=vendor).json()
    assert me["role"] == "vendor" and me["store_id"]


def test_wrong_password_is_rejected(client):
    r = client.post("/api/auth/login", json={"email": "admin@tijara.dev", "password": "nope-nope"})
    assert r.status_code == 401


def test_register_creates_a_customer(client):
    r = client.post(
        "/api/auth/register",
        json={"name": "Test Shopper", "email": "shopper@example.org", "password": "secret-pass-1", "city": "Irbid"},
    )
    assert r.status_code == 201
    assert r.json()["user"]["role"] == "customer"
    again = client.post(
        "/api/auth/register", json={"name": "Again", "email": "SHOPPER@example.org", "password": "secret-pass-1"}
    )
    assert again.status_code == 409


def test_role_guards(client, customer, vendor):
    assert client.get("/api/admin/dashboard", headers=customer).status_code == 403
    assert client.get("/api/vendor/dashboard", headers=customer).status_code == 403
    assert client.get("/api/admin/dashboard").status_code == 401
    assert checkout(client, vendor, [{"variant_id": 1, "quantity": 1}]).status_code == 403


# ── Catalogue and search ────────────────────────────────────────────────


def test_categories_tree(client):
    cats = client.get("/api/categories").json()
    assert len(cats) == 8
    electronics = next(c for c in cats if c["slug"] == "electronics")
    assert electronics["count"] > 10 and len(electronics["children"]) == 6
    assert electronics["commission_rate"] == 0.07


def test_home_sections(client):
    home = client.get("/api/home").json()
    for key in ("deals", "bestsellers", "top_rated", "new_arrivals", "trending", "stores"):
        assert home[key], key
    assert all(p["discount_pct"] for p in home["deals"])
    assert home["stats"]["orders"] > 2000


def test_browse_pagination_and_facets(client):
    r = client.get("/api/products", params={"size": 10}).json()
    assert r["total"] > 100 and len(r["items"]) == 10 and r["pages"] >= 11
    assert r["sort"] == "popular"
    assert r["facets"]["brands"] and r["facets"]["categories"] and r["facets"]["stores"]


def test_search_finds_headphones_in_english_and_arabic(client):
    for q in ("wireless headphones", "سماعات لاسلكية"):
        r = client.get("/api/products", params={"q": q}).json()
        assert r["total"] > 0, q
        top3 = [p["title_en"] for p in r["items"][:3]]
        assert any("Pulse" in t and "headphones" in t for t in top3), (q, top3)


def test_search_understands_price_and_shows_chips(client):
    r = client.get("/api/products", params={"q": "sneakers under 60"}).json()
    assert r["total"] > 0
    assert all(p["price"] <= 60 for p in r["items"])
    assert r["query"]["max_price"] == 60
    assert r["query"]["chips"][0]["key"] == "max_price"


def test_search_corrects_typos(client):
    r = client.get("/api/products", params={"q": "labtop"}).json()
    assert r["total"] > 0 and r["corrected"]
    assert "laptop" in r["items"][0]["title_en"].lower()


def test_filters_and_sorting(client):
    r = client.get("/api/products", params={"category": "electronics", "sort": "price_asc", "size": 60}).json()
    prices = [p["price"] for p in r["items"]]
    assert prices == sorted(prices)
    r = client.get("/api/products", params={"brand": "Pulse"}).json()
    assert r["total"] and all(p["brand"] == "Pulse" for p in r["items"])
    r = client.get("/api/products", params={"on_sale": True}).json()
    assert all(p["compare_at"] > p["price"] for p in r["items"])
    r = client.get("/api/products", params={"color": "Black", "category": "phones"}).json()
    assert r["total"] > 0


def test_unknown_category_is_404(client):
    assert client.get("/api/products", params={"category": "nope"}).status_code == 404


def test_suggest(client):
    r = client.get("/api/search/suggest", params={"q": "coff"}).json()
    assert r["products"] and any(
        "coffee" in p["title_en"].lower() or "espresso" in p["title_en"].lower() for p in r["products"]
    )


def test_product_page_and_related(client):
    p = client.get("/api/products", params={"q": "Nova X12 smartphone"}).json()["items"][0]
    detail = client.get(f"/api/products/{p['id']}").json()
    assert detail["variants"] and "Storage" in detail["axes"] and detail["store"]["slug"] == "nova-electronics"
    assert detail["parent_category"]["slug"] == "electronics"
    similar = client.get(f"/api/products/{p['id']}/similar").json()
    assert similar and all(s["id"] != p["id"] for s in similar)
    assert isinstance(client.get(f"/api/products/{p['id']}/bought-together").json(), list)


def test_reviews_summary(client):
    best = client.get("/api/products", params={"sort": "popular"}).json()["items"][0]
    r = client.get(f"/api/products/{best['id']}/reviews").json()
    s = r["summary"]
    assert s["count"] == r["total"] > 0
    assert s["summary_en"] and s["summary_ar"]
    assert sum(s["histogram"].values()) == s["count"]
    assert client.get(f"/api/products/{best['id']}/reviews", params={"rating": 5}).json()["items"][0]["rating"] == 5


def test_stores(client):
    stores = client.get("/api/stores").json()
    assert len(stores) == 12 and all(s["status"] == "approved" for s in stores)
    page = client.get("/api/stores/mocha-roastery").json()
    assert page["products"] > 0 and page["rating"] > 0
    assert client.get("/api/stores/zaytouna").status_code == 404  # pending approval


def test_recommendations(client, customer):
    anon = client.get("/api/recommendations").json()
    assert not anon["personal"] and anon["items"]
    mine = client.get("/api/recommendations", headers=customer).json()
    assert mine["personal"] and mine["items"]


def test_wishlist(client, customer):
    pid = client.get("/api/products").json()["items"][3]["id"]
    assert client.put(f"/api/wishlist/{pid}", headers=customer).status_code == 204
    assert pid in client.get("/api/wishlist/ids", headers=customer).json()
    assert client.delete(f"/api/wishlist/{pid}", headers=customer).status_code == 204
    assert pid not in client.get("/api/wishlist/ids", headers=customer).json()


# ── Cart and checkout ───────────────────────────────────────────────────


def test_quote_groups_by_store_and_charges_shipping(client):
    coffee = variant_of("mocha-roastery", max_price=8)
    pen = variant_of("qalam", max_price=8)
    q = quote(client, [{"variant_id": coffee.id, "quantity": 1}, {"variant_id": pen.id, "quantity": 1}])
    assert len(q["stores"]) == 2
    for group in q["stores"]:
        assert group["shipping"] > 0 and group["free_shipping_gap"] > 0
    assert q["total"] == round(q["subtotal"] + q["shipping"], 2)


def test_free_shipping_threshold(client):
    coffee = variant_of("mocha-roastery", max_price=8)
    q = quote(client, [{"variant_id": coffee.id, "quantity": 5}])
    group = q["stores"][0]
    assert (group["shipping"] == 0) == (group["subtotal"] >= 25)


def test_coupons(client):
    v = variant_of("rawabi-fashion", min_price=20)
    q = quote(client, [{"variant_id": v.id, "quantity": 1}], "welcome10")
    assert q["coupon"]["code"] == "WELCOME10" and q["discount"] > 0
    assert quote(client, [{"variant_id": v.id, "quantity": 1}], "NOVA25")["coupon_error"] == "not_applicable"
    assert quote(client, [{"variant_id": v.id, "quantity": 1}], "WHITEFRIDAY")["coupon_error"] == "expired"
    assert quote(client, [{"variant_id": v.id, "quantity": 1}], "BOGUS")["coupon_error"] == "invalid"


def test_store_coupon_only_discounts_its_store(client):
    glow = variant_of("dead-sea-glow", min_price=10)
    tea = variant_of("mocha-roastery")
    q = quote(client, [{"variant_id": glow.id, "quantity": 2}, {"variant_id": tea.id, "quantity": 1}], "GLOW15")
    discounts = {g["store"]["slug"]: g["discount"] for g in q["stores"]}
    assert discounts["dead-sea-glow"] > 0 and discounts["mocha-roastery"] == 0


def test_checkout_splits_the_order_and_reserves_stock(client, customer, vendor):
    phone = variant_of("nova-electronics", min_price=100)
    mug = variant_of("matbakhi", max_price=10)
    before = phone.stock
    r = checkout(client, customer, [{"variant_id": phone.id, "quantity": 1}, {"variant_id": mug.id, "quantity": 2}])
    assert r.status_code == 201, r.text
    order = r.json()
    assert len(order["store_orders"]) == 2
    assert order["payment_status"] == "paid"
    assert round(sum(s["total"] for s in order["store_orders"]), 2) == order["total"]
    with SessionLocal() as db:
        assert db.get(Variant, phone.id).stock == before - 1
    notes = client.get("/api/notifications", headers=vendor).json()
    assert any(order["number"] in n["title"] for n in notes["items"])


def test_cash_on_delivery_is_pending_until_delivered(client, customer):
    v = variant_of("qalam")
    order = checkout(client, customer, [{"variant_id": v.id, "quantity": 1}], method="cod").json()
    assert order["payment_status"] == "pending"


def test_checkout_rejects_more_than_stock(client, customer):
    v = variant_of("little-stars")
    with SessionLocal() as db:
        db.get(Variant, v.id).stock = 1
        db.commit()
    r = checkout(client, customer, [{"variant_id": v.id, "quantity": 3}])
    assert r.status_code == 409
    assert r.json()["detail"]["items"][0]["issue"] == "limited"


def test_customer_can_cancel_a_pending_parcel(client, customer):
    v = variant_of("step-up")
    stock = v.stock
    order = checkout(client, customer, [{"variant_id": v.id, "quantity": 1}]).json()
    so = order["store_orders"][0]
    r = client.post(f"/api/orders/{order['id']}/parcels/{so['id']}/cancel", headers=customer)
    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "cancelled" and data["payment_status"] == "refunded" and data["refunded"] == data["total"]
    with SessionLocal() as db:
        assert db.get(Variant, v.id).stock == stock


# ── Seller fulfilment, returns and reviews ─────────────────────────────


@pytest.fixture(scope="module")
def nova_order(client, customer):
    v = variant_of("nova-electronics", max_price=80)
    order = checkout(client, customer, [{"variant_id": v.id, "quantity": 1}]).json()
    return order, order["store_orders"][0]["id"], v


def test_fulfilment_state_machine(client, vendor, other_vendor, customer, nova_order):
    order, so_id, _ = nova_order
    assert client.get(f"/api/vendor/orders/{so_id}", headers=other_vendor).status_code == 404
    assert client.post(f"/api/vendor/orders/{so_id}/deliver", headers=vendor).status_code == 409
    assert client.post(f"/api/vendor/orders/{so_id}/accept", headers=vendor).json()["status"] == "processing"
    shipped = client.post(f"/api/vendor/orders/{so_id}/ship", json={}, headers=vendor).json()
    assert shipped["status"] == "shipped" and shipped["tracking_number"] and shipped["carrier"]
    delivered = client.post(f"/api/vendor/orders/{so_id}/deliver", headers=vendor).json()
    assert delivered["status"] == "delivered"
    mine = client.get(f"/api/orders/{order['id']}", headers=customer).json()
    assert mine["status"] == "delivered"
    assert [e["status"] for e in mine["store_orders"][0]["events"]] == ["placed", "processing", "shipped", "delivered"]


def test_review_after_delivery(client, customer, vendor, nova_order):
    order, _, v = nova_order
    item = client.get(f"/api/orders/{order['id']}", headers=customer).json()["store_orders"][0]["items"][0]
    assert item["reviewable"]
    r = client.post(
        "/api/reviews",
        json={
            "item_id": item["id"],
            "rating": 2,
            "title": "Not great",
            "body": "The battery dies fast but the screen is bright",
        },
        headers=customer,
    )
    assert r.status_code == 201, r.text
    review = r.json()
    assert review["aspects"].get("battery") == -1 and review["verified"]
    again = client.post("/api/reviews", json={"item_id": item["id"], "rating": 5}, headers=customer)
    assert again.status_code == 409
    replied = client.post(
        f"/api/vendor/reviews/{review['id']}/reply", json={"reply": "Sorry, we will help."}, headers=vendor
    )
    assert replied.json()["reply"]


def test_return_and_refund(client, customer, vendor, nova_order):
    order, _, v = nova_order
    item = client.get(f"/api/orders/{order['id']}", headers=customer).json()["store_orders"][0]["items"][0]
    r = client.post(
        "/api/returns", json={"item_id": item["id"], "reason": "damaged", "note": "Cracked"}, headers=customer
    )
    assert r.status_code == 201, r.text
    rid = r.json()["id"]
    assert (
        client.post("/api/returns", json={"item_id": item["id"], "reason": "damaged"}, headers=customer).status_code
        == 409
    )
    with SessionLocal() as db:
        stock = db.get(Variant, v.id).stock
    resolved = client.post(f"/api/vendor/returns/{rid}/resolve", json={"approve": True}, headers=vendor).json()
    assert resolved["status"] == "refunded"
    after = client.get(f"/api/orders/{order['id']}", headers=customer).json()
    assert after["refunded"] == item["refund_amount"] and after["payment_status"] in ("refunded", "partially_refunded")
    with SessionLocal() as db:
        assert db.get(Variant, v.id).stock == stock + 1
    again = client.post(f"/api/vendor/returns/{rid}/resolve", json={"approve": True}, headers=vendor)
    assert again.status_code == 409


def test_returns_need_delivery(client, customer):
    v = variant_of("qalam")
    order = checkout(client, customer, [{"variant_id": v.id, "quantity": 1}]).json()
    item = order["store_orders"][0]["items"][0]
    assert (
        client.post("/api/returns", json={"item_id": item["id"], "reason": "size"}, headers=customer).status_code == 409
    )


def test_split_order_is_partly_shipped(client, vendor, customer):
    gadget = variant_of("nova-electronics", max_price=80)
    coffee = variant_of("mocha-roastery", max_price=20)
    order = checkout(
        client, customer, [{"variant_id": gadget.id, "quantity": 1}, {"variant_id": coffee.id, "quantity": 1}]
    ).json()
    nova = next(s for s in order["store_orders"] if s["store"]["slug"] == "nova-electronics")
    client.post(f"/api/vendor/orders/{nova['id']}/accept", headers=vendor)
    client.post(f"/api/vendor/orders/{nova['id']}/ship", json={}, headers=vendor)
    assert client.get(f"/api/orders/{order['id']}", headers=customer).json()["status"] == "partially_shipped"
    shipped = client.get("/api/orders?status=shipped&size=50", headers=customer).json()["items"]
    assert order["id"] in {o["id"] for o in shipped}


# ── Risk review ─────────────────────────────────────────────────────────


def test_risky_order_is_held_until_an_admin_approves(client, admin, vendor):
    def revenue() -> float:
        return client.get("/api/vendor/dashboard", headers=vendor).json()["kpis"]["revenue"]

    before = revenue()
    r = client.post(
        "/api/auth/register",
        json={"name": "Quick Buyer", "email": "quick.buyer@example.org", "password": "secret-pass-2", "city": "Amman"},
    )
    fresh = {"Authorization": f"Bearer {r.json()['access_token']}"}
    laptop = variant_of("nova-electronics", min_price=500)
    order = checkout(client, fresh, [{"variant_id": laptop.id, "quantity": 5}], method="cod").json()
    assert order["status"] == "on_hold"
    queue = client.get("/api/admin/risk", headers=admin).json()
    held = next(o for o in queue if o["id"] == order["id"])
    assert held["risk"]["score"] >= 70 and held["risk"]["reasons"]
    assert revenue() == before  # a held order is not a sale yet
    approved = client.post(f"/api/admin/risk/{order['id']}/approve", headers=admin).json()
    assert approved["status"] == "pending"
    assert revenue() > before
    assert client.post(f"/api/admin/risk/{order['id']}/approve", headers=admin).status_code == 409


# ── Seller Center ───────────────────────────────────────────────────────


def test_vendor_dashboard(client, vendor):
    d = client.get("/api/vendor/dashboard", headers=vendor).json()
    assert d["store"]["slug"] == "nova-electronics"
    assert d["kpis"]["revenue"] > 0 and len(d["series"]) == 30
    assert d["top_products"] and set(d["balance"]) >= {"available", "pending", "paid_out"}


def test_vendor_orders_are_scoped(client, vendor):
    r = client.get("/api/vendor/orders", headers=vendor).json()
    assert r["total"] > 0
    assert all(o["store"]["slug"] == "nova-electronics" for o in r["items"])
    assert all("commission" in o and "net" in o for o in r["items"])


def test_inventory_forecast(client, vendor):
    inv = client.get("/api/vendor/inventory", headers=vendor).json()
    assert inv["items"] and sum(inv["summary"].values()) == len(inv["items"])
    row = inv["items"][0]
    assert len(row["history"]) == inv["weeks"] and len(row["forecast"]) == 4


def test_product_crud(client, vendor, other_vendor):
    cats = client.get("/api/categories").json()
    sub = next(c for c in cats if c["slug"] == "electronics")["children"][0]
    body = {
        "category_id": sub["id"],
        "title_en": "Nova Charge 65W GaN charger",
        "title_ar": "شاحن نوفا 65 واط",
        "brand": "Nova",
        "price": 29,
        "compare_at": 35,
        "images": ["https://images.unsplash.com/photo-1511707171634-5f897ff02aa9"],
        "attributes": {"Power": "65 W"},
        "tags": ["charger"],
        "variants": [{"options": {"Color": "White"}, "stock": 40}, {"options": {"Color": "Black"}, "stock": 15}],
    }
    r = client.post("/api/vendor/products", json=body, headers=vendor)
    assert r.status_code == 201, r.text
    p = r.json()
    assert p["stock"] == 55 and len(p["variants"]) == 2
    assert client.get("/api/products", params={"q": "GaN charger"}).json()["items"][0]["id"] == p["id"]
    body["variants"] = [{"id": p["variants"][0]["id"], "options": {"Color": "White"}, "stock": 10}]
    assert client.put(f"/api/vendor/products/{p['id']}", json=body, headers=vendor).json()["stock"] == 10
    assert client.patch(f"/api/vendor/products/{p['id']}", json={"compare_at": 20}, headers=vendor).status_code == 400
    assert (
        client.patch(f"/api/vendor/products/{p['id']}", json={"status": "archived"}, headers=vendor).json()["status"]
        == "archived"
    )
    assert client.get(f"/api/products/{p['id']}").status_code == 404
    assert client.get(f"/api/vendor/products/{p['id']}", headers=other_vendor).status_code == 404
    bad = {**body, "images": ["http://insecure.example/x.jpg"]}
    assert client.post("/api/vendor/products", json=bad, headers=vendor).status_code == 422


def test_vendor_coupon(client, vendor):
    r = client.post("/api/vendor/coupons", json={"code": "nova-test", "kind": "percent", "value": 10}, headers=vendor)
    assert r.status_code == 201 and r.json()["code"] == "NOVA-TEST"
    assert (
        client.post(
            "/api/vendor/coupons", json={"code": "NOVA-TEST", "kind": "fixed", "value": 5}, headers=vendor
        ).status_code
        == 409
    )
    assert (
        client.post(
            "/api/vendor/coupons", json={"code": "BIG", "kind": "percent", "value": 95}, headers=vendor
        ).status_code
        == 422
    )


def test_payout_request(client, vendor):
    before = client.get("/api/vendor/payouts", headers=vendor).json()["balance"]
    r = client.post("/api/vendor/payouts", headers=vendor)
    assert r.status_code == 201 and r.json()["amount"] == before["available"]
    after = client.get("/api/vendor/payouts", headers=vendor).json()["balance"]
    assert after["available"] == 0 and after["requested"] >= before["available"]
    assert client.post("/api/vendor/payouts", headers=vendor).status_code == 409


def test_ai_listing_tools(client, vendor):
    cats = client.get("/api/categories").json()
    phones = next(c for c in cats if c["slug"] == "electronics")["children"][0]
    d = client.post(
        "/api/vendor/ai/describe",
        json={
            "title_en": "Nova X14",
            "title_ar": "نوفا X14",
            "brand": "Nova",
            "category_id": phones["id"],
            "attributes": {"Camera": "50 MP"},
        },
        headers=vendor,
    ).json()
    assert "50 MP" in d["description_en"] and d["description_ar"]
    pc = client.post(
        "/api/vendor/ai/price-check",
        json={"title_en": "smartphone", "category_id": phones["id"], "price": 2000},
        headers=vendor,
    ).json()
    assert pc["position"] == "above" and pc["compared_with"]


# ── Admin ───────────────────────────────────────────────────────────────


def test_admin_dashboard(client, admin):
    d = client.get("/api/admin/dashboard", headers=admin).json()
    assert d["kpis"]["gmv"] > 0 and 0 < d["kpis"]["take_rate"] < 20
    assert d["categories"] and d["top_stores"] and d["todo"]["pending_stores"] >= 1


def test_admin_approves_a_store(client, admin):
    stores = client.get("/api/admin/stores", headers=admin).json()
    pending = next(s for s in stores if s["status"] == "pending")
    r = client.patch(f"/api/admin/stores/{pending['id']}", json={"status": "approved"}, headers=admin)
    assert r.json()["status"] == "approved"
    assert client.get(f"/api/stores/{pending['slug']}").status_code == 200


def test_commission_change(client, admin):
    cats = client.get("/api/admin/categories", headers=admin).json()
    beauty = next(c for c in cats if c["slug"] == "beauty")
    assert beauty["gmv_90d"] > 0
    r = client.patch(f"/api/admin/categories/{beauty['id']}", json={"commission_rate": 0.13}, headers=admin)
    assert r.json()["commission_rate"] == 0.13
    again = next(c for c in client.get("/api/admin/categories", headers=admin).json() if c["slug"] == "beauty")
    assert all(ch["commission_rate"] == 0.13 for ch in again["children"])


def test_admin_pays_out(client, admin):
    data = client.get("/api/admin/payouts", headers=admin).json()
    req = next(p for p in data["items"] if p["status"] == "requested")
    paid = client.post(f"/api/admin/payouts/{req['id']}/pay", headers=admin).json()
    assert paid["status"] == "paid" and paid["reference"].startswith("TRF-")


def test_admin_users_and_audit(client, admin):
    users = client.get("/api/admin/users", params={"role": "customer"}, headers=admin).json()
    assert len(users) > 50 and all(u["role"] == "customer" for u in users)
    events = client.get("/api/admin/audit", headers=admin).json()
    assert {"checkout", "approve"} <= {e["action"] for e in events}


def test_vendor_application(client, admin):
    r = client.post(
        "/api/auth/apply",
        json={
            "name": "New Seller",
            "email": "seller.new@example.org",
            "password": "secret-pass-3",
            "store_name_en": "Mocha Roastery",
            "store_name_ar": "محمصة",
        },
    )
    assert r.status_code == 201
    token = {"Authorization": f"Bearer {r.json()['access_token']}"}
    assert client.get("/api/vendor/dashboard", headers=token).status_code == 200
    stores = client.get("/api/admin/stores", headers=admin).json()
    assert any(s["slug"] == "mocha-roastery-2" and s["status"] == "pending" for s in stores)


# ── Invariants and realtime ─────────────────────────────────────────────


def test_money_adds_up_on_every_order():
    with SessionLocal() as db:
        for order in db.scalars(select(Order)):
            parcels: list[StoreOrder] = order.store_orders
            assert round(sum(p.payable for p in parcels), 2) == pytest.approx(order.total, abs=0.02), order.number
            for p in parcels:
                assert p.commission <= p.subtotal
                assert round(sum(i.line_total for i in p.items), 2) == pytest.approx(p.subtotal, abs=0.02)


def test_notifications_and_websocket(client, customer):
    data = client.get("/api/notifications", headers=customer).json()
    assert data["items"]
    assert client.post("/api/notifications/read", headers=customer).status_code == 204
    assert client.get("/api/notifications", headers=customer).json()["unread"] == 0
    token = customer["Authorization"].split()[1]
    with client.websocket_connect(f"/api/ws?token={token}") as ws:
        assert ws.receive_json()["type"] == "hello"
        ws.send_text("ping")
        assert ws.receive_json()["type"] == "pong"


def test_login_throttle(client):
    for _ in range(8):
        client.post("/api/auth/login", json={"email": "rami@tijara.dev", "password": "wrong-password"})
    r = client.post("/api/auth/login", json={"email": "rami@tijara.dev", "password": PASSWORD})
    assert r.status_code == 429


def test_login_helper_still_works_for_other_accounts(client):
    assert login(client, "lina@tijara.dev")
