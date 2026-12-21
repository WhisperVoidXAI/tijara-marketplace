"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { useAuth, useLive, useLocale } from "./providers";

let cache: Set<number> | null = null;
const listeners = new Set<(ids: Set<number>) => void>();
const publish = (ids: Set<number>) => {
  cache = ids;
  listeners.forEach((l) => l(ids));
};

/** Shared wishlist state: one request per session, every heart on the page stays in sync. */
export function useWishlist() {
  const { user } = useAuth();
  const { toast } = useLive();
  const { t } = useLocale();
  const [ids, setIds] = useState<Set<number>>(cache ?? new Set());

  useEffect(() => {
    listeners.add(setIds);
    return () => void listeners.delete(setIds);
  }, []);

  useEffect(() => {
    if (!user) {
      cache = null;
      setIds(new Set());
      return;
    }
    if (cache === null) {
      cache = new Set();
      api<number[]>("/api/wishlist/ids").then((list) => publish(new Set(list))).catch(() => undefined);
    }
  }, [user]);

  const toggle = useCallback(async (productId: number) => {
    if (!user) {
      toast({ title: t("sign_in_to_save"), tone: "brand", link: "/login" });
      return;
    }
    const next = new Set(cache ?? []);
    const saved = next.has(productId);
    if (saved) next.delete(productId);
    else next.add(productId);
    publish(next);
    try {
      await api(`/api/wishlist/${productId}`, { method: saved ? "DELETE" : "PUT" });
      toast({ title: t(saved ? "removed_wishlist" : "added_wishlist"), tone: saved ? "brand" : "green" });
    } catch {
      const undo = new Set(cache ?? []);
      if (saved) undo.add(productId);
      else undo.delete(productId);
      publish(undo);
    }
  }, [user, toast, t]);

  return { ids, toggle };
}
