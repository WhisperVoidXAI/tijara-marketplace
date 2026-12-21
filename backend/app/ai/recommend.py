"""Recommendations: a hybrid of collaborative filtering and content similarity.

* **Frequently bought together:** item-to-item cosine similarity over baskets (products bought in
  the same order count fully, purchases by the same customer within 30 days count half).
* **Similar products:** cosine similarity of TF-IDF vectors built from title, brand, category and
  tags, with a bonus for the same sub-category and a similar price.
* **For you:** a customer's purchases and wishlist (recent ones weigh more) are combined through
  both similarity matrices; products they already own are skipped.

Everything is NumPy and recomputed lazily whenever orders or the catalogue change.
"""

from __future__ import annotations

import math
import threading
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import datetime

import numpy as np

from .text import tokens


@dataclass
class Item:
    id: int
    text: str
    category_id: int
    parent_id: int
    price: float
    available: bool = True
    popularity: float = 0.0


@dataclass
class Purchase:
    order_id: int
    customer_id: int
    product_id: int
    at: datetime


@dataclass
class Recommender:
    ids: list[int]
    index: dict[int, int]
    content: np.ndarray  # item × item cosine similarity of the TF-IDF vectors
    together: np.ndarray  # item × item co-purchase cosine similarity
    items: dict[int, Item]
    support: dict[tuple[int, int], int] = field(default_factory=dict)

    @classmethod
    def build(cls, items: list[Item], purchases: list[Purchase]) -> Recommender:
        ids = [i.id for i in items]
        index = {pid: n for n, pid in enumerate(ids)}
        n = len(ids)
        docs = [Counter(tokens(i.text)) for i in items]
        df: Counter[str] = Counter()
        for d in docs:
            df.update(d.keys())
        vocab = {t: k for k, t in enumerate(df)}
        x = np.zeros((n, max(len(vocab), 1)), dtype=np.float32)
        for row, d in enumerate(docs):
            for tok, tf in d.items():
                x[row, vocab[tok]] = (1 + math.log(tf)) * math.log((1 + n) / (1 + df[tok]))
        norms = np.linalg.norm(x, axis=1, keepdims=True)
        x /= np.where(norms == 0, 1, norms)
        content = x @ x.T
        np.fill_diagonal(content, 0)

        co = np.zeros((n, n), dtype=np.float32)
        counts = np.zeros(n, dtype=np.float32)
        baskets: dict[int, set[int]] = defaultdict(set)
        by_customer: dict[int, list[Purchase]] = defaultdict(list)
        for p in purchases:
            if p.product_id in index:
                baskets[p.order_id].add(index[p.product_id])
                by_customer[p.customer_id].append(p)
        support: Counter[tuple[int, int]] = Counter()
        for basket in baskets.values():
            for a in basket:
                counts[a] += 1
                for b in basket:
                    if a != b:
                        co[a, b] += 1
                        support[(ids[a], ids[b])] += 1
        for history in by_customer.values():
            history.sort(key=lambda p: p.at)
            for k, p in enumerate(history):
                for q in history[k + 1 :]:
                    if (q.at - p.at).days > 30:
                        break
                    if q.order_id != p.order_id and p.product_id != q.product_id:
                        a, b = index[p.product_id], index[q.product_id]
                        co[a, b] += 0.5
                        co[b, a] += 0.5
        denom = np.sqrt(np.outer(counts, counts))
        together = np.divide(co, denom, out=np.zeros_like(co), where=denom > 0)
        return cls(ids, index, content, together, {i.id: i for i in items}, dict(support))

    def _rank(self, scores: np.ndarray, exclude: set[int], limit: int) -> list[int]:
        order = np.argsort(-scores)
        out: list[int] = []
        for k in order:
            pid = self.ids[k]
            if scores[k] <= 0 or pid in exclude or not self.items[pid].available:
                continue
            out.append(pid)
            if len(out) == limit:
                break
        return out

    def similar(self, product_id: int, limit: int = 8) -> list[int]:
        if product_id not in self.index:
            return []
        k = self.index[product_id]
        me = self.items[product_id]
        scores = self.content[k].copy()
        for pid, item in self.items.items():
            j = self.index[pid]
            if item.category_id == me.category_id:
                scores[j] += 0.25
            elif item.parent_id == me.parent_id:
                scores[j] += 0.08
            if me.price > 0 and item.price > 0:
                scores[j] -= 0.08 * min(abs(math.log(item.price / me.price)), 2)
        return self._rank(scores, {product_id}, limit)

    def bought_together(self, product_id: int, limit: int = 4) -> list[int]:
        """Products people buy with this one, from other categories first (a case, not a second phone)."""
        if product_id not in self.index:
            return []
        k = self.index[product_id]
        me = self.items[product_id]
        scores = self.together[k].copy()
        for pid, item in self.items.items():
            if item.category_id == me.category_id:
                scores[self.index[pid]] *= 0.35
        return self._rank(scores, {product_id}, limit)

    def for_user(self, seeds: dict[int, float], exclude: set[int], limit: int = 12) -> list[int]:
        """``seeds`` maps product ids the user interacted with to a weight (recent and bought weigh more)."""
        scores = np.zeros(len(self.ids), dtype=np.float32)
        for pid, weight in seeds.items():
            if pid in self.index:
                k = self.index[pid]
                scores += weight * (0.65 * self.together[k] + 0.35 * self.content[k])
        popularity = np.array([self.items[pid].popularity for pid in self.ids], dtype=np.float32)
        scores += 0.02 * popularity
        if not seeds:
            scores = popularity
        return self._rank(scores, exclude | set(seeds), limit)


class RecommenderRegistry:
    def __init__(self) -> None:
        self._model: Recommender | None = None
        self._lock = threading.Lock()

    def invalidate(self) -> None:
        with self._lock:
            self._model = None

    def get(self, loader) -> Recommender:
        with self._lock:
            if self._model is None:
                items, purchases = loader()
                self._model = Recommender.build(items, purchases)
            return self._model


registry = RecommenderRegistry()
