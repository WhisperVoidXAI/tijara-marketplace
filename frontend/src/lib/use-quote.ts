"use client";

import { useEffect, useState } from "react";
import { api } from "./api";
import { useCart } from "./providers";
import type { Quote } from "./types";

/** Re-prices the cart on the server whenever it changes: the server is the only source of truth for money. */
export function useQuote() {
  const cart = useCart();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(true);
  const key = JSON.stringify([cart.lines, cart.coupon]);

  useEffect(() => {
    if (!cart.ready) return;
    if (!cart.lines.length) {
      setQuote(null);
      setLoading(false);
      return;
    }
    let live = true;
    setLoading(true);
    const timer = setTimeout(() => {
      api<Quote>("/api/cart/quote", { method: "POST", json: { items: cart.lines, coupon: cart.coupon } })
        .then((q) => live && setQuote(q))
        .catch(() => live && setQuote(null))
        .finally(() => live && setLoading(false));
    }, 120);
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, cart.ready]);

  return { quote, loading };
}
