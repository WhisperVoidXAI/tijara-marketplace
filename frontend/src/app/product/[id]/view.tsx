"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  BadgeCheck, CalendarClock, Check, ChevronRight, Minus, PackageCheck, Plus, RotateCcw, Share2, ShieldCheck, ShoppingBag,
  Sparkles, Store as StoreIcon, ThumbsDown, ThumbsUp, Truck, Zap,
} from "lucide-react";
import { SiteLayout } from "@/components/site";
import { Price, ProductRail, SectionTitle, Stars, WishButton } from "@/components/product";
import { Badge, Button, Card, ErrorState, ProgressBar, Select, Skeleton } from "@/components/ui";
import { api, qs } from "@/lib/api";
import type { DictKey } from "@/lib/i18n-dict";
import { useAuth, useCart, useLive, useLocale } from "@/lib/providers";
import type { ProductCard as Card_, ProductDetail, Review, ReviewSummary, Variant } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { ago, cn, day, money, name, num, pct, thumb, title } from "@/lib/utils";

const AXIS_LABEL: Record<string, [string, string]> = {
  color: ["Colour", "اللون"], colour: ["Colour", "اللون"], size: ["Size", "المقاس"], storage: ["Storage", "السعة"],
  memory: ["Memory", "الذاكرة"], volume: ["Volume", "الحجم"], weight: ["Weight", "الوزن"], scent: ["Scent", "الرائحة"],
  material: ["Material", "الخامة"], age: ["Age", "العمر"], pack: ["Pack", "العبوة"], grind: ["Grind", "الطحن"], format: ["Format", "الصيغة"],
};
const axisLabel = (k: string, locale: string) => AXIS_LABEL[k.toLowerCase()]?.[locale === "ar" ? 1 : 0] ?? k;

function Gallery({ images, alt, discount }: { images: string[]; alt: string; discount: number | null }) {
  const [active, setActive] = useState(0);
  const src = images[active] ?? images[0];
  return (
    <div className="flex flex-col-reverse gap-3 sm:flex-row">
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto scrollbar-none sm:flex-col">
          {images.map((img, i) => (
            <button key={img} onClick={() => setActive(i)} onMouseEnter={() => setActive(i)} aria-label={`${alt} ${i + 1}`}
              className={cn("size-16 shrink-0 overflow-hidden rounded-2xl border-2 transition sm:size-20", i === active ? "border-brand-500" : "border-transparent opacity-70 hover:opacity-100")}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={thumb(img, 160)} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
      <div className="group relative aspect-square flex-1 overflow-hidden rounded-[28px] border border-line bg-surface-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {src && <img src={thumb(src, 1000)} alt={alt} className="size-full object-cover transition duration-700 group-hover:scale-110" />}
        {discount ? <span className="absolute start-4 top-4 rounded-full bg-coral-500 px-3 py-1.5 text-sm font-bold text-white shadow">-{discount}%</span> : null}
      </div>
    </div>
  );
}

function VariantPicker({ product, variant, onPick }: { product: ProductDetail; variant: Variant | null; onPick: (v: Variant) => void }) {
  const { locale } = useLocale();
  const axes = Object.entries(product.axes);
  if (!axes.length || product.variants.length < 2) return null;
  const pick = (axis: string, value: string) => {
    const want = { ...(variant?.options ?? {}), [axis]: value };
    const exact = product.variants.find((v) => Object.entries(want).every(([k, x]) => v.options[k] === x));
    const loose = product.variants.find((v) => v.options[axis] === value && v.stock > 0) ?? product.variants.find((v) => v.options[axis] === value);
    const next = exact ?? loose;
    if (next) onPick(next);
  };
  return (
    <div className="space-y-4">
      {axes.map(([axis, values]) => (
        <div key={axis}>
          <p className="mb-2 text-sm font-medium">{axisLabel(axis, locale)}: <span className="font-semibold text-ink">{variant?.options[axis]}</span></p>
          <div className="flex flex-wrap gap-2">
            {values.map((value) => {
              const selected = variant?.options[axis] === value;
              const candidate = product.variants.find((v) => v.options[axis] === value && Object.entries(variant?.options ?? {}).every(([k, x]) => k === axis || v.options[k] === x));
              const soldOut = candidate ? candidate.stock === 0 : !product.variants.some((v) => v.options[axis] === value && v.stock > 0);
              return (
                <button key={value} onClick={() => pick(axis, value)}
                  className={cn("relative min-w-12 rounded-xl border px-3.5 py-2 text-sm font-medium transition",
                    selected ? "border-brand-500 bg-brand-50 text-brand-700 ring-2 ring-brand-500/20 dark:bg-brand-500/15 dark:text-brand-200" : "border-line hover:border-brand-300",
                    soldOut && "text-muted line-through decoration-1")}>
                  {value}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function BuyBox({ product, variant }: { product: ProductDetail; variant: Variant | null }) {
  const { t, locale } = useLocale();
  const cart = useCart();
  const { toast } = useLive();
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const stock = variant?.stock ?? 0;
  const price = variant?.price ?? product.price;
  const compare = product.compare_at ? product.compare_at + (variant?.price_delta ?? 0) : null;
  useEffect(() => setQty(1), [variant?.id]);
  const add = (go?: boolean) => {
    if (!variant) return;
    cart.add(variant.id, qty);
    if (go) router.push("/cart");
    else toast({ title: t("added_to_cart"), body: `${title(product, locale)}${variant.label ? ` · ${variant.label}` : ""}`, tone: "green", link: "/cart" });
  };
  const s = product.store;
  const free = s.shipping_fee === 0 || (s.free_shipping_over !== null && price >= s.free_shipping_over);
  return (
    <Card className="space-y-5 p-5 sm:p-6">
      <div>
        <Price value={price} compare={compare} size="xl" />
        {compare && compare > price && <p className="mt-1 text-sm font-semibold text-coral-600 dark:text-coral-400">{t("off")} {money(compare - price, locale)}</p>}
      </div>
      <div className="flex items-center gap-2 text-sm">
        {stock === 0 ? <Badge tone="red">{t("out_of_stock")}</Badge> : stock <= 5 ? <Badge tone="amber">{t("only_left")} · {num(stock, locale)}</Badge> : <Badge tone="green"><Check className="size-3" />{t("in_stock")}</Badge>}
      </div>
      <div className="flex items-center gap-3">
        <div className="flex h-12 items-center rounded-2xl border border-line">
          <button className="grid size-10 place-items-center text-muted hover:text-ink disabled:opacity-40" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label="-"><Minus className="size-4" /></button>
          <span className="w-8 text-center font-semibold tabular-nums">{num(qty, locale)}</span>
          <button className="grid size-10 place-items-center text-muted hover:text-ink disabled:opacity-40" onClick={() => setQty((q) => Math.min(Math.min(20, stock), q + 1))} disabled={qty >= Math.min(20, stock)} aria-label="+"><Plus className="size-4" /></button>
        </div>
        <Button size="lg" className="min-w-0 flex-1 px-4" disabled={!stock} onClick={() => add()}><ShoppingBag className="size-5" />{t("add_to_cart")}</Button>
      </div>
      <Button size="lg" variant="accent" className="w-full" disabled={!stock} onClick={() => add(true)}><Zap className="size-5" />{t("buy_now")}</Button>
      <ul className="space-y-3 border-t border-line pt-5 text-sm">
        <li className="flex gap-3"><CalendarClock className="size-5 shrink-0 text-brand-500" /><span>{t("delivery_by")} <b>{day(product.delivery_by, locale, { weekday: "long", day: "numeric", month: "long" })}</b></span></li>
        <li className="flex gap-3"><Truck className="size-5 shrink-0 text-brand-500" /><span>{free ? <b className="text-emerald-600 dark:text-emerald-400">{t("free_shipping")}</b> : <>{t("shipping")}: <b>{money(s.shipping_fee, locale)}</b>{s.free_shipping_over ? <span className="text-muted"> · {t("free_over")} {money(s.free_shipping_over, locale)}</span> : null}</>}</span></li>
        <li className="flex gap-3"><RotateCcw className="size-5 shrink-0 text-brand-500" />{t("returns_note")}</li>
        <li className="flex gap-3"><ShieldCheck className="size-5 shrink-0 text-brand-500" />{t("secure_note")}</li>
      </ul>
    </Card>
  );
}

function SellerCard({ product }: { product: ProductDetail }) {
  const { t, locale } = useLocale();
  const s = product.store;
  const { data } = useApi<ProductDetail["store"]>(`/api/stores/${s.slug}`);
  return (
    <Card className="p-5">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">{t("sold_by")}</p>
      <Link href={`/store/${s.slug}`} className="mt-3 flex items-center gap-3">
        <div className="grid size-12 place-items-center rounded-2xl font-display text-lg font-extrabold text-white" style={{ background: s.color }}>{name(s, locale).slice(0, 1)}</div>
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 font-semibold">{name(s, locale)}<BadgeCheck className="size-4 text-brand-500" /></p>
          <p className="truncate text-sm text-muted">{locale === "ar" ? s.tagline_ar : s.tagline_en}</p>
        </div>
      </Link>
      {data && (
        <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-surface-2 p-2.5"><dd className="font-bold">{num(data.rating ?? 0, locale, 1)}★</dd><dt className="text-[11px] text-muted">{t("store_rating")}</dt></div>
          <div className="rounded-2xl bg-surface-2 p-2.5"><dd className="font-bold">{pct(data.on_time_rate != null ? data.on_time_rate * 100 : null, locale, 0)}</dd><dt className="text-[11px] text-muted">{t("on_time")}</dt></div>
          <div className="rounded-2xl bg-surface-2 p-2.5"><dd className="font-bold">{num(data.products ?? 0, locale)}</dd><dt className="text-[11px] text-muted">{t("products_word")}</dt></div>
        </dl>
      )}
      <Button href={`/store/${s.slug}`} variant="secondary" className="mt-4 w-full"><StoreIcon className="size-4" />{t("visit_store")}</Button>
    </Card>
  );
}

function BoughtTogether({ product, variant }: { product: ProductDetail; variant: Variant | null }) {
  const { t, locale } = useLocale();
  const cart = useCart();
  const { toast } = useLive();
  const { data } = useApi<Card_[]>(`/api/products/${product.id}/bought-together?limit=3`);
  const [off, setOff] = useState<Set<number>>(new Set());
  const items = (data ?? []).filter((p) => p.in_stock && p.default_variant_id);
  if (!items.length || !variant) return null;
  const chosen = items.filter((p) => !off.has(p.id));
  const total = (variant.price) + chosen.reduce((a, p) => a + p.price, 0);
  const addAll = () => {
    cart.add(variant.id, 1);
    chosen.forEach((p) => cart.add(p.default_variant_id!, 1));
    toast({ title: t("added_to_cart"), body: `${chosen.length + 1} ${t("items")}`, tone: "green", link: "/cart" });
  };
  return (
    <Card className="p-5 sm:p-6">
      <SectionTitle title={t("bought_together")} icon={<Sparkles className="size-5" />} />
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center">
        <div className="flex flex-1 items-center gap-2 overflow-x-auto scrollbar-none sm:gap-3">
          {[{ id: product.id, image: product.images[0], title_en: product.title_en, title_ar: product.title_ar, price: variant.price, self: true }, ...items.map((p) => ({ ...p, self: false }))].map((p, i) => (
            <div key={p.id} className="flex items-center gap-2 sm:gap-3">
              {i > 0 && <Plus className="size-5 shrink-0 text-muted" />}
              <label className={cn("relative w-28 shrink-0 cursor-pointer sm:w-36", !p.self && off.has(p.id) && "opacity-40")}>
                <div className="aspect-square overflow-hidden rounded-2xl border border-line bg-surface-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.image && <img src={thumb(p.image, 300)} alt="" className="size-full object-cover" />}
                </div>
                {!p.self && (
                  <input type="checkbox" checked={!off.has(p.id)} className="absolute start-2 top-2 size-5 accent-brand-600"
                    onChange={() => setOff((s) => { const n = new Set(s); if (n.has(p.id)) n.delete(p.id); else n.add(p.id); return n; })} />
                )}
                <p className="mt-2 line-clamp-2 text-xs">{title(p, locale)}</p>
                <p className="text-sm font-bold">{money(p.price, locale)}</p>
              </label>
            </div>
          ))}
        </div>
        <div className="shrink-0 rounded-3xl bg-surface-2 p-5 lg:w-64">
          <p className="text-sm text-muted">{t("bundle_total")}</p>
          <p className="mt-1 font-display text-2xl font-extrabold">{money(total, locale)}</p>
          <Button className="mt-4 w-full" onClick={addAll}><ShoppingBag className="size-4" />{t("add_all")}</Button>
        </div>
      </div>
    </Card>
  );
}

function ReviewsSection({ productId }: { productId: number }) {
  const { t, locale } = useLocale();
  const { user } = useAuth();
  const [sort, setSort] = useState("helpful");
  const [rating, setRating] = useState<number | null>(null);
  const [aspect, setAspect] = useState<string | null>(null);
  const [voted, setVoted] = useState<Record<number, number>>({});
  const { data } = useApi<{ summary: ReviewSummary; items: Review[]; total: number; pages: number }>(`/api/products/${productId}/reviews${qs({ sort, rating, aspect, size: 6 })}`);
  const summary = data?.summary;
  const vote = async (r: Review) => {
    if (!user || voted[r.id]) return;
    try {
      const res = await api<{ helpful: number }>(`/api/reviews/${r.id}/helpful`, { method: "POST" });
      setVoted((v) => ({ ...v, [r.id]: res.helpful }));
    } catch { /* own review or already voted */ }
  };
  const sorts: [string, DictKey][] = [["helpful", "sort_helpful"], ["newest", "sort_newest_r"], ["highest", "sort_highest"], ["lowest", "sort_lowest"]];
  return (
    <section id="reviews" className="scroll-mt-40">
      <SectionTitle title={t("ratings")} />
      {!summary ? <Skeleton className="h-64" /> : summary.count === 0 ? (
        <Card className="p-8 text-center text-muted">{t("no_reviews")}</Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
          <div className="space-y-4">
            <Card className="p-6">
              <div className="flex items-end gap-3">
                <p className="font-display text-5xl font-extrabold">{num(summary.average, locale, 1)}</p>
                <div className="pb-1.5"><Stars value={summary.average} size="md" /><p className="mt-1 text-sm text-muted">{num(summary.count, locale)} {t("reviews")}</p></div>
              </div>
              <ul className="mt-5 space-y-2">
                {[5, 4, 3, 2, 1].map((n) => {
                  const count = summary.histogram[String(n)] ?? 0;
                  return (
                    <li key={n}>
                      <button onClick={() => setRating(rating === n ? null : n)} className={cn("flex w-full items-center gap-3 rounded-lg px-1 py-0.5 text-sm transition hover:bg-surface-2", rating === n && "bg-brand-50 dark:bg-brand-500/10")}>
                        <span className="w-8 shrink-0 tabular-nums">{num(n, locale)}★</span>
                        <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-amber-400" style={{ width: `${(count / summary.count) * 100}%` }} /></span>
                        <span className="w-10 shrink-0 text-end text-xs text-muted tabular-nums">{num(count, locale)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Card>
            <Card className="overflow-hidden">
              <div className="bg-gradient-to-br from-brand-600 to-fuchsia-600 p-5 text-white">
                <p className="flex items-center gap-2 font-semibold"><Sparkles className="size-4" />{t("ai_summary")}</p>
                <p className="mt-2 text-sm leading-relaxed text-white/90">{locale === "ar" ? summary.summary_ar : summary.summary_en}</p>
                <p className="mt-3 text-[11px] text-white/60">{t("ai_summary_hint")}</p>
              </div>
              <div className="space-y-4 p-5">
                {summary.pros.length > 0 && (
                  <div>
                    <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-emerald-600 dark:text-emerald-400"><ThumbsUp className="size-4" />{t("pros")}</p>
                    <div className="flex flex-wrap gap-2">
                      {summary.pros.map((a) => (
                        <button key={a.aspect} onClick={() => setAspect(aspect === a.aspect ? null : a.aspect)} className={cn("rounded-full px-3 py-1 text-xs font-medium transition", aspect === a.aspect ? "bg-emerald-600 text-white" : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-300")}>
                          {locale === "ar" ? a.label_ar : a.label_en} · {pct(a.positive_share * 100, locale, 0)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {summary.cons.length > 0 && (
                  <div>
                    <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-rose-600 dark:text-rose-400"><ThumbsDown className="size-4" />{t("cons")}</p>
                    <div className="flex flex-wrap gap-2">
                      {summary.cons.map((a) => (
                        <button key={a.aspect} onClick={() => setAspect(aspect === a.aspect ? null : a.aspect)} className={cn("rounded-full px-3 py-1 text-xs font-medium transition", aspect === a.aspect ? "bg-rose-600 text-white" : "bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-500/15 dark:text-rose-300")}>
                          {locale === "ar" ? a.label_ar : a.label_en} · {num(a.mentions, locale)} {t("mentions")}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div>
                  <div className="mb-1 flex justify-between text-xs text-muted"><span>{t("positive")}</span><span>{pct(summary.positive_share * 100, locale, 0)}</span></div>
                  <ProgressBar value={summary.positive_share * 100} />
                </div>
              </div>
            </Card>
          </div>
          <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted">{num(data.total, locale)} {t("reviews")}{rating ? ` · ${rating}★` : ""}{aspect ? ` · ${aspect}` : ""}</p>
              <Select value={sort} onChange={(e) => setSort(e.target.value)} className="w-48">{sorts.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}</Select>
            </div>
            <ul className="space-y-3">
              {data.items.map((r) => (
                <li key={r.id}>
                  <Card className="p-5">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <Stars value={r.rating} />
                      <p className="font-semibold">{r.title}</p>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed" dir="auto">{r.body}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <span className="font-medium text-ink">{r.user_name}</span>
                      <span>{ago(r.created_at, locale)}</span>
                      {r.verified && <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400"><PackageCheck className="size-3.5" />{t("verified_purchase")}</span>}
                      <button onClick={() => void vote(r)} disabled={!user || !!voted[r.id]} className="ms-auto flex items-center gap-1 rounded-lg px-2 py-1 transition hover:bg-surface-2 disabled:cursor-default">
                        <ThumbsUp className={cn("size-3.5", voted[r.id] && "fill-brand-500 text-brand-500")} />{t("helpful")} ({num(voted[r.id] ?? r.helpful, locale)})
                      </button>
                    </div>
                    {r.reply && (
                      <div className="mt-3 rounded-2xl border-s-4 border-brand-500 bg-surface-2 p-3 text-sm">
                        <p className="mb-1 text-xs font-semibold text-brand-600 dark:text-brand-300">{t("seller_reply")}</p>
                        <p dir="auto">{r.reply}</p>
                      </div>
                    )}
                  </Card>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}

export default function ProductPage() {
  const { id } = useParams<{ id: string }>();
  const { t, locale } = useLocale();
  const { toast } = useLive();
  const { data: product, error, reload } = useApi<ProductDetail>(`/api/products/${id}`);
  const { data: similar } = useApi<Card_[]>(`/api/products/${id}/similar?limit=12`);
  const { data: storeMore } = useApi<{ items: Card_[] }>(product ? `/api/products${qs({ store: product.store.slug, sort: "popular", size: 12 })}` : null);
  const [variant, setVariant] = useState<Variant | null>(null);

  useEffect(() => {
    if (!product) return;
    setVariant(product.variants.find((v) => v.stock > 0) ?? product.variants[0] ?? null);
  }, [product]);

  const images = useMemo(() => product?.images ?? [], [product]);

  if (error) return <SiteLayout><div className="mx-auto max-w-3xl px-4 py-16"><ErrorState message={error} onRetry={reload} title={t("error_title")} retry={t("retry")} /></div></SiteLayout>;

  return (
    <SiteLayout>
      <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        {!product ? (
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_320px]"><Skeleton className="aspect-square rounded-[28px]" /><div className="space-y-4"><Skeleton className="h-8 w-2/3" /><Skeleton className="h-5 w-1/3" /><Skeleton className="h-40" /></div><Skeleton className="h-96" /></div>
        ) : (
          <>
            <nav className="mb-5 flex flex-wrap items-center gap-1.5 text-sm text-muted" aria-label="Breadcrumb">
              <Link href="/" className="hover:text-ink">{t("brand")}</Link>
              {product.parent_category && <><ChevronRight className="flip-rtl size-4" /><Link href={`/search?category=${product.parent_category.slug}`} className="hover:text-ink">{name(product.parent_category, locale)}</Link></>}
              <ChevronRight className="flip-rtl size-4" /><Link href={`/search?category=${product.category.slug}`} className="hover:text-ink">{name(product.category, locale)}</Link>
            </nav>
            <div className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_320px]">
              <Gallery images={images} alt={title(product, locale)} discount={product.discount_pct} />
              <div className="space-y-5">
                <div>
                  <Link href={`/search?brand=${encodeURIComponent(product.brand)}`} className="text-sm font-semibold uppercase tracking-wide text-brand-600 hover:underline dark:text-brand-300">{product.brand}</Link>
                  <h1 className="mt-1 font-display text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">{title(product, locale)}</h1>
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                    {product.rating_count > 0 && <a href="#reviews" className="flex items-center gap-1.5"><Stars value={product.rating_avg} size="md" /><b>{num(product.rating_avg, locale, 1)}</b><span className="text-muted">({num(product.rating_count, locale)} {t("reviews")})</span></a>}
                    <span className="text-muted">{num(product.sold_count, locale)} {t("sold")}</span>
                    <span className="text-muted">{t("sku")}: {variant?.sku ?? product.sku}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <WishButton productId={product.id} className="size-10 border border-line" />
                  <button onClick={() => { void navigator.clipboard?.writeText(window.location.href); toast({ title: t("share_link_copied"), tone: "brand" }); }}
                    className="grid size-10 place-items-center rounded-full border border-line text-muted transition hover:text-ink" aria-label="Share"><Share2 className="size-4" /></button>
                </div>
                <VariantPicker product={product} variant={variant} onPick={setVariant} />
                <div>
                  <p className="mb-2 text-sm font-semibold">{t("description")}</p>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-muted" dir="auto">{locale === "ar" ? product.description_ar : product.description_en}</p>
                </div>
                {Object.keys(product.attributes).length > 0 && (
                  <div>
                    <p className="mb-2 text-sm font-semibold">{t("specifications")}</p>
                    <dl className="divide-y divide-line overflow-hidden rounded-2xl border border-line text-sm">
                      {Object.entries(product.attributes).map(([k, v]) => (
                        <div key={k} className="grid grid-cols-[40%_1fr] gap-3 px-4 py-2.5 odd:bg-surface-2/50"><dt className="text-muted">{k}</dt><dd className="font-medium" dir="auto">{v}</dd></div>
                      ))}
                    </dl>
                  </div>
                )}
              </div>
              <div className="space-y-4 lg:sticky lg:top-40 lg:self-start">
                <BuyBox product={product} variant={variant} />
                <SellerCard product={product} />
              </div>
            </div>

            <div className="mt-14 space-y-14">
              <BoughtTogether product={product} variant={variant} />
              <ReviewsSection productId={product.id} />
              {similar && similar.length > 0 && <section><SectionTitle title={t("similar")} icon={<Sparkles className="size-5" />} /><ProductRail items={similar} /></section>}
              {storeMore && storeMore.items.filter((p) => p.id !== product.id).length > 0 && (
                <section>
                  <SectionTitle title={t("more_from_store")} subtitle={name(product.store, locale)} icon={<StoreIcon className="size-5" />} />
                  <ProductRail items={storeMore.items.filter((p) => p.id !== product.id)} />
                </section>
              )}
            </div>
          </>
        )}
      </div>
    </SiteLayout>
  );
}

