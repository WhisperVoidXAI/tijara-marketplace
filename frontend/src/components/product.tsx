"use client";

import Link from "next/link";
import { useRef } from "react";
import { ChevronLeft, ChevronRight, Heart, Plus, Star, Truck } from "lucide-react";
import { useCart, useLive, useLocale } from "@/lib/providers";
import type { ProductCard as Product } from "@/lib/types";
import { useWishlist } from "@/lib/use-wishlist";
import { cn, money, name, num, thumb, title } from "@/lib/utils";
import { Skeleton } from "./ui";

export function Stars({ value, size = "sm", className }: { value: number; size?: "xs" | "sm" | "md" | "lg"; className?: string }) {
  const dims = { xs: "size-3", sm: "size-3.5", md: "size-4", lg: "size-5" }[size];
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} aria-label={`${value.toFixed(1)} / 5`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - i + 1));
        return (
          <span key={i} className={cn("relative inline-block", dims)}>
            <Star className={cn("absolute inset-0 text-amber-400/25", dims)} fill="currentColor" strokeWidth={0} />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star className={cn("text-amber-400", dims)} fill="currentColor" strokeWidth={0} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

export function Price({ value, compare, size = "md", className }: { value: number; compare?: number | null; size?: "sm" | "md" | "lg" | "xl"; className?: string }) {
  const { locale } = useLocale();
  const text = { sm: "text-sm", md: "text-base", lg: "text-xl", xl: "text-3xl" }[size];
  return (
    <span className={cn("flex flex-wrap items-baseline gap-x-2", className)}>
      <span className={cn("font-bold tracking-tight text-ink", text)}>{money(value, locale)}</span>
      {compare != null && compare > value && <span className="text-xs text-muted line-through">{money(compare, locale)}</span>}
    </span>
  );
}

export function WishButton({ productId, className }: { productId: number; className?: string }) {
  const { ids, toggle } = useWishlist();
  const { t } = useLocale();
  const saved = ids.has(productId);
  return (
    <button
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); void toggle(productId); }}
      className={cn("grid size-9 place-items-center rounded-full bg-white/90 text-slate-700 shadow-sm backdrop-blur transition hover:scale-110 dark:bg-slate-900/80 dark:text-slate-200", className)}
      aria-label={t("wishlist")} aria-pressed={saved}
    >
      <Heart className={cn("size-4 transition", saved && "fill-coral-500 text-coral-500")} />
    </button>
  );
}

export function ProductCard({ product: p, className }: { product: Product; className?: string }) {
  const { t, locale } = useLocale();
  const cart = useCart();
  const { toast } = useLive();
  const quickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!p.default_variant_id) return;
    cart.add(p.default_variant_id, 1);
    toast({ title: t("added_to_cart"), body: title(p, locale), tone: "green", link: "/cart" });
  };
  return (
    <Link href={`/product/${p.id}`} className={cn("group relative flex flex-col overflow-hidden rounded-3xl border border-line bg-surface transition duration-300 hover:-translate-y-1 hover:shadow-lift", className)}>
      <div className="relative aspect-square overflow-hidden bg-surface-2">
        {p.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb(p.image, 480)} alt={title(p, locale)} loading="lazy" className={cn("absolute inset-0 size-full object-cover transition duration-500 group-hover:scale-105", p.image_alt && "group-hover:opacity-0")} />
        )}
        {p.image_alt && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb(p.image_alt, 480)} alt="" loading="lazy" className="absolute inset-0 size-full object-cover opacity-0 transition duration-500 group-hover:scale-105 group-hover:opacity-100" />
        )}
        <div className="absolute start-3 top-3 flex flex-col items-start gap-1.5">
          {p.discount_pct ? <span className="rounded-full bg-coral-500 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">-{p.discount_pct}%</span> : null}
          {!p.in_stock && <span className="rounded-full bg-slate-900/80 px-2.5 py-1 text-[11px] font-semibold text-white">{t("out_of_stock")}</span>}
          {p.in_stock && p.low_stock && <span className="rounded-full bg-amber-400 px-2.5 py-1 text-[11px] font-semibold text-slate-900">{t("only_left")}</span>}
        </div>
        <WishButton productId={p.id} className="absolute end-3 top-3 opacity-90" />
        {p.in_stock && (
          <button onClick={quickAdd} aria-label={t("add_to_cart")}
            className="absolute bottom-3 end-3 grid size-10 translate-y-2 place-items-center rounded-full bg-brand-600 text-white opacity-0 shadow-glow transition duration-300 hover:bg-brand-700 group-hover:translate-y-0 group-hover:opacity-100 focus:translate-y-0 focus:opacity-100">
            <Plus className="size-5" />
          </button>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-brand-600 dark:text-brand-300">{p.brand}</p>
        <h3 className="line-clamp-2 min-h-[2.6em] text-sm font-medium leading-snug text-ink">{title(p, locale)}</h3>
        <div className="flex items-center gap-1.5 text-xs text-muted">
          {p.rating_count > 0 ? (
            <>
              <Stars value={p.rating_avg} size="xs" />
              <span className="font-medium text-ink">{num(p.rating_avg, locale, 1)}</span>
              <span>({num(p.rating_count, locale)})</span>
            </>
          ) : <span>{name(p.store, locale)}</span>}
        </div>
        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          <Price value={p.price} compare={p.compare_at} />
          {p.free_shipping && <span className="flex shrink-0 items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400"><Truck className="size-3.5" />{t("free")}</span>}
        </div>
      </div>
    </Link>
  );
}

export function CardSkeleton() {
  return (
    <div className="overflow-hidden rounded-3xl border border-line bg-surface">
      <Skeleton className="aspect-square rounded-none" />
      <div className="space-y-2 p-4"><Skeleton className="h-3 w-16" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-24" /></div>
    </div>
  );
}

export function ProductGrid({ items, loading, cols = "lg:grid-cols-4 xl:grid-cols-5" }: { items: Product[] | null | undefined; loading?: boolean; cols?: string }) {
  return (
    <div className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4", cols)}>
      {loading || !items ? Array.from({ length: 10 }, (_, i) => <CardSkeleton key={i} />) : items.map((p) => <ProductCard key={p.id} product={p} />)}
    </div>
  );
}

/** A horizontally scrolling shelf with arrow buttons; arrows follow the reading direction. */
export function ProductRail({ items, loading }: { items: Product[] | null | undefined; loading?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const { dir } = useLocale();
  const scroll = (sign: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ left: sign * (dir === "rtl" ? -1 : 1) * el.clientWidth * 0.85, behavior: "smooth" });
  };
  return (
    <div className="group/rail relative">
      <div ref={ref} className="scrollbar-none -mx-1 flex snap-x gap-4 overflow-x-auto scroll-smooth px-1 pb-2">
        {(loading || !items ? Array.from({ length: 6 }, () => null) : items).map((p, i) => (
          <div key={p ? p.id : i} className="w-[46%] shrink-0 snap-start sm:w-[31%] lg:w-[23%] xl:w-[18.6%]">
            {p ? <ProductCard product={p} className="h-full" /> : <CardSkeleton />}
          </div>
        ))}
      </div>
      {[-1, 1].map((s) => (
        <button key={s} onClick={() => scroll(s as 1 | -1)} aria-label={s < 0 ? "Previous" : "Next"}
          className={cn("absolute top-[38%] z-10 hidden size-11 place-items-center rounded-full border border-line bg-surface text-ink shadow-lift transition hover:scale-105 md:grid md:opacity-0 md:group-hover/rail:opacity-100",
            s < 0 ? "-start-4" : "-end-4")}>
          {s < 0 ? <ChevronLeft className="flip-rtl size-5" /> : <ChevronRight className="flip-rtl size-5" />}
        </button>
      ))}
    </div>
  );
}

export function SectionTitle({ title: heading, subtitle, action, icon }: { title: string; subtitle?: string; action?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="flex items-center gap-3">
        {icon && <div className="grid size-10 place-items-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">{icon}</div>}
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight text-ink sm:text-2xl">{heading}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}
