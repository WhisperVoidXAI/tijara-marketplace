"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { BadgeCheck, CalendarDays, Clock, MapPin, PackageCheck, Star, Truck } from "lucide-react";
import { SiteLayout } from "@/components/site";
import { ProductGrid } from "@/components/product";
import { ErrorState, Select, Skeleton } from "@/components/ui";
import { qs } from "@/lib/api";
import type { DictKey } from "@/lib/i18n-dict";
import { useLocale } from "@/lib/providers";
import type { SearchResponse, Store } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { cn, day, money, name, num, pct, thumb } from "@/lib/utils";

const SORTS: [string, DictKey][] = [["popular", "sort_popular"], ["newest", "sort_newest"], ["price_asc", "sort_price_asc"], ["price_desc", "sort_price_desc"], ["rating", "sort_rating"], ["discount", "sort_discount"]];

export default function StorePage() {
  const { slug } = useParams<{ slug: string }>();
  const { t, locale } = useLocale();
  const [sort, setSort] = useState("popular");
  const [category, setCategory] = useState<string | null>(null);
  const { data: store, error, reload } = useApi<Store>(`/api/stores/${slug}`);
  const { data } = useApi<SearchResponse>(`/api/products${qs({ store: slug, sort, category, size: 60 })}`);

  if (error) return <SiteLayout><div className="mx-auto max-w-3xl px-4 py-16"><ErrorState message={error} onRetry={reload} title={t("error_title")} retry={t("retry")} /></div></SiteLayout>;

  const stats = store ? [
    { icon: Star, label: t("store_rating"), value: `${num(store.rating ?? 0, locale, 1)} · ${num(store.reviews ?? 0, locale)} ${t("reviews")}` },
    { icon: Clock, label: t("on_time"), value: pct(store.on_time_rate != null ? store.on_time_rate * 100 : null, locale, 0) },
    { icon: PackageCheck, label: t("sold"), value: num(store.sold ?? 0, locale) },
    { icon: Truck, label: t("shipping"), value: store.shipping_fee ? `${money(store.shipping_fee, locale)}${store.free_shipping_over ? ` · ${t("free_over")} ${money(store.free_shipping_over, locale)}` : ""}` : t("free") },
  ] : [];

  return (
    <SiteLayout>
      <div className="relative h-56 overflow-hidden sm:h-72" style={{ background: store?.color ?? "var(--surface-2)" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {store?.banner && <img src={thumb(store.banner, 1600)} alt="" className="size-full object-cover opacity-70 mix-blend-luminosity" />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
      </div>
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
        {!store ? <Skeleton className="-mt-16 h-40 rounded-3xl" /> : (
          <div className="relative -mt-20 rounded-[28px] border border-line bg-surface p-6 shadow-lift sm:p-8">
            <div className="flex flex-col gap-6 md:flex-row md:items-end">
              <div className="-mt-16 grid size-28 shrink-0 place-items-center rounded-[28px] border-4 border-surface font-display text-4xl font-extrabold text-white shadow-lg" style={{ background: store.color }}>{name(store, locale).slice(0, 1)}</div>
              <div className="min-w-0 flex-1">
                <h1 className="flex items-center gap-2 font-display text-3xl font-extrabold tracking-tight">{name(store, locale)}<BadgeCheck className="size-6 text-brand-500" /></h1>
                <p className="mt-1 text-muted">{locale === "ar" ? store.tagline_ar : store.tagline_en}</p>
                <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
                  <span className="flex items-center gap-1"><MapPin className="size-4" />{store.city}</span>
                  {store.since && <span className="flex items-center gap-1"><CalendarDays className="size-4" />{t("member_since")} {day(store.since, locale, { month: "long", year: "numeric" })}</span>}
                  <span className="flex items-center gap-1"><Truck className="size-4" />{t("ships_in")} {num(store.ships_in_days, locale)} {t(store.ships_in_days === 1 ? "day_one" : "days")}</span>
                </p>
              </div>
            </div>
            <dl className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {stats.map(({ icon: Icon, label, value }) => (
                <div key={label} className="flex items-center gap-3 rounded-2xl bg-surface-2 p-4">
                  <Icon className="size-5 shrink-0 text-brand-500" />
                  <div className="min-w-0"><dt className="text-xs text-muted">{label}</dt><dd className="truncate text-sm font-semibold">{value}</dd></div>
                </div>
              ))}
            </dl>
          </div>
        )}

        <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setCategory(null)} className={cn("rounded-full border px-4 py-2 text-sm font-medium transition", !category ? "border-brand-500 bg-brand-600 text-white" : "border-line hover:border-brand-300")}>{t("all")} {data && !category ? `(${num(data.total, locale)})` : ""}</button>
            {(data?.facets.categories ?? []).filter((c) => c.parent_id !== null).map((c) => (
              <button key={c.id} onClick={() => setCategory(c.slug)} className={cn("rounded-full border px-4 py-2 text-sm font-medium transition", category === c.slug ? "border-brand-500 bg-brand-600 text-white" : "border-line hover:border-brand-300")}>{name(c, locale)} ({num(c.count, locale)})</button>
            ))}
          </div>
          <Select value={sort} onChange={(e) => setSort(e.target.value)} className="w-52">{SORTS.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}</Select>
        </div>
        <div className="mt-6"><ProductGrid items={data?.items} loading={!data} /></div>
      </div>
    </SiteLayout>
  );
}
