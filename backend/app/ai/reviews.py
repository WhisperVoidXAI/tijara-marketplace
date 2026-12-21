"""Review analysis in Arabic and English: sentiment, aspects and a pros-and-cons summary.

Each review is split into clauses. A clause's sentiment comes from a weighted lexicon with
negation ("not good", "مش حلو") and intensifiers ("very", "جدًا"). Clauses that mention an
aspect (quality, delivery, value, fit, battery…) give that aspect a score, so "great sound but the
battery dies fast" counts as +sound and −battery. Across a product's reviews the aspects become
the pros and cons customers mention most, with how many people said so.
"""

from __future__ import annotations

import re
from collections import defaultdict
from dataclasses import dataclass

from .text import normalize, raw_tokens

_POSITIVE = {
    "good": 1, "great": 1.5, "excellent": 2, "amazing": 2, "awesome": 1.8, "perfect": 2, "love": 1.8, "loved": 1.8,
    "nice": 1, "beautiful": 1.4, "fast": 1, "quick": 1, "comfortable": 1.3, "soft": 0.8, "sturdy": 1.2,
    "solid": 1, "recommend": 1.5, "worth": 1.2, "happy": 1.2, "best": 1.8, "fresh": 1, "delicious": 1.8,
    "clear": 0.8, "crisp": 1, "elegant": 1.3, "premium": 1.3, "fits": 0.8, "accurate": 1, "durable": 1.3,
    "lasts": 1, "satisfied": 1.2, "smooth": 1, "lovely": 1.4, "fantastic": 2, "well": 0.6, "cheap": 0.3,
    "حلو": 1.2, "حلوه": 1.2, "ممتاز": 2, "ممتازه": 2, "رائع": 1.8, "رائعه": 1.8, "جميل": 1.3, "جميله": 1.3,
    "جيد": 1, "جيده": 1, "سريع": 1, "سريعه": 1, "مريح": 1.3, "مريحه": 1.3, "انصح": 1.6, "يستاهل": 1.4,
    "تستاهل": 1.4, "مبسوط": 1.3, "مبسوطه": 1.3, "افضل": 1.6, "طازج": 1.2, "طازه": 1.2, "لذيذ": 1.8,
    "لذيذه": 1.8, "واضح": 0.8, "انيق": 1.3, "انيقه": 1.3, "فخم": 1.4, "فخمه": 1.4, "متين": 1.3, "متينه": 1.3,
    "يدوم": 1, "تدوم": 1, "راضي": 1.2, "راضيه": 1.2, "خرافي": 2, "خيالي": 2, "مضبوط": 1, "مرتب": 1, "نظيف": 0.8,
    "قويه": 1, "قوي": 1, "بطل": 1.5, "روعه": 2, "earlier": 1, "early": 1, "بسرعه": 1, "bright": 1, "sharp": 1,
    "responsive": 1.3, "right": 0.6,
}  # fmt: skip
_NEGATIVE = {
    "bad": -1.3, "poor": -1.5, "terrible": -2, "awful": -2, "broken": -1.8, "broke": -1.6, "slow": -1,
    "late": -1.2, "delayed": -1.2, "cheap": -0.6, "flimsy": -1.4, "uncomfortable": -1.4, "small": -0.6,
    "tight": -0.8, "loose": -0.6, "disappointed": -1.6, "disappointing": -1.6, "waste": -1.8, "return": -0.8,
    "returned": -1, "damaged": -1.8, "fake": -2, "noisy": -1, "weak": -1.1, "dies": -1.3, "died": -1.4,
    "faded": -1, "smells": -0.6, "stale": -1.5, "expensive": -0.9, "overpriced": -1.5, "worst": -2,
    "scratched": -1.3, "missing": -1.3, "wrong": -1.3, "hate": -1.8, "issue": -0.8, "problem": -1,
    "سيء": -1.5, "سيئ": -1.5, "سيئه": -1.5, "رديء": -1.6, "رديئه": -1.6, "خربان": -1.8, "خربانه": -1.8,
    "مكسور": -1.8, "مكسوره": -1.8, "بطيء": -1, "بطيئه": -1, "متاخر": -1.2, "تاخر": -1.2, "تأخر": -1.2,
    "ضعيف": -1.1, "ضعيفه": -1.1, "صغير": -0.6, "ضيق": -0.8, "ضيقه": -0.8, "خساره": -1.6,
    "غالي": -0.9, "غاليه": -0.9, "مزيف": -2, "تقليد": -1.5, "مزعج": -1, "باهت": -1, "خايس": -1.8,
    "سخيف": -1.2, "مشكله": -1, "ناقص": -1.3, "غلط": -1.3, "مخدوش": -1.3, "زفت": -2, "ندمت": -1.6,
    "بتخلص": -1, "يخلص": -1, "تخلص": -1, "different": -0.9, "laggy": -1.2, "lag": -1, "fades": -1.1, "باهته": -1, "مختلف": -0.9, "مختلفه": -0.9, "ignored": -1.2,
}  # fmt: skip
_NEGATORS = {"not", "no", "never", "dont", "don", "doesnt", "isnt", "wasnt", "didnt", "لا", "ليس", "مش", "مو", "غير", "ما", "مب", "ليست"}  # fmt: skip
_INTENSIFIERS = {"very": 1.5, "really": 1.4, "super": 1.5, "so": 1.3, "extremely": 1.8, "جدا": 1.5, "كثير": 1.4, "كتير": 1.4, "مره": 1.4, "بشكل": 1.2}  # fmt: skip

ASPECTS: dict[str, dict] = {
    "quality": {"en": "Quality", "ar": "الجودة", "words": ("quality", "material", "build", "made", "stitching", "fabric", "جوده", "خامه", "صناعه", "تصنيع", "قماش")},
    "value": {"en": "Value for money", "ar": "القيمة مقابل السعر", "words": ("price", "value", "worth", "money", "deal", "expensive", "overpriced", "cheap", "سعر", "السعر", "يستاهل", "تستاهل", "غالي", "غاليه", "رخيص", "سعره")},
    "delivery": {"en": "Delivery", "ar": "التوصيل", "words": ("delivery", "shipping", "arrived", "courier", "late", "fast", "توصيل", "التوصيل", "شحن", "وصل", "وصلت", "متاخر", "تاخر", "تأخر")},
    "packaging": {"en": "Packaging", "ar": "التغليف", "words": ("packaging", "package", "box", "packed", "wrapped", "تغليف", "التغليف", "علبه", "كرتونه", "مغلف")},
    "fit": {"en": "Size & fit", "ar": "المقاس", "words": ("size", "fit", "fits", "tight", "loose", "small", "large", "مقاس", "المقاس", "قياس", "ضيق", "ضيقه", "واسع")},
    "comfort": {"en": "Comfort", "ar": "الراحة", "words": ("comfortable", "comfort", "uncomfortable", "soft", "cushion", "مريح", "مريحه", "راحه", "ناعم")},
    "battery": {"en": "Battery", "ar": "البطارية", "words": ("battery", "charge", "charging", "dies", "بطاريه", "البطاريه", "شحنه", "الشحن", "بتخلص", "يخلص")},
    "sound": {"en": "Sound", "ar": "الصوت", "words": ("sound", "bass", "audio", "noise", "noisy", "volume", "صوت", "الصوت", "باس", "ضجيج")},
    "screen": {"en": "Screen", "ar": "الشاشة", "words": ("screen", "display", "brightness", "شاشه", "الشاشه")},
    "performance": {"en": "Performance", "ar": "الأداء", "words": ("performance", "speed", "lag", "laggy", "اداء", "الاداء", "يعلق")},
    "taste": {"en": "Taste", "ar": "الطعم", "words": ("taste", "flavor", "flavour", "delicious", "fresh", "stale", "طعم", "الطعم", "نكهه", "لذيذ", "لذيذه", "طازج", "طازه")},
    "scent": {"en": "Scent", "ar": "الرائحة", "words": ("scent", "smell", "smells", "fragrance", "lasting", "ريحه", "الريحه", "رائحه", "ثبات", "فواحه")},
    "design": {"en": "Design", "ar": "التصميم", "words": ("design", "look", "looks", "color", "colour", "style", "beautiful", "elegant", "تصميم", "شكل", "الشكل", "لون", "اللون", "انيق", "انيقه")},
    "seller": {"en": "Seller service", "ar": "خدمة البائع", "words": ("seller", "service", "support", "store", "responsive", "البائع", "بائع", "خدمه", "المتجر", "تعامل")},
}  # fmt: skip
_POSITIVE = {normalize(k): v for k, v in _POSITIVE.items()}
_NEGATIVE = {normalize(k): v for k, v in _NEGATIVE.items()}
_NEGATORS = {normalize(k) for k in _NEGATORS}
_INTENSIFIERS = {normalize(k): v for k, v in _INTENSIFIERS.items()}
_ASPECT_WORDS = {normalize(w): key for key, spec in ASPECTS.items() for w in spec["words"]}
_CLAUSE = re.compile(r"[.!?؟،,;؛\n]+|\b(?:but|however|although)\b|(?:\sلكن\s|\sبس\s|\sولكن\s)")


@dataclass
class Analysis:
    sentiment: float  # -1 … 1
    aspects: dict[str, int]  # aspect → +1 / -1


_PREFIXES = ("وال", "بال", "ال", "و")


def _surface(word: str) -> str:
    """Drop the Arabic conjunction/article prefixes ("والتوصيل" → "توصيل") when that reveals a known word."""
    if word in _POSITIVE or word in _NEGATIVE or word in _ASPECT_WORDS:
        return word
    for prefix in _PREFIXES:
        if word.startswith(prefix) and len(word) - len(prefix) >= 2:
            rest = word[len(prefix) :]
            if rest in _POSITIVE or rest in _NEGATIVE or rest in _ASPECT_WORDS:
                return rest
    return word


def _clause_score(words: list[str]) -> float:
    score = 0.0
    last = 0  # a negator or intensifier only reaches the first sentiment word after it
    for k, w in enumerate(words):
        value = _POSITIVE.get(w, 0) + _NEGATIVE.get(w, 0)
        if not value:
            continue
        window = words[max(last, k - 3) : k]
        last = k + 1
        if any(n in _NEGATORS for n in window):
            value = -0.8 * value
        for n in window:
            value *= _INTENSIFIERS.get(n, 1)
        score += value
    return score


def analyze(text: str, rating: int | None = None) -> Analysis:
    total = 0.0
    aspects: dict[str, float] = defaultdict(float)
    for clause in _CLAUSE.split(normalize(text)):
        words = [_surface(w) for w in raw_tokens(clause)]
        if not words:
            continue
        score = _clause_score(words)
        total += score
        for w in words:
            key = _ASPECT_WORDS.get(w)
            if key:
                aspects[key] += score
    sentiment = max(-1.0, min(1.0, total / 3))
    if rating is not None:  # the star rating anchors short or ambiguous texts
        sentiment = 0.6 * sentiment + 0.4 * (rating - 3) / 2
    return Analysis(round(sentiment, 3), {k: (1 if v > 0 else -1) for k, v in aspects.items() if abs(v) >= 0.5})


def summarize(reviews: list[tuple[int, dict[str, int], float]]) -> dict:
    """``reviews`` holds (rating, aspects, sentiment) tuples for one product."""
    n = len(reviews)
    histogram = {str(s): 0 for s in range(5, 0, -1)}
    tally: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    positive = negative = 0
    for rating, aspects, sentiment in reviews:
        histogram[str(rating)] += 1
        positive += sentiment > 0.15
        negative += sentiment < -0.15
        for key, sign in aspects.items():
            tally[key][0 if sign > 0 else 1] += 1
    pros, cons = [], []
    for key, (up, down) in tally.items():
        mentions = up + down
        if mentions < max(2, n * 0.04):
            continue
        entry = {
            "aspect": key,
            "label_en": ASPECTS[key]["en"],
            "label_ar": ASPECTS[key]["ar"],
            "mentions": mentions,
            "positive_share": round(up / mentions, 2),
        }
        (pros if up >= down else cons).append(entry)
    pros.sort(key=lambda e: (-e["mentions"] * e["positive_share"], e["aspect"]))
    cons.sort(key=lambda e: (-e["mentions"] * (1 - e["positive_share"]), e["aspect"]))
    average = round(sum(r for r, _, _ in reviews) / n, 2) if n else 0
    return {
        "count": n,
        "average": average,
        "histogram": histogram,
        "positive_share": round(positive / n, 2) if n else 0,
        "negative_share": round(negative / n, 2) if n else 0,
        "pros": pros[:4],
        "cons": cons[:3],
        "summary_en": _sentence(pros, cons, n, "en"),
        "summary_ar": _sentence(pros, cons, n, "ar"),
    }


def _sentence(pros: list[dict], cons: list[dict], n: int, lang: str) -> str:
    if n == 0:
        return "No reviews yet." if lang == "en" else "لا توجد مراجعات بعد."
    label = "label_en" if lang == "en" else "label_ar"
    liked = [p[label].lower() if lang == "en" else p[label] for p in pros[:3]]
    disliked = [c[label].lower() if lang == "en" else c[label] for c in cons[:2]]
    if lang == "en":
        parts = []
        if liked:
            parts.append(f"Customers praise the {_join(liked, 'and')}")
        if disliked:
            parts.append(f"some mention issues with the {_join(disliked, 'and')}")
        if not parts:
            return f"Based on {n} reviews, opinions are mixed."
        text = ", while ".join(parts) if len(parts) == 2 else parts[0]
        return f"{text}. Based on {n} reviews."
    parts = []
    if liked:
        parts.append(f"يُشيد العملاء بـ{_join(liked, 'و')}")
    if disliked:
        parts.append(f"ويذكر بعضهم ملاحظات على {_join(disliked, 'و')}")
    if not parts:
        return f"آراء متباينة بناءً على {n} مراجعة."
    return "، ".join(parts) + f". بناءً على {n} مراجعة."


def _join(words: list[str], conj: str) -> str:
    if len(words) == 1:
        return words[0]
    if conj == "و":
        return "، ".join(words[:-1]) + " و" + words[-1]
    return ", ".join(words[:-1]) + f" {conj} " + words[-1]
