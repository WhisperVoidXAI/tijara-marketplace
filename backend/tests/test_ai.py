from datetime import date, datetime, timedelta

import pytest

from app.ai import recommend, reviews
from app.ai.copy import describe, price_position
from app.ai.forecast import forecast_demand
from app.ai.risk import OrderSignals, score_order
from app.ai.search import Doc, SearchIndex, parse_query
from app.ai.text import edit_distance, normalize, tokens

# ── Text ────────────────────────────────────────────────────────────────


def test_normalize_unifies_arabic_letters_and_digits():
    assert normalize("أحمر") == normalize("احمر")
    assert normalize("سماعةٌ") == normalize("سماعه")
    assert "50" in normalize("أقل من ٥٠")


def test_tokens_add_cross_language_concepts():
    en = set(tokens("headphones"))
    ar = set(tokens("سماعات"))
    assert en & ar, "English and Arabic words for the same thing share a concept token"


def test_edit_distance_handles_transpositions():
    assert edit_distance("labtop", "laptop", 2) == 1
    assert edit_distance("sneakres", "sneakers", 2) == 1
    assert edit_distance("abc", "xyz", 1) > 1


# ── Query parsing ───────────────────────────────────────────────────────


@pytest.mark.parametrize(
    ("query", "max_price", "min_price"),
    [
        ("headphones under 50", 50, None),
        ("سماعات اقل من ٥٠ دينار", 50, None),
        ("laptop between 500 and 900", 900, 500),
        ("لابتوب من 500 الى 900", 900, 500),
        ("watch over 100 jd", None, 100),
    ],
)
def test_parse_query_extracts_price(query, max_price, min_price):
    q = parse_query(query)
    assert q.max_price == max_price
    assert q.min_price == min_price
    assert "50" not in q.text and "900" not in q.text


def test_parse_query_extracts_colour_rating_sale_and_shipping():
    q = parse_query("black sneakers 4 stars on sale free shipping")
    assert q.color == "Black"
    assert q.min_rating == 4
    assert q.on_sale and q.free_shipping
    assert q.text.strip() == "sneakers"
    assert {c.key for c in q.chips} == {"color", "min_rating", "on_sale", "free_shipping"}


def test_parse_query_arabic_colour():
    q = parse_query("حذاء ابيض")
    assert q.color == "White"
    assert "ابيض" not in q.text


# ── Search ──────────────────────────────────────────────────────────────

DOCS = [
    Doc(1, "Pulse wireless headphones سماعات لاسلكية", "Pulse", "Audio", "bluetooth noise cancelling", popularity=0.9),
    Doc(2, "Lumo portable speaker سماعة محمولة", "Lumo", "Audio", "bluetooth outdoor", popularity=0.4),
    Doc(3, "Zenith Book 14 laptop لابتوب", "Zenith", "Laptops", "ultrabook work", popularity=0.6),
    Doc(4, "Stride Runner running shoes حذاء جري", "Stride", "Shoes", "running sneakers", popularity=0.8),
    Doc(5, "Mocha espresso coffee beans بن", "Mocha", "Coffee", "coffee espresso", popularity=0.5),
]


@pytest.fixture(scope="module")
def index():
    return SearchIndex(DOCS)


def top(index, q):
    scores = index.search(q).scores
    return max(scores, key=scores.get) if scores else None


def test_search_ranks_the_obvious_match_first(index):
    assert top(index, "laptop") == 3
    assert top(index, "running shoes") == 4


def test_search_works_across_languages(index):
    assert top(index, "لابتوب") == 3
    assert top(index, "headphones") == 1


def test_search_corrects_typos(index):
    result = index.search("labtop")
    assert 3 in result.scores
    assert result.corrected and "laptop" in result.corrected


def test_search_expands_the_last_word_as_a_prefix(index):
    assert top(index, "espre") == 5


def test_search_brand_match(index):
    assert top(index, "zenith") == 3


def test_suggest_returns_ids(index):
    assert index.suggest("sne")[0] == 4


# ── Recommendations ─────────────────────────────────────────────────────


def _rec():
    items = [
        recommend.Item(1, "phone smartphone android camera", 10, 1, 300),
        recommend.Item(2, "phone smartphone flagship camera", 10, 1, 600),
        recommend.Item(3, "wireless earbuds bluetooth", 11, 1, 50),
        recommend.Item(4, "phone case cover", 12, 1, 10),
        recommend.Item(5, "coffee beans espresso", 20, 2, 8),
    ]
    t = datetime(2026, 6, 1)
    purchases = []
    for order in range(1, 9):  # phones are bought with earbuds
        purchases += [recommend.Purchase(order, order, 1, t), recommend.Purchase(order, order, 3, t)]
    purchases += [recommend.Purchase(20, 50, 5, t)]
    return recommend.Recommender.build(items, purchases)


def test_similar_uses_content():
    assert _rec().similar(1, 2)[0] == 2


def test_bought_together_uses_co_purchases():
    assert _rec().bought_together(1, 2)[0] == 3


def test_for_user_excludes_already_bought():
    picks = _rec().for_user({1: 1.0}, exclude={1}, limit=3)
    assert 1 not in picks and picks


# ── Reviews ─────────────────────────────────────────────────────────────


def test_review_sentiment_and_aspects_english():
    a = reviews.analyze("Great sound and deep bass, but the battery dies fast", 4)
    assert a.aspects.get("sound") == 1
    assert a.aspects.get("battery") == -1


def test_review_sentiment_arabic_with_negation():
    good = reviews.analyze("الجودة ممتازة والتوصيل سريع", 5)
    bad = reviews.analyze("المنتج مش حلو والخامة رديئة", 1)
    assert good.sentiment > 0.3 > bad.sentiment
    assert good.aspects.get("delivery") == 1
    assert bad.aspects.get("quality") == -1


def test_review_summary_lists_pros_and_cons():
    data = [(5, {"quality": 1, "delivery": 1}, 0.8)] * 6 + [(2, {"fit": -1}, -0.5)] * 3
    s = reviews.summarize(data)
    assert s["count"] == 9
    assert s["pros"][0]["aspect"] in ("quality", "delivery")
    assert s["cons"][0]["aspect"] == "fit"
    assert s["summary_en"] and s["summary_ar"]
    assert sum(s["histogram"].values()) == 9


# ── Risk ────────────────────────────────────────────────────────────────


def _signals(**kw):
    base = dict(
        total=60,
        payment_method="card",
        max_quantity=1,
        electronics_share=0,
        account_age_days=200,
        previous_orders=8,
        previous_average=55,
        previous_refunds=0,
        orders_last_hour=0,
        city_matches_profile=True,
    )
    return OrderSignals(**{**base, **kw})


def test_loyal_customer_is_low_risk():
    r = score_order(_signals())
    assert r.level == "low" and r.score < 10


def test_fresh_account_big_cod_electronics_is_held():
    r = score_order(
        _signals(
            total=1800,
            payment_method="cod",
            max_quantity=5,
            electronics_share=1,
            account_age_days=0.1,
            previous_orders=0,
            previous_average=0,
            city_matches_profile=False,
        )
    )
    assert r.level == "high" and r.score >= 70
    assert r.reasons[0]["en"] and r.reasons[0]["ar"]


def test_velocity_raises_risk():
    assert score_order(_signals(orders_last_hour=4)).score > score_order(_signals()).score


# ── Forecast ────────────────────────────────────────────────────────────


def test_forecast_rising_demand():
    weeks = [2, 3, 3, 4, 5, 5, 6, 7, 8, 8, 9, 10, 11, 12, 12, 14]
    f = forecast_demand(weeks, stock=20, today=date(2026, 12, 1))
    assert f.trend == "up"
    assert f.forecast[0] >= 12
    assert f.days_of_cover is not None and f.days_of_cover < 14
    assert f.reorder_qty > 0
    assert f.stockout_date == date(2026, 12, 1) + timedelta(days=int(f.days_of_cover))


def test_forecast_never_negative_and_no_reorder_when_overstocked():
    f = forecast_demand([9, 8, 6, 5, 4, 3, 2, 1], stock=500, today=date(2026, 12, 1))
    assert all(v >= 0 for v in f.forecast)
    assert f.reorder_qty == 0
    assert f.trend == "down"


def test_forecast_handles_no_history():
    f = forecast_demand([0, 0], stock=5, today=date(2026, 12, 1))
    assert f.days_of_cover is None and f.reorder_qty == 0


# ── Listing copy and pricing ────────────────────────────────────────────


def test_describe_is_bilingual_and_uses_attributes():
    d = describe("Pulse Buds", "سماعات بلس", "Pulse", "electronics", {"Battery": "8 h"})
    assert "Battery: 8 h" in d["description_en"]
    assert "Battery: 8 h" in d["description_ar"]
    assert d["source"] == "local"


def test_price_position():
    peers = [40, 45, 50, 55, 60, 65]
    assert price_position(90, peers)["position"] == "above"
    assert price_position(30, peers)["position"] == "below"
    ok = price_position(52, peers)
    assert ok["position"] == "competitive" and ok["suggested_low"] < 52 < ok["suggested_high"]
    assert price_position(50, [40])["position"] == "unknown"
