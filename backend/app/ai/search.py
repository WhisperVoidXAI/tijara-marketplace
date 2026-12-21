"""Product search: query understanding plus a field-weighted BM25 index with typo tolerance.

``parse_query`` pulls structured intent out of free text in Arabic or English: price bounds
("under 50", "بأقل من 30"), a minimum rating ("4 stars"), a colour, "on sale" and "free shipping".
What remains is matched against the index, which weighs titles above brands, categories, tags,
attributes and descriptions. Unknown words are corrected to the closest indexed word
("hedphones" → "headphone"), and the last word also matches as a prefix for search-as-you-type.
"""

from __future__ import annotations

import math
import re
import threading
from collections import Counter, defaultdict
from dataclasses import asdict, dataclass, field

from .text import COLOR_WORDS, edit_distance, normalize, raw_tokens, stem, tokens

FIELD_WEIGHTS = {"title": 3.0, "brand": 2.0, "category": 2.0, "tags": 1.5, "attributes": 1.0, "description": 0.4}
K1, B = 1.2, 0.6


@dataclass
class Doc:
    id: int
    title: str
    brand: str = ""
    category: str = ""
    tags: str = ""
    attributes: str = ""
    description: str = ""
    popularity: float = 0.0  # 0…1, from sales and rating


@dataclass
class Chip:
    key: str
    value: str | float
    label_en: str
    label_ar: str


@dataclass
class ParsedQuery:
    text: str
    min_price: float | None = None
    max_price: float | None = None
    min_rating: float | None = None
    color: str | None = None
    on_sale: bool = False
    free_shipping: bool = False
    chips: list[Chip] = field(default_factory=list)

    def as_dict(self) -> dict:
        data = asdict(self)
        data["chips"] = [asdict(c) for c in self.chips]
        return data


_NUM = r"(\d+(?:[.,]\d+)?)\s*(k|الف|ألف)?"
_PRICE_PATTERNS = [
    (re.compile(rf"\b(?:between|from)\s+{_NUM}\s*(?:and|to|-)\s*{_NUM}"), "range"),
    (re.compile(rf"(?:بين|من)\s+{_NUM}\s*(?:و|الى|إلى|الي|-)\s*{_NUM}"), "range"),
    (re.compile(rf"\b(?:under|below|less than|max|up to|cheaper than)\s+{_NUM}"), "max"),
    (re.compile(rf"(?:تحت|اقل من|أقل من|بأقل من|باقل من|حتى|لا يتجاوز)\s+{_NUM}"), "max"),
    (re.compile(rf"<\s*{_NUM}"), "max"),
    (re.compile(rf"\b(?:over|above|more than|at least|min)\s+{_NUM}"), "min"),
    (re.compile(rf"(?:فوق|اكثر من|أكثر من|اعلى من|أعلى من)\s+{_NUM}"), "min"),
    (re.compile(rf">\s*{_NUM}"), "min"),
]
_RATING = [
    re.compile(r"(\d(?:\.\d)?)\s*\+?\s*(?:stars?|star rating)"),
    re.compile(r"(\d(?:\.\d)?)\s*\+?\s*(?:نجوم|نجمات|نجمه|نجمة)"),
]
_SALE = re.compile(r"\b(?:on sale|sale|discount(?:ed)?|deals?|offers?)\b|(?:عروض|عرض|خصم|تخفيض|تخفيضات)")
_FREE_SHIP = re.compile(r"\bfree (?:shipping|delivery)\b|(?:شحن مجاني|توصيل مجاني)")
_CURRENCY = re.compile(r"\b(?:jod|jd|dinars?)\b|(?:دينار|دنانير|د\.ا)")


def _amount(number: str, unit: str | None) -> float:
    value = float(number.replace(",", "."))
    return value * 1000 if unit else value


def parse_query(raw: str) -> ParsedQuery:
    text = normalize(raw)
    q = ParsedQuery(text="")
    for pattern, kind in _PRICE_PATTERNS:
        m = pattern.search(text)
        if not m:
            continue
        if kind == "range":
            lo, hi = sorted((_amount(m.group(1), m.group(2)), _amount(m.group(3), m.group(4))))
            q.min_price, q.max_price = lo, hi
            q.chips.append(Chip("price", f"{lo:g}-{hi:g}", f"{lo:g}–{hi:g} JOD", f"{lo:g}–{hi:g} د.أ"))
        elif kind == "max":
            q.max_price = _amount(m.group(1), m.group(2))
            q.chips.append(Chip("max_price", q.max_price, f"Under {q.max_price:g} JOD", f"أقل من {q.max_price:g} د.أ"))
        else:
            q.min_price = _amount(m.group(1), m.group(2))
            q.chips.append(Chip("min_price", q.min_price, f"Over {q.min_price:g} JOD", f"أكثر من {q.min_price:g} د.أ"))
        text = text[: m.start()] + " " + text[m.end() :]
        break
    for pattern in _RATING:
        m = pattern.search(text)
        if m:
            q.min_rating = min(5.0, float(m.group(1)))
            q.chips.append(Chip("min_rating", q.min_rating, f"{q.min_rating:g}★ & up", f"{q.min_rating:g}★ فأكثر"))
            text = text[: m.start()] + " " + text[m.end() :]
            break
    if _FREE_SHIP.search(text):
        q.free_shipping = True
        q.chips.append(Chip("free_shipping", 1, "Free shipping", "شحن مجاني"))
        text = _FREE_SHIP.sub(" ", text)
    if _SALE.search(text):
        q.on_sale = True
        q.chips.append(Chip("on_sale", 1, "On sale", "عليه خصم"))
        text = _SALE.sub(" ", text)
    text = _CURRENCY.sub(" ", text)
    words = []
    for word in raw_tokens(text):
        color = COLOR_WORDS.get(word)
        if color and q.color is None:
            q.color = color
            q.chips.append(Chip("color", color, color, _COLOR_AR[color]))
            continue
        words.append(word)
    q.text = " ".join(words).strip()
    return q


_COLOR_AR = {
    "Black": "أسود",
    "White": "أبيض",
    "Red": "أحمر",
    "Blue": "أزرق",
    "Green": "أخضر",
    "Grey": "رمادي",
    "Brown": "بني",
    "Pink": "زهري",
    "Beige": "بيج",
    "Gold": "ذهبي",
}


@dataclass
class SearchResult:
    scores: dict[int, float]
    corrected: str | None = None  # "did you mean", when a word was corrected


class SearchIndex:
    def __init__(self, docs: list[Doc]):
        self.docs = {d.id: d for d in docs}
        self.postings: dict[str, dict[int, float]] = defaultdict(dict)
        self.lengths: dict[int, float] = {}
        self.vocab: Counter[str] = Counter()
        self.surface: dict[str, str] = {}  # stem → a readable word for "did you mean"
        for d in docs:
            weighted: Counter[str] = Counter()
            for name, weight in FIELD_WEIGHTS.items():
                for tok in tokens(getattr(d, name)):
                    weighted[tok] += weight
            for word in raw_tokens(f"{d.title} {d.brand} {d.category} {d.tags}"):
                self.surface.setdefault(stem(word), word)
            self.lengths[d.id] = sum(weighted.values())
            for tok, tf in weighted.items():
                self.postings[tok][d.id] = tf
                self.vocab[tok] += 1
        self.n = max(len(docs), 1)
        self.avg_len = sum(self.lengths.values()) / self.n if docs else 1.0
        self.by_length: dict[int, list[str]] = defaultdict(list)
        for tok in self.vocab:
            if not tok.startswith("~"):  # concept tokens are never typo or prefix candidates
                self.by_length[len(tok)].append(tok)

    def _idf(self, tok: str) -> float:
        df = self.vocab.get(tok, 0)
        return math.log(1 + (self.n - df + 0.5) / (df + 0.5))

    def _correct(self, tok: str) -> str | None:
        if tok in self.vocab or len(tok) < 4 or tok.isdigit():
            return None
        limit = 1 if len(tok) <= 5 else 2
        best: tuple[int, int, str] | None = None
        for length in range(len(tok) - limit, len(tok) + limit + 1):
            for cand in self.by_length.get(length, ()):
                dist = edit_distance(tok, cand, limit)
                if dist <= limit:
                    key = (dist, -self.vocab[cand], cand)
                    if best is None or key < best:
                        best = key
        return best[2] if best else None

    def _expand_prefix(self, tok: str) -> list[str]:
        if len(tok) < 2 or tok in self.vocab:
            return []
        return sorted(
            (t for t in self.vocab if t.startswith(tok) and not t.startswith("~")), key=lambda t: -self.vocab[t]
        )[:6]

    def search(self, query: str, *, prefix: bool = True) -> SearchResult:
        query_tokens = tokens(query)
        if not query_tokens:
            return SearchResult({})
        corrected_words: list[str] = []
        changed = False
        expanded: list[tuple[str, float]] = []
        last_raw = stem(raw_tokens(query)[-1]) if raw_tokens(query) else ""
        for tok in query_tokens:
            if tok.startswith("~"):  # a synonym concept: it widens the match but is never shown
                if tok in self.vocab:
                    expanded.append((tok, 0.7))
                continue
            if tok in self.vocab:
                expanded.append((tok, 1.0))
                corrected_words.append(self.surface.get(tok, tok))
                continue
            if prefix and tok == last_raw and (matches := self._expand_prefix(tok)):
                expanded.extend((m, 0.8) for m in matches)
                corrected_words.append(tok)
                continue
            fixed = self._correct(tok)
            if fixed:
                expanded.append((fixed, 0.9))
                corrected_words.append(self.surface.get(fixed, fixed))
                changed = True
            else:
                corrected_words.append(tok)
        scores: dict[int, float] = defaultdict(float)
        matched_terms: dict[int, int] = defaultdict(int)
        for tok, boost in expanded:
            idf = self._idf(tok)
            for doc_id, tf in self.postings.get(tok, {}).items():
                norm = tf * (K1 + 1) / (tf + K1 * (1 - B + B * self.lengths[doc_id] / self.avg_len))
                scores[doc_id] += boost * idf * norm
                matched_terms[doc_id] += 1
        distinct = len({t for t, _ in expanded}) or 1
        for doc_id in list(scores):
            coverage = matched_terms[doc_id] / distinct
            scores[doc_id] *= 0.55 + 0.45 * min(1.0, coverage)
            scores[doc_id] *= 1 + 0.25 * self.docs[doc_id].popularity
        return SearchResult(dict(scores), " ".join(corrected_words) if changed else None)

    def suggest(self, prefix_text: str, limit: int = 8) -> list[int]:
        result = self.search(prefix_text)
        return [i for i, _ in sorted(result.scores.items(), key=lambda kv: -kv[1])[:limit]]


class IndexRegistry:
    """Caches the index; rebuilt lazily after any catalogue change."""

    def __init__(self) -> None:
        self._index: SearchIndex | None = None
        self._lock = threading.Lock()

    def invalidate(self) -> None:
        with self._lock:
            self._index = None

    def get(self, loader) -> SearchIndex:
        with self._lock:
            if self._index is None:
                self._index = SearchIndex(loader())
            return self._index


registry = IndexRegistry()
