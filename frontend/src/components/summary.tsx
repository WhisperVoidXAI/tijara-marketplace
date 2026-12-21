"use client";

import { useState } from "react";
import { Tag, X } from "lucide-react";
import type { DictKey } from "@/lib/i18n-dict";
import { useCart, useLocale } from "@/lib/providers";
import { Button, Input } from "./ui";
import { cn, money } from "@/lib/utils";

/** Subtotal / shipping / discount / total block shared by cart, checkout and order pages. */
export function Totals({ subtotal, shipping, discount, total, refunded, className }: {
  subtotal: number; shipping: number; discount: number; total: number; refunded?: number; className?: string;
}) {
  const { t, locale } = useLocale();
  return (
    <dl className={cn("space-y-2.5 text-sm", className)}>
      <div className="flex justify-between"><dt className="text-muted">{t("subtotal")}</dt><dd className="font-medium tabular-nums">{money(subtotal, locale)}</dd></div>
      <div className="flex justify-between"><dt className="text-muted">{t("shipping")}</dt><dd className="font-medium tabular-nums">{shipping ? money(shipping, locale) : <span className="text-emerald-600 dark:text-emerald-400">{t("free")}</span>}</dd></div>
      {discount > 0 && <div className="flex justify-between text-coral-600 dark:text-coral-400"><dt>{t("discount")}</dt><dd className="font-medium tabular-nums">−{money(discount, locale)}</dd></div>}
      <div className="flex items-baseline justify-between border-t border-line pt-3"><dt className="font-semibold">{t("total")}</dt><dd className="font-display text-xl font-extrabold tabular-nums">{money(total, locale)}</dd></div>
      {refunded ? <div className="flex justify-between text-emerald-600 dark:text-emerald-400"><dt>{t("refunded")}</dt><dd className="font-medium tabular-nums">{money(refunded, locale)}</dd></div> : null}
    </dl>
  );
}

export function CouponBox({ error }: { error: string | null | undefined }) {
  const { t } = useLocale();
  const cart = useCart();
  const [code, setCode] = useState("");
  return (
    <div>
      {cart.coupon ? (
        <div className={cn("flex items-center justify-between rounded-2xl border px-4 py-3 text-sm", error ? "border-rose-200 bg-rose-50 dark:border-rose-500/30 dark:bg-rose-500/10" : "border-emerald-200 bg-emerald-50 dark:border-emerald-500/30 dark:bg-emerald-500/10")}>
          <div>
            <p className="flex items-center gap-2 font-semibold"><Tag className="size-4" />{cart.coupon}</p>
            <p className={cn("text-xs", error ? "text-rose-600 dark:text-rose-300" : "text-emerald-700 dark:text-emerald-300")}>{error ? t(`coupon_${error}` as DictKey) : t("coupon_applied")}</p>
          </div>
          <button onClick={() => cart.setCoupon(null)} className="grid size-8 place-items-center rounded-lg text-muted hover:bg-white/60" aria-label={t("remove")}><X className="size-4" /></button>
        </div>
      ) : (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (code.trim()) cart.setCoupon(code.trim()); setCode(""); }}>
          <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder={t("coupon")} aria-label={t("coupon")} className="uppercase" />
          <Button type="submit" variant="secondary">{t("apply_coupon")}</Button>
        </form>
      )}
      {!cart.coupon && <p className="mt-2 text-xs text-muted">{t("coupon_hint")}</p>}
    </div>
  );
}
