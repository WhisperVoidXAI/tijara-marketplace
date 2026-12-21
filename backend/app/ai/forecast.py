"""Demand forecasting and restock advice for vendors.

Weekly unit sales are smoothed with Holt's linear method (level + trend), fitted by a small grid
search on one-step-ahead error. The forecast gives a daily sales rate, the days of stock left, the
expected sell-out date and a reorder quantity that covers the lead time plus a target cover, with
safety stock sized from the forecast error (z = 1.65, about a 95% service level).
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from datetime import date, timedelta

import numpy as np

LEAD_TIME_DAYS = 7
TARGET_COVER_DAYS = 30
Z = 1.65


@dataclass
class Forecast:
    history: list[float]  # weekly units, oldest first
    forecast: list[float]  # next weeks
    daily_rate: float
    days_of_cover: float | None
    stockout_date: date | None
    reorder_qty: int
    trend: str  # up | down | flat
    mape: float | None


def _holt(y: np.ndarray, alpha: float, beta: float) -> tuple[float, float, float, list[float]]:
    level, trend = y[0], (y[min(3, len(y) - 1)] - y[0]) / max(min(3, len(y) - 1), 1)
    sse = 0.0
    errors: list[float] = []
    for t in range(1, len(y)):
        predicted = max(level + trend, 0.0)
        sse += (y[t] - predicted) ** 2
        if y[t] > 0:
            errors.append(abs(y[t] - predicted) / y[t])
        new_level = alpha * y[t] + (1 - alpha) * (level + trend)
        trend = beta * (new_level - level) + (1 - beta) * trend
        level = new_level
    return level, trend, sse, errors


def forecast_demand(weekly_units: list[float], stock: int, today: date, horizon: int = 4) -> Forecast:
    y = np.asarray(weekly_units, dtype=float)
    if len(y) < 3 or y.sum() == 0:
        rate = float(y.sum()) / max(len(y) * 7, 1)
        cover = stock / rate if rate > 0 else None
        return Forecast(
            list(map(float, y)),
            [round(rate * 7, 1)] * horizon,
            round(rate, 3),
            round(cover, 1) if cover is not None else None,
            today + timedelta(days=int(cover)) if cover is not None else None,
            0,
            "flat",
            None,
        )
    best = None
    for alpha in (0.2, 0.35, 0.5, 0.7):
        for beta in (0.05, 0.15, 0.3):
            level, trend, sse, errors = _holt(y, alpha, beta)
            if best is None or sse < best[2]:
                best = (level, trend, sse, errors)
    level, trend, sse, errors = best
    trend = max(trend, -level / horizon)  # never forecast below zero
    weeks = [max(0.0, level + trend * (h + 1)) for h in range(horizon)]
    rate = max(weeks[0], 0.0) / 7
    sigma_week = math.sqrt(sse / max(len(y) - 1, 1))
    safety = Z * sigma_week * math.sqrt(LEAD_TIME_DAYS / 7)
    need = rate * (LEAD_TIME_DAYS + TARGET_COVER_DAYS) + safety
    reorder = max(0, math.ceil(need - stock))
    cover = stock / rate if rate > 1e-6 else None
    recent = y[-4:].mean()
    earlier = y[-8:-4].mean() if len(y) >= 8 else y[:-4].mean() if len(y) > 4 else recent
    change = (recent - earlier) / earlier if earlier > 0 else 0
    return Forecast(
        history=[float(v) for v in y],
        forecast=[round(w, 1) for w in weeks],
        daily_rate=round(rate, 3),
        days_of_cover=round(cover, 1) if cover is not None else None,
        stockout_date=today + timedelta(days=int(cover)) if cover is not None else None,
        reorder_qty=reorder,
        trend="up" if change > 0.15 else "down" if change < -0.15 else "flat",
        mape=round(float(np.mean(errors)) * 100, 1) if errors else None,
    )
