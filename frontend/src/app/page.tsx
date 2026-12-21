"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, BadgePercent, Clock, CreditCard, Flame, RotateCcw, Sparkles, Star, Store as StoreIcon, TrendingUp, Truck, Wand2 } from "lucide-react";
import { SiteLayout } from "@/components/site";
import { CATEGORY_TINT, CategoryIcon } from "@/components/icons";
import { ProductRail, SectionTitle } from "@/components/product";
import { StoreTile } from "@/components/store-tile";
import { Button } from "@/components/ui";
import { useAuth, useLocale } from "@/lib/providers";
import type { Category, ProductCard, Store } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { cn, name, num, thumb } from "@/lib/utils";

interface Home {
  categories: (Category & { count?: number })[];
  deals: ProductCard[]; bestsellers: ProductCard[]; top_rated: ProductCard[]; new_arrivals: ProductCard[]; trending: ProductCard[];
  stores: Store[];
  stats: { products: number; stores: number; brands: number; orders: number };
}

const CATEGORY_PHOTO: Record<string, string> = {
  electronics: "https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=600&q=70",
  fashion: "https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=600&q=70",
  home: "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=600&q=70",
  beauty: "https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=600&q=70",
  sports: "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=600&q=70",
  kids: "https://images.unsplash.com/photo-1545558014-8692077e9b5c?auto=format&fit=crop&w=600&q=70",
  grocery: "https://images.unsplash.com/photo-1447933601403-0c6688de566e?auto=format&fit=crop&w=600&q=70",
  books: "https://images.unsplash.com/photo-1531346878377-a5be20888e57?auto=format&fit=crop&w=600&q=70",
};

const HERO_TRIES = { en: ["oud perfume", "running shoes under 60", "4 star laptop"], ar: ["عطر عود", "حذاء جري أقل من 60", "لابتوب 4 نجوم"] };

function Countdown() {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const end = new Date(now);
      end.setHours(23, 59, 59, 999);
      setLeft(Math.max(0, Math.floor((end.getTime() - now.getTime()) / 1000)));
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);
  if (left === null) return null;
  const parts = [Math.floor(left / 3600), Math.floor((left % 3600) / 60), left % 60].map((n) => String(n).padStart(2, "0"));
  return (
    <span dir="ltr" className="flex items-center gap-1 font-mono text-sm font-bold tabular-nums">
      {parts.map((p, i) => <span key={i} className="flex items-center gap-1"><span className="rounded-lg bg-ink px-2 py-1 text-bg">{p}</span>{i < 2 && <span className="text-muted">:</span>}</span>)}
    </span>
  );
}

function Hero({ stats, picks }: { stats?: Home["stats"]; picks: ProductCard[] }) {
  const { t, locale } = useLocale();
  return (
    <section className="hero-mesh relative overflow-hidden">
      <div className="dot-grid absolute inset-0 opacity-60" />
      <div className="relative mx-auto grid max-w-[1440px] items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:py-20">
        <div className="animate-fade-up text-white">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold backdrop-blur">
            <BadgePercent className="size-4 text-coral-300" />{t("hero_kicker")}
          </span>
          <h1 className="mt-5 max-w-2xl font-display text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">{t("hero_title")}</h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-white/75 sm:text-lg">{t("hero_sub")}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button href="/search?on_sale=true&sort=discount" variant="accent" size="lg">{t("hero_cta")}<ArrowRight className="flip-rtl size-4" /></Button>
            <Link href="/stores" className="inline-flex h-12 items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-6 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"><StoreIcon className="size-4" />{t("hero_cta2")}</Link>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-2 text-sm text-white/70">
            <Wand2 className="size-4 text-coral-300" />{t("hero_try")}
            {HERO_TRIES[locale].map((q) => <Link key={q} href={`/search?q=${encodeURIComponent(q)}`} className="rounded-full bg-white/10 px-3 py-1 text-white/90 transition hover:bg-white/20">{q}</Link>)}
          </div>
          {stats && (
            <dl className="mt-10 grid max-w-xl grid-cols-2 gap-4 sm:grid-cols-4">
              {([["products", "stat_products"], ["stores", "stat_stores"], ["orders", "stat_orders"], ["brands", "stat_brands"]] as const).map(([k, label]) => (
                <div key={k}>
                  <dt className="sr-only">{t(label)}</dt>
                  <dd className="font-display text-2xl font-extrabold">{num(stats[k], locale)}{k === "orders" ? "+" : ""}</dd>
                  <p className="text-xs text-white/60">{t(label)}</p>
                </div>
              ))}
            </dl>
          )}
        </div>
        <div className="relative hidden h-[460px] lg:block">
          {picks.slice(0, 3).map((p, i) => (
            <Link key={p.id} href={`/product/${p.id}`}
              className={cn("absolute overflow-hidden rounded-[28px] border border-white/15 bg-white/10 shadow-2xl backdrop-blur transition duration-500 hover:z-10 hover:scale-[1.03]",
                i === 0 && "start-[18%] top-0 h-[300px] w-[260px] rotate-[-4deg]",
                i === 1 && "end-0 top-[90px] h-[260px] w-[220px] rotate-[5deg]",
                i === 2 && "bottom-0 start-0 h-[230px] w-[210px] rotate-[3deg]")}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {p.image && <img src={thumb(p.image, 520)} alt="" className="size-full object-cover" />}
              <div className="absolute inset-x-3 bottom-3 rounded-2xl bg-white/90 p-3 text-slate-900 backdrop-blur dark:bg-slate-900/85 dark:text-white">
                <p className="truncate text-xs font-semibold">{locale === "ar" ? p.title_ar : p.title_en}</p>
                <div className="mt-1 flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1"><Star className="size-3 fill-amber-400 text-amber-400" />{num(p.rating_avg, locale, 1)}</span>
                  {p.discount_pct ? <span className="rounded-full bg-coral-500 px-2 py-0.5 font-bold text-white">-{p.discount_pct}%</span> : null}
                </div>
              </div>
            </Link>
          ))}
          <div className="absolute end-[8%] top-0 flex items-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-xl">
            <Sparkles className="size-4 text-brand-600" />AI
          </div>
        </div>
      </div>
    </section>
  );
}

function Features() {
  const { t } = useLocale();
  const items = [
    { icon: Wand2, title: t("feat_ai_title"), body: t("feat_ai_body"), tint: "bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300" },
    { icon: Truck, title: t("feat_ship_title"), body: t("feat_ship_body"), tint: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300" },
    { icon: CreditCard, title: t("feat_pay_title"), body: t("feat_pay_body"), tint: "bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300" },
    { icon: RotateCcw, title: t("feat_return_title"), body: t("feat_return_body"), tint: "bg-coral-50 text-coral-600 dark:bg-coral-500/15 dark:text-coral-300" },
  ];
  return (
    <div className="mx-auto -mt-8 grid max-w-[1440px] grid-cols-1 gap-3 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
      {items.map(({ icon: Icon, title, body, tint }) => (
        <div key={title} className="relative flex gap-4 rounded-3xl border border-line bg-surface p-5 shadow-soft">
          <div className={cn("grid size-11 shrink-0 place-items-center rounded-2xl", tint)}><Icon className="size-5" /></div>
          <div><p className="font-semibold">{title}</p><p className="mt-1 text-sm leading-relaxed text-muted">{body}</p></div>
        </div>
      ))}
    </div>
  );
}

export default function HomePage() {
  const { t, locale } = useLocale();
  const { user } = useAuth();
  const { data } = useApi<Home>("/api/home");
  const { data: recs } = useApi<{ personal: boolean; items: ProductCard[] }>(user?.role === "customer" ? "/api/recommendations?limit=14" : null);
  const loading = !data;
  return (
    <SiteLayout>
      <Hero stats={data?.stats} picks={data?.deals ?? []} />
      <Features />

      <div className="mx-auto max-w-[1440px] space-y-16 px-4 pt-14 sm:px-6">
        <section>
          <SectionTitle title={t("shop_by_category")} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
            {(data?.categories ?? Array.from({ length: 8 }, () => null)).map((c, i) => c ? (
              <Link key={c.id} href={`/search?category=${c.slug}`} className="group relative aspect-[4/5] overflow-hidden rounded-3xl bg-surface-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={CATEGORY_PHOTO[c.slug]} alt="" loading="lazy" className="absolute inset-0 size-full object-cover transition duration-500 group-hover:scale-110" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                <div className="absolute inset-x-3 bottom-3 text-white">
                  <div className={cn("mb-2 grid size-9 place-items-center rounded-xl bg-gradient-to-br shadow-lg", CATEGORY_TINT[c.slug])}><CategoryIcon name={c.icon} className="size-4" /></div>
                  <p className="text-sm font-semibold leading-tight">{name(c, locale)}</p>
                </div>
              </Link>
            ) : <div key={i} className="skeleton aspect-[4/5] rounded-3xl" />)}
          </div>
        </section>

        <section className="rounded-[32px] border border-coral-200/70 bg-gradient-to-br from-coral-50 via-surface to-brand-50 p-5 sm:p-8 dark:border-coral-500/20 dark:from-coral-500/10 dark:via-surface dark:to-brand-500/10">
          <SectionTitle title={t("deals_title")} subtitle={t("deals_sub")} icon={<Flame className="size-5 text-coral-500" />}
            action={<div className="flex items-center gap-3"><span className="flex items-center gap-1.5 text-sm text-muted"><Clock className="size-4" />{t("ends_in")}</span><Countdown /></div>} />
          <ProductRail items={data?.deals} loading={loading} />
        </section>

        {recs?.personal && (
          <section>
            <SectionTitle title={t("for_you")} subtitle={t("for_you_sub")} icon={<Sparkles className="size-5" />} />
            <ProductRail items={recs.items} />
          </section>
        )}

        <section>
          <SectionTitle title={t("trending")} subtitle={t("trending_sub")} icon={<TrendingUp className="size-5" />}
            action={<Link href="/search?sort=popular" className="flex items-center gap-1 text-sm font-semibold text-brand-600 hover:underline dark:text-brand-300">{t("view_all")}<ArrowRight className="flip-rtl size-4" /></Link>} />
          <ProductRail items={data?.trending.length ? data.trending : data?.bestsellers} loading={loading} />
        </section>

        <section className="relative overflow-hidden rounded-[32px] bg-brand-950 p-8 text-white sm:p-12">
          <div className="hero-mesh absolute inset-0 opacity-90" />
          <div className="dot-grid absolute inset-0" />
          <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-2xl">
              <p className="font-display text-2xl font-extrabold sm:text-3xl">{t("sell_banner_title")}</p>
              <p className="mt-3 text-white/75">{t("sell_banner_body")}</p>
            </div>
            <Button href="/sell" variant="accent" size="lg">{t("sell_banner_cta")}<ArrowRight className="flip-rtl size-4" /></Button>
          </div>
        </section>

        <section>
          <SectionTitle title={t("top_rated")} icon={<Star className="size-5" />}
            action={<Link href="/search?sort=rating" className="flex items-center gap-1 text-sm font-semibold text-brand-600 hover:underline dark:text-brand-300">{t("view_all")}<ArrowRight className="flip-rtl size-4" /></Link>} />
          <ProductRail items={data?.top_rated} loading={loading} />
        </section>

        <section>
          <SectionTitle title={t("top_stores")} subtitle={t("top_stores_sub")} icon={<StoreIcon className="size-5" />}
            action={<Link href="/stores" className="flex items-center gap-1 text-sm font-semibold text-brand-600 hover:underline dark:text-brand-300">{t("view_all")}<ArrowRight className="flip-rtl size-4" /></Link>} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(data?.stores ?? []).slice(0, 8).map((s) => <StoreTile key={s.id} store={s} />)}
          </div>
        </section>

        <section>
          <SectionTitle title={t("new_arrivals")} icon={<Sparkles className="size-5" />}
            action={<Link href="/search?sort=newest" className="flex items-center gap-1 text-sm font-semibold text-brand-600 hover:underline dark:text-brand-300">{t("view_all")}<ArrowRight className="flip-rtl size-4" /></Link>} />
          <ProductRail items={data?.new_arrivals} loading={loading} />
        </section>
      </div>
    </SiteLayout>
  );
}
