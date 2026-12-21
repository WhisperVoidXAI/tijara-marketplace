"use client";

import Link from "next/link";
import { AlertTriangle, ArrowRight, Check, Minus, Plus, ShieldCheck, ShoppingBag, Trash2, Truck } from "lucide-react";
import { SiteLayout } from "@/components/site";
import { ProductRail, SectionTitle } from "@/components/product";
import { CouponBox, Totals } from "@/components/summary";
import { Button, Card, EmptyState, ProgressBar, Skeleton } from "@/components/ui";
import { fill } from "@/lib/i18n-dict";
import { useCart, useLocale } from "@/lib/providers";
import type { ProductCard, QuoteLine } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { useQuote } from "@/lib/use-quote";
import { cn, money, name, num, shippingProgress, thumb, title } from "@/lib/utils";

function Line({ line }: { line: QuoteLine }) {
  const { t, locale } = useLocale();
  const cart = useCart();
  const max = Math.min(20, Math.max(line.available, 1));
  return (
    <li className="flex gap-4 py-4">
      <Link href={`/product/${line.product_id}`} className="size-24 shrink-0 overflow-hidden rounded-2xl border border-line bg-surface-2 sm:size-28">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {line.image && <img src={thumb(line.image, 240)} alt="" className="size-full object-cover" />}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link href={`/product/${line.product_id}`} className="line-clamp-2 font-medium hover:text-brand-600">{title(line, locale)}</Link>
            {line.variant_label && <p className="mt-0.5 text-sm text-muted">{line.variant_label}</p>}
          </div>
          <div className="shrink-0 text-end">
            <p className="font-bold tabular-nums">{money(line.line_total, locale)}</p>
            {line.quantity > 1 && <p className="text-xs text-muted">{money(line.unit_price, locale)} × {num(line.quantity, locale)}</p>}
          </div>
        </div>
        {line.issue && (
          <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-rose-600 dark:text-rose-400">
            <AlertTriangle className="size-4" />
            {line.issue === "limited" ? fill(t("issue_limited"), num(line.available, locale)) : t(line.issue === "out_of_stock" ? "issue_out_of_stock" : "issue_unavailable")}
          </p>
        )}
        <div className="mt-auto flex items-center justify-between pt-3">
          <div className="flex h-9 items-center rounded-xl border border-line">
            <button className="grid size-9 place-items-center text-muted hover:text-ink disabled:opacity-40" disabled={line.quantity <= 1} onClick={() => cart.set(line.variant_id, line.quantity - 1)} aria-label="-"><Minus className="size-3.5" /></button>
            <span className="w-7 text-center text-sm font-semibold tabular-nums">{num(line.quantity, locale)}</span>
            <button className="grid size-9 place-items-center text-muted hover:text-ink disabled:opacity-40" disabled={line.quantity >= max} onClick={() => cart.set(line.variant_id, line.quantity + 1)} aria-label="+"><Plus className="size-3.5" /></button>
          </div>
          <button onClick={() => cart.remove(line.variant_id)} className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm text-muted transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"><Trash2 className="size-4" />{t("remove")}</button>
        </div>
      </div>
    </li>
  );
}

export default function CartPage() {
  const { t, locale } = useLocale();
  const cart = useCart();
  const { quote, loading } = useQuote();
  const { data: recs } = useApi<{ items: ProductCard[] }>("/api/recommendations?limit=12");
  const blocked = (quote?.stores ?? []).some((s) => s.lines.some((l) => l.issue && l.issue !== "limited"));

  return (
    <SiteLayout>
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6">
        <h1 className="font-display text-3xl font-extrabold tracking-tight">{t("your_cart")}</h1>
        {cart.ready && !cart.lines.length ? (
          <div className="mt-8"><EmptyState icon={<ShoppingBag className="size-6" />} title={t("cart_empty")} action={<Button href="/">{t("start_shopping")}</Button>} /></div>
        ) : !quote ? (
          <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]"><Skeleton className="h-96" /><Skeleton className="h-72" /></div>
        ) : (
          <>
            <p className="mt-1 text-sm text-muted">{num(quote.count, locale)} {t("items")} · {num(quote.stores.length, locale)} {t("stores_word")}</p>
            <div className={cn("mt-6 grid items-start gap-8 transition lg:grid-cols-[minmax(0,1fr)_380px]", loading && "opacity-70")}>
              <div className="space-y-5">
                {quote.stores.map((group) => {
                  const progress = shippingProgress(group.subtotal, group.free_shipping_over);
                  return (
                    <Card key={group.store.id} className="p-5 sm:p-6">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                        <p className="text-sm text-muted">{t("shipped_by")} <Link href={`/store/${group.store.slug}`} className="font-semibold text-ink hover:text-brand-600">{name(group.store, locale)}</Link></p>
                        <p className="flex items-center gap-1.5 text-sm text-muted"><Truck className="size-4" />{t("ships_in")} {num(group.store.ships_in_days, locale)} {t(group.store.ships_in_days === 1 ? "day_one" : "days")}</p>
                      </div>
                      {group.free_shipping_over !== null && (
                        <div className="mt-4 rounded-2xl bg-surface-2 p-3">
                          <p className="mb-2 flex items-center gap-2 text-sm">
                            {group.free_shipping_gap ? <><Truck className="size-4 text-brand-500" />{fill(t("free_ship_gap"), money(group.free_shipping_gap, locale))}</>
                              : <><Check className="size-4 text-emerald-500" /><span className="font-medium text-emerald-700 dark:text-emerald-300">{t("free_ship_ok")}</span></>}
                          </p>
                          <ProgressBar value={progress} />
                        </div>
                      )}
                      <ul className="divide-y divide-line">{group.lines.map((l) => <Line key={l.variant_id} line={l} />)}</ul>
                      <div className="flex justify-end gap-6 border-t border-line pt-4 text-sm">
                        <span className="text-muted">{t("shipping")}: <b className="text-ink">{group.shipping ? money(group.shipping, locale) : t("free")}</b></span>
                        <span className="text-muted">{t("total")}: <b className="text-ink">{money(group.total, locale)}</b></span>
                      </div>
                    </Card>
                  );
                })}
              </div>
              <div className="space-y-4 lg:sticky lg:top-40">
                <Card className="space-y-5 p-6">
                  <p className="font-semibold">{t("order_summary")}</p>
                  <CouponBox error={quote.coupon_error} />
                  <Totals subtotal={quote.subtotal} shipping={quote.shipping} discount={quote.discount} total={quote.total} />
                  {quote.stores.length > 1 && <p className="rounded-2xl bg-brand-50 p-3 text-xs text-brand-800 dark:bg-brand-500/10 dark:text-brand-200">{fill(t("parcels_note"), num(quote.stores.length, locale))}</p>}
                  <Button href={blocked ? undefined : "/checkout"} disabled={blocked} size="lg" className="w-full">{t("proceed_checkout")}<ArrowRight className="flip-rtl size-4" /></Button>
                  <p className="flex items-center justify-center gap-1.5 text-xs text-muted"><ShieldCheck className="size-4 text-emerald-500" />{t("secure_note")}</p>
                </Card>
                <Link href="/" className="block text-center text-sm font-medium text-brand-600 hover:underline dark:text-brand-300">{t("continue_shopping")}</Link>
              </div>
            </div>
          </>
        )}
        {recs && recs.items.length > 0 && (
          <section className="mt-16">
            <SectionTitle title={t("popular_now")} />
            <ProductRail items={recs.items} />
          </section>
        )}
      </div>
    </SiteLayout>
  );
}
