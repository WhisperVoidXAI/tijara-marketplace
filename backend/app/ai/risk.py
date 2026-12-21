"""Order risk scoring for fraud and abuse.

A transparent points model: each signal adds points and a reason in both languages, and the total
maps onto 0–100 with diminishing returns (``100 · (1 − e^(−points/55))``). Orders at or above the
configured threshold are held for a manual review before vendors see them.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from datetime import datetime


@dataclass
class OrderSignals:
    total: float
    payment_method: str
    max_quantity: int
    electronics_share: float  # share of the order value in high-resale categories
    account_age_days: float
    previous_orders: int
    previous_average: float
    previous_refunds: int
    orders_last_hour: int
    city_matches_profile: bool
    created_at: datetime = field(default_factory=datetime.now)


@dataclass
class RiskResult:
    score: int
    level: str  # low | medium | high
    reasons: list[dict]


def score_order(s: OrderSignals) -> RiskResult:
    reasons: list[tuple[int, str, str]] = []

    def add(points: int, en: str, ar: str) -> None:
        reasons.append((points, en, ar))

    if s.account_age_days < 1:
        add(22, "Account created less than a day ago", "حساب أُنشئ قبل أقل من يوم")
    elif s.account_age_days < 7:
        add(10, "Account is less than a week old", "عمر الحساب أقل من أسبوع")
    if s.previous_orders == 0:
        add(6, "First order on the marketplace", "أول طلب على المنصة")
        if s.total > 400:
            add(18, f"Large first order ({s.total:.0f} JOD)", f"أول طلب بقيمة كبيرة ({s.total:.0f} د.أ)")
    elif s.previous_average > 0 and s.total > 3.5 * s.previous_average and s.total > 150:
        ratio = s.total / s.previous_average
        add(16, f"{ratio:.1f}× this customer's usual basket", f"أعلى بـ{ratio:.1f} ضعف من سلة العميل المعتادة")
    if s.payment_method == "cod" and s.total > 250:
        add(14, "High-value cash-on-delivery order", "طلب دفع عند الاستلام بقيمة مرتفعة")
    if s.max_quantity >= 5:
        add(14, f"{s.max_quantity} units of the same item", f"{s.max_quantity} قطع من المنتج نفسه")
    if s.electronics_share > 0.7 and s.total > 300:
        add(9, "Mostly high-resale electronics", "معظم الطلب إلكترونيات سهلة إعادة البيع")
    if s.orders_last_hour >= 3:
        add(24, f"{s.orders_last_hour} orders in the last hour", f"{s.orders_last_hour} طلبات خلال الساعة الأخيرة")
    if s.previous_refunds >= 2:
        add(12, f"{s.previous_refunds} refunds in the past", f"{s.previous_refunds} عمليات استرداد سابقة")
    if not s.city_matches_profile:
        add(6, "Delivery city differs from the profile", "مدينة التوصيل تختلف عن مدينة الحساب")
    if s.previous_orders >= 5 and s.previous_refunds == 0:
        add(-12, "Loyal customer with a clean history", "عميل دائم بسجل نظيف")

    points = max(0, sum(p for p, _, _ in reasons))
    score = round(100 * (1 - math.exp(-points / 55)))
    level = "high" if score >= 70 else "medium" if score >= 40 else "low"
    ordered = sorted(reasons, key=lambda r: -abs(r[0]))
    return RiskResult(score, level, [{"points": p, "en": en, "ar": ar} for p, en, ar in ordered])
