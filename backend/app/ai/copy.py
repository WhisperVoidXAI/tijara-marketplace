"""Listing helpers for vendors: bilingual product copy and a competitive price check.

``describe`` writes an English and an Arabic description from the title, brand, category and
attributes; with an LLM configured it polishes that draft. ``price_position`` compares a price
with the most similar active products and suggests the band between their 25th and 75th
percentiles.
"""

from __future__ import annotations

import logging

import numpy as np

from .provider import LLMError, get_llm

log = logging.getLogger(__name__)

_OPENERS_EN = {
    "electronics": "Engineered for everyday performance",
    "fashion": "Designed to be worn and loved",
    "home": "Made to make your home feel complete",
    "beauty": "A daily ritual your skin will thank you for",
    "sports": "Built to keep up with every session",
    "kids": "Hours of happy, safe play",
    "grocery": "Sourced and prepared with care",
    "books": "For ideas worth writing down",
}
_OPENERS_AR = {
    "electronics": "مصمَّم لأداء يومي يُعتمد عليه",
    "fashion": "تصميم يُلبس ويُحب",
    "home": "لمسة تكمّل جمال بيتك",
    "beauty": "روتين يومي تشكرك عليه بشرتك",
    "sports": "صُنع ليواكب كل تمرين",
    "kids": "ساعات من اللعب الآمن والممتع",
    "grocery": "مختار ومحضّر بعناية",
    "books": "لأفكار تستحق أن تُكتب",
}


def _template(title_en: str, title_ar: str, brand: str, group: str, attributes: dict) -> dict:
    specs_en = "; ".join(f"{k}: {v}" for k, v in attributes.items())
    en = f"{_OPENERS_EN.get(group, 'Quality you can count on')}. The {title_en}"
    en += f" by {brand}" if brand else ""
    en += " combines thoughtful design with reliable materials."
    if specs_en:
        en += f" Key details: {specs_en}."
    en += " Ships from a verified Tijara seller, with easy returns within 14 days."
    ar = f"{_OPENERS_AR.get(group, 'جودة يمكنك الاعتماد عليها')}. يجمع {title_ar}"
    ar += f" من {brand}" if brand else ""
    ar += " بين التصميم المدروس والخامات الموثوقة."
    if attributes:
        ar += " أبرز التفاصيل: " + "؛ ".join(f"{k}: {v}" for k, v in attributes.items()) + "."
    ar += " يُشحن من بائع موثَّق على تجارة، مع إمكانية الإرجاع خلال 14 يومًا."
    return {"description_en": en, "description_ar": ar}


def describe(title_en: str, title_ar: str, brand: str, group: str, attributes: dict) -> dict:
    draft = _template(title_en, title_ar, brand, group, attributes)
    llm = get_llm()
    if llm is None:
        return {**draft, "source": "local"}
    try:
        polished = llm.chat_json(
            [
                {
                    "role": "system",
                    "content": "You write concise, honest e-commerce product descriptions in English and Modern "
                    "Standard Arabic. Never invent specifications. Reply as JSON with keys description_en and "
                    "description_ar, each 2–4 sentences.",
                },
                {"role": "user", "content": f"Draft to improve: {draft}"},
            ]
        )
        return {
            "description_en": str(polished.get("description_en") or draft["description_en"]),
            "description_ar": str(polished.get("description_ar") or draft["description_ar"]),
            "source": "llm",
        }
    except LLMError as exc:
        log.warning("Falling back to the local description: %s", exc)
        return {**draft, "source": "local"}


def price_position(price: float, peer_prices: list[float]) -> dict:
    if len(peer_prices) < 3:
        return {"position": "unknown", "peers": len(peer_prices)}
    peers = np.asarray(peer_prices, dtype=float)
    p25, median, p75 = (float(v) for v in np.percentile(peers, [25, 50, 75]))
    percentile = float((peers < price).mean() * 100)
    if price > p75 * 1.05:
        position = "above"
    elif price < p25 * 0.95:
        position = "below"
    else:
        position = "competitive"
    return {
        "position": position,
        "percentile": round(percentile),
        "median": round(median, 2),
        "suggested_low": round(p25, 2),
        "suggested_high": round(p75, 2),
        "vs_median_pct": round((price / median - 1) * 100, 1) if median else 0,
        "peers": len(peer_prices),
    }
