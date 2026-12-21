"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, SearchX, SlidersHorizontal, Sparkles, X } from "lucide-react";
import { SiteLayout } from "@/components/site";
import { ProductGrid, Stars } from "@/components/product";
import { Button, Drawer, EmptyState, ErrorState, Select } from "@/components/ui";
import { qs } from "@/lib/api";
import type { DictKey } from "@/lib/i18n-dict";
import { useLocale } from "@/lib/providers";
import type { Category, SearchResponse } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { cn, name, num } from "@/lib/utils";

const SORTS: [string, DictKey][] = [
  ["relevance", "sort_relevance"], ["popular", "sort_popular"], ["price_asc", "sort_price_asc"], ["price_desc", "sort_price_desc"],
  ["rating", "sort_rating"], ["newest", "sort_newest"], ["discount", "sort_discount"],
];
const COLOURS: [string, string, string][] = [
  ["black", "#111827", "أسود"], ["white", "#f9fafb", "أبيض"], ["red", "#ef4444", "أحمر"], ["blue", "#3b82f6", "أزرق"],
  ["green", "#22c55e", "أخضر"], ["grey", "#9ca3af", "رمادي"], ["beige", "#e7d7c1", "بيج"], ["pink", "#f472b6", "وردي"],
];

function useParamsState() {
  const params = useSearchParams();
  const router = useRouter();
  const get = (k: string) => params.get(k) ?? "";
  const set = (patch: Record<string, string | string[] | null>, keepPage = false) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      next.delete(k);
      if (Array.isArray(v)) v.forEach((x) => next.append(k, x));
      else if (v) next.set(k, v);
    }
    if (!keepPage) next.delete("page");
    router.push(`/search?${next.toString()}`, { scroll: false });
  };
  return { params, get, set };
}

function Facet({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-line py-5 first:pt-0 last:border-0">
      <p className="mb-3 text-sm font-semibold">{title}</p>
      {children}
    </div>
  );
}

function Filters({ data, cats }: { data: SearchResponse | null; cats: Category[] }) {
  const { t, locale } = useLocale();
  const { params, get, set } = useParamsState();
  const [min, setMin] = useState(get("min_price"));
  const [max, setMax] = useState(get("max_price"));
  useEffect(() => {
    setMin(params.get("min_price") ?? "");
    setMax(params.get("max_price") ?? "");
  }, [params]);
  const category = get("category");
  const brands = params.getAll("brand");
  const parent = cats.find((c) => c.slug === category || c.children?.some((x) => x.slug === category));
  const counts = new Map((data?.facets.categories ?? []).map((c) => [c.slug, c.count]));

  const toggle = (k: string) => set({ [k]: get(k) === "true" ? null : "true" });
  return (
    <div>
      <Facet title={t("category")}>
        <ul className="space-y-0.5 text-sm">
          <li><button onClick={() => set({ category: null })} className={cn("w-full rounded-lg px-2 py-1.5 text-start transition hover:bg-surface-2", !category && "font-semibold text-brand-600 dark:text-brand-300")}>{t("all_categories")}</button></li>
          {(parent ? [parent] : cats).map((c) => (
            <li key={c.id}>
              <button onClick={() => set({ category: c.slug })} className={cn("flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-start transition hover:bg-surface-2", category === c.slug && "font-semibold text-brand-600 dark:text-brand-300")}>
                <span>{name(c, locale)}</span><span className="text-xs text-muted">{num(counts.get(c.slug) ?? 0, locale)}</span>
              </button>
              {parent && (
                <ul className="ms-3 mt-0.5 space-y-0.5 border-s border-line ps-2">
                  {c.children?.map((x) => (
                    <li key={x.id}>
                      <button onClick={() => set({ category: x.slug })} className={cn("flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-start transition hover:bg-surface-2", category === x.slug && "font-semibold text-brand-600 dark:text-brand-300")}>
                        <span>{name(x, locale)}</span><span className="text-xs text-muted">{num(counts.get(x.slug) ?? 0, locale)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </Facet>

      <Facet title={t("price")}>
        <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); set({ min_price: min || null, max_price: max || null }); }}>
          <input value={min} onChange={(e) => setMin(e.target.value.replace(/[^\d.]/g, ""))} inputMode="decimal" placeholder={data ? String(data.facets.price.min) : t("min")} aria-label={t("min")}
            className="h-10 w-full min-w-0 rounded-xl border border-line bg-surface px-3 text-sm outline-none focus:border-brand-400" />
          <span className="text-muted">–</span>
          <input value={max} onChange={(e) => setMax(e.target.value.replace(/[^\d.]/g, ""))} inputMode="decimal" placeholder={data ? String(data.facets.price.max) : t("max")} aria-label={t("max")}
            className="h-10 w-full min-w-0 rounded-xl border border-line bg-surface px-3 text-sm outline-none focus:border-brand-400" />
          <Button type="submit" size="sm" variant="secondary">{t("apply")}</Button>
        </form>
      </Facet>

      <Facet title={t("rating_f")}>
        <ul className="space-y-0.5">
          {(data?.facets.ratings ?? [{ min: 4.5, count: 0 }, { min: 4, count: 0 }, { min: 3, count: 0 }]).map((r) => (
            <li key={r.min}>
              <button onClick={() => set({ rating: get("rating") === String(r.min) ? null : String(r.min) })}
                className={cn("flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition hover:bg-surface-2", get("rating") === String(r.min) && "bg-brand-50 font-semibold dark:bg-brand-500/10")}>
                <Stars value={r.min} size="sm" /><span>{t("and_up")}</span><span className="ms-auto text-xs text-muted">{num(r.count, locale)}</span>
              </button>
            </li>
          ))}
        </ul>
      </Facet>

      <Facet title={t("availability")}>
        <div className="space-y-2 text-sm">
          {([["on_sale", "on_sale_only", data?.facets.on_sale], ["free_shipping", "free_shipping_only", data?.facets.free_shipping], ["in_stock", "in_stock_only", undefined]] as const).map(([k, label, count]) => (
            <label key={k} className="flex cursor-pointer items-center gap-2.5">
              <input type="checkbox" checked={get(k) === "true"} onChange={() => toggle(k)} className="size-4 rounded accent-brand-600" />
              <span>{t(label)}</span>{count !== undefined && <span className="ms-auto text-xs text-muted">{num(count, locale)}</span>}
            </label>
          ))}
        </div>
      </Facet>

      {data && data.facets.brands.length > 0 && (
        <Facet title={t("brand_f")}>
          <div className="max-h-56 space-y-2 overflow-y-auto text-sm scrollbar-thin">
            {data.facets.brands.map((b) => (
              <label key={b.name} className="flex cursor-pointer items-center gap-2.5">
                <input type="checkbox" checked={brands.includes(b.name)} className="size-4 rounded accent-brand-600"
                  onChange={() => set({ brand: brands.includes(b.name) ? brands.filter((x) => x !== b.name) : [...brands, b.name] })} />
                <span className="truncate">{b.name}</span><span className="ms-auto text-xs text-muted">{num(b.count, locale)}</span>
              </label>
            ))}
          </div>
        </Facet>
      )}

      <Facet title={t("colour")}>
        <div className="flex flex-wrap gap-2">
          {COLOURS.map(([c, hex, ar]) => (
            <button key={c} onClick={() => set({ color: get("color") === c ? null : c })} title={locale === "ar" ? ar : c} aria-label={locale === "ar" ? ar : c}
              className={cn("size-8 rounded-full border-2 transition hover:scale-110", get("color") === c ? "border-brand-500 ring-2 ring-brand-500/30" : "border-line")} style={{ background: hex }} />
          ))}
        </div>
      </Facet>

      {data && data.facets.stores.length > 0 && (
        <Facet title={t("store_f")}>
          <ul className="space-y-0.5 text-sm">
            {data.facets.stores.map((s) => (
              <li key={s.slug}>
                <button onClick={() => set({ store: get("store") === s.slug ? null : s.slug })} className={cn("flex w-full items-center justify-between rounded-lg px-2 py-1.5 transition hover:bg-surface-2", get("store") === s.slug && "font-semibold text-brand-600 dark:text-brand-300")}>
                  <span className="truncate">{name(s, locale)}</span><span className="text-xs text-muted">{num(s.count, locale)}</span>
                </button>
              </li>
            ))}
          </ul>
        </Facet>
      )}
    </div>
  );
}

function SearchInner() {
  const { t, locale } = useLocale();
  const { params, get, set } = useParamsState();
  const [drawer, setDrawer] = useState(false);
  const query = useMemo(() => {
    const p: Record<string, unknown> = {};
    params.forEach((v, k) => {
      if (k === "brand") p.brand = [...((p.brand as string[]) ?? []), v];
      else p[k] = v;
    });
    return p;
  }, [params]);
  const { data, error, loading, reload } = useApi<SearchResponse>(`/api/products${qs({ size: 24, ...query })}`);
  const { data: cats } = useApi<Category[]>("/api/categories");
  const q = get("q");
  const category = (cats ?? []).flatMap((c) => [c, ...(c.children ?? [])]).find((c) => c.slug === get("category"));

  const active: { key: string; label: string; clear: Record<string, string | string[] | null> }[] = [];
  if (category) active.push({ key: "category", label: name(category, locale), clear: { category: null } });
  if (get("store")) active.push({ key: "store", label: data?.facets.stores.find((s) => s.slug === get("store"))?.[locale === "ar" ? "name_ar" : "name_en"] ?? get("store"), clear: { store: null } });
  params.getAll("brand").forEach((b) => active.push({ key: `brand-${b}`, label: b, clear: { brand: params.getAll("brand").filter((x) => x !== b) } }));
  if (get("min_price") || get("max_price")) active.push({ key: "price", label: `${get("min_price") || "0"} – ${get("max_price") || "∞"} JOD`, clear: { min_price: null, max_price: null } });
  if (get("rating")) active.push({ key: "rating", label: `${get("rating")}★ ${t("and_up")}`, clear: { rating: null } });
  if (get("color")) active.push({ key: "color", label: get("color"), clear: { color: null } });
  if (get("on_sale")) active.push({ key: "on_sale", label: t("on_sale_only"), clear: { on_sale: null } });
  if (get("free_shipping")) active.push({ key: "free_shipping", label: t("free_shipping_only"), clear: { free_shipping: null } });
  if (get("in_stock")) active.push({ key: "in_stock", label: t("in_stock_only"), clear: { in_stock: null } });

  const heading = q ? `${t("results_for")} “${q}”` : category ? name(category, locale) : t("all_products");
  const page = data?.page ?? 1;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{heading}</h1>
          <p className="mt-1 text-sm text-muted">{data ? `${num(data.total, locale)} ${t("results")}` : t("loading")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" className="lg:hidden" onClick={() => setDrawer(true)}><SlidersHorizontal className="size-4" />{t("filters")}</Button>
          <label className="flex items-center gap-2 text-sm text-muted">
            <span className="hidden sm:inline">{t("sort_by")}</span>
            <Select value={data?.sort ?? get("sort") ?? "relevance"} onChange={(e) => set({ sort: e.target.value })} className="w-48">
              {SORTS.filter(([s]) => s !== "relevance" || q).map(([s, label]) => <option key={s} value={s}>{t(label)}</option>)}
            </Select>
          </label>
        </div>
      </div>

      {data?.corrected && (
        <p className="mb-4 flex items-center gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
          <Sparkles className="size-4" />{t("did_you_mean")} <b>“{data.corrected}”</b>
        </p>
      )}
      {(data?.query?.chips.length ?? 0) > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="flex items-center gap-1.5 text-muted"><Sparkles className="size-4 text-brand-500" />{t("understood")}:</span>
          {data!.query!.chips.map((c) => <span key={c.key} className="rounded-full bg-brand-50 px-3 py-1 font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-200">{locale === "ar" ? c.label_ar : c.label_en}</span>)}
        </div>
      )}
      {active.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-2">
          {active.map((a) => (
            <button key={a.key} onClick={() => set(a.clear)} className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-sm transition hover:border-rose-300 hover:text-rose-600">
              {a.label}<X className="size-3.5" />
            </button>
          ))}
          <Link href={q ? `/search?q=${encodeURIComponent(q)}` : "/search"} className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-300">{t("clear_all")}</Link>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
        <aside className="hidden lg:block">
          <div className="sticky top-44 max-h-[calc(100vh-12rem)] overflow-y-auto rounded-3xl border border-line bg-surface p-5 scrollbar-thin">
            <Filters data={data} cats={cats ?? []} />
          </div>
        </aside>
        <div>
          {error ? <ErrorState message={error} onRetry={reload} title={t("error_title")} retry={t("retry")} />
            : data && data.items.length === 0 ? <EmptyState icon={<SearchX className="size-6" />} title={t("no_results")} action={<Button href="/search" variant="secondary">{t("all_products")}</Button>} />
            : <div className={cn("transition", loading && data && "opacity-60")}><ProductGrid items={data?.items} loading={!data} cols="lg:grid-cols-3 xl:grid-cols-4" /></div>}
          {data && data.pages > 1 && (
            <nav className="mt-10 flex items-center justify-center gap-2" aria-label="Pagination">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => { set({ page: String(page - 1) }, true); window.scrollTo({ top: 0 }); }}><ChevronLeft className="flip-rtl size-4" />{t("prev")}</Button>
              {Array.from({ length: data.pages }, (_, i) => i + 1).filter((n) => n === 1 || n === data.pages || Math.abs(n - page) <= 1).map((n, i, arr) => (
                <span key={n} className="flex items-center gap-2">
                  {i > 0 && n - arr[i - 1] > 1 && <span className="text-muted">…</span>}
                  <button onClick={() => { set({ page: String(n) }, true); window.scrollTo({ top: 0 }); }}
                    className={cn("grid size-9 place-items-center rounded-xl text-sm font-semibold transition", n === page ? "bg-brand-600 text-white" : "hover:bg-surface-2")}>{num(n, locale)}</button>
                </span>
              ))}
              <Button variant="secondary" size="sm" disabled={page >= data.pages} onClick={() => { set({ page: String(page + 1) }, true); window.scrollTo({ top: 0 }); }}>{t("next")}<ChevronRight className="flip-rtl size-4" /></Button>
            </nav>
          )}
        </div>
      </div>

      <Drawer open={drawer} onClose={() => setDrawer(false)} title={t("filters")}>
        <Filters data={data} cats={cats ?? []} />
      </Drawer>
    </div>
  );
}

export default function SearchPage() {
  return (
    <SiteLayout>
      <Suspense><SearchInner /></Suspense>
    </SiteLayout>
  );
}
