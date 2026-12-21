"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight, Boxes, CircleDollarSign, Heart, MessageSquareWarning, Package, PackageCheck, Receipt, RotateCcw, ShieldAlert,
  ShoppingCart, Sparkles, Store as StoreIcon, TrendingDown, TrendingUp, Truck, Users, Wallet,
} from "lucide-react";
import { Donut, HBars, PALETTE, RevenueChart } from "@/components/charts";
import { ProductRail } from "@/components/product";
import { Badge, Card, CardHeader, PageHeader, Segmented, Skeleton, StatCard } from "@/components/ui";
import { fill } from "@/lib/i18n-dict";
import { useAuth, useLocale } from "@/lib/providers";
import { FS_TONE, fsKey, pmKey } from "@/lib/status";
import type { Balance, Category, Order, ProductCard, Store } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { cn, day, money, name, num, pct, thumb } from "@/lib/utils";

function Change({ value }: { value: number | null | undefined }) {
  const { locale, t } = useLocale();
  if (value == null) return <span className="text-muted">{t("vs_prev")}</span>;
  const up = value >= 0;
  return (
    <span className={cn("inline-flex items-center gap-1 font-semibold", up ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")}>
      {up ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}{pct(value, locale, 1, true)}
      <span className="font-normal text-muted">{t("vs_prev")}</span>
    </span>
  );
}

function Periods({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const { t, locale } = useLocale();
  return (
    <Segmented value={String(value)} onChange={(v) => onChange(Number(v))}
      options={[7, 30, 90].map((d) => ({ value: String(d), label: fill(t("last_days"), num(d, locale)) }))} />
  );
}

function TodoRow({ href, icon: Icon, label, count, tone }: { href: string; icon: React.ComponentType<{ className?: string }>; label: string; count: number; tone: string }) {
  const { locale } = useLocale();
  return (
    <Link href={href} className="group flex items-center gap-3 rounded-2xl px-3 py-2.5 transition hover:bg-surface-2">
      <div className={cn("grid size-9 place-items-center rounded-xl", tone)}><Icon className="size-4" /></div>
      <span className="flex-1 text-sm">{label}</span>
      <span className={cn("min-w-8 rounded-full px-2 py-0.5 text-center text-sm font-bold tabular-nums", count ? "bg-ink text-bg" : "bg-surface-2 text-muted")}>{num(count, locale)}</span>
      <ArrowRight className="flip-rtl size-4 text-muted opacity-0 transition group-hover:opacity-100" />
    </Link>
  );
}

// ── Vendor ────────────────────────────────────────────────────────────

interface VendorDash {
  store: Store; days: number;
  kpis: { revenue: number; net: number; orders: number; units: number; aov: number; changes: Record<string, number | null> };
  series: { date: string; revenue: number; orders: number }[];
  top_products: { product_id: number; title: string; units: number; revenue: number; image: string | null }[];
  status_counts: Record<string, number>; conversion: number; rating: number; reviews: number;
  todo: { to_accept: number; to_ship: number; returns: number; low_ratings: number; stock_alerts: number };
  balance: Balance;
}

function VendorHome() {
  const { t, locale } = useLocale();
  const [days, setDays] = useState(30);
  const { data } = useApi<VendorDash>(`/api/vendor/dashboard?days=${days}`);
  if (!data) return <div className="space-y-6"><Skeleton className="h-12 w-72" /><div className="grid gap-4 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-32" />)}</div><Skeleton className="h-80" /></div>;
  const k = data.kpis;
  const statuses = Object.entries(data.status_counts).filter(([, n]) => n > 0);
  return (
    <div className="space-y-6">
      <PageHeader title={name(data.store, locale)} subtitle={t("vendor_dash_sub")} action={<Periods value={days} onChange={setDays} />} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={t("revenue")} value={money(k.revenue, locale)} icon={<CircleDollarSign className="size-5" />} hint={<Change value={k.changes.revenue} />} />
        <StatCard label={t("net_earnings")} value={money(k.net, locale)} icon={<Wallet className="size-5" />} tone="green" hint={<Change value={k.changes.net} />} />
        <StatCard label={t("orders")} value={num(k.orders, locale)} icon={<Receipt className="size-5" />} tone="amber" hint={<Change value={k.changes.orders} />} />
        <StatCard label={t("aov")} value={money(k.aov, locale)} icon={<ShoppingCart className="size-5" />} tone="rose" hint={<Change value={k.changes.aov} />} />
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <CardHeader title={t("revenue_trend")} subtitle={`${num(k.units, locale)} ${t("units")} · ${t("conversion")} ${pct(data.conversion, locale, 2)}`} />
          <div className="h-72 p-4 sm:p-6"><RevenueChart data={data.series} series={[{ key: "revenue", label: t("revenue"), color: "#7c3aed" }]} /></div>
        </Card>
        <Card className="p-3">
          <p className="px-3 pb-1 pt-3 font-semibold">{t("todo")}</p>
          <TodoRow href="/app/orders?status=pending" icon={Receipt} label={t("todo_accept")} count={data.todo.to_accept} tone="bg-sky-50 text-sky-600 dark:bg-sky-500/15" />
          <TodoRow href="/app/orders?status=processing" icon={Truck} label={t("todo_ship")} count={data.todo.to_ship} tone="bg-violet-50 text-violet-600 dark:bg-violet-500/15" />
          <TodoRow href="/app/returns" icon={RotateCcw} label={t("todo_returns")} count={data.todo.returns} tone="bg-amber-50 text-amber-600 dark:bg-amber-500/15" />
          <TodoRow href="/app/reviews" icon={MessageSquareWarning} label={t("todo_reviews")} count={data.todo.low_ratings} tone="bg-rose-50 text-rose-600 dark:bg-rose-500/15" />
          <TodoRow href="/app/inventory" icon={Boxes} label={t("todo_stock")} count={data.todo.stock_alerts} tone="bg-coral-50 text-coral-600 dark:bg-coral-500/15" />
          <div className="m-3 rounded-2xl bg-gradient-to-br from-brand-600 to-fuchsia-600 p-4 text-white">
            <p className="text-xs text-white/70">{t("available")}</p>
            <p className="font-display text-2xl font-extrabold">{money(data.balance.available, locale)}</p>
            <p className="mt-1 text-xs text-white/70">{t("pending_clearance")}: {money(data.balance.pending, locale)} · {t("in_transit")}: {money(data.balance.in_transit, locale)}</p>
            <Link href="/app/payouts" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold hover:underline">{t("nav_payouts")}<ArrowRight className="flip-rtl size-4" /></Link>
          </div>
        </Card>
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <CardHeader title={t("top_products")} />
          <ul className="divide-y divide-line p-2 sm:p-4">
            {data.top_products.map((p, i) => (
              <li key={p.product_id} className="flex items-center gap-4 px-2 py-3">
                <span className="w-5 text-center font-display text-lg font-extrabold text-muted">{num(i + 1, locale)}</span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.image && <img src={thumb(p.image, 96)} alt="" className="size-12 rounded-xl object-cover" />}
                <Link href={`/product/${p.product_id}`} className="min-w-0 flex-1 truncate text-sm font-medium hover:text-brand-600">{p.title}</Link>
                <span className="text-sm text-muted">{num(p.units, locale)} {t("units")}</span>
                <span className="w-24 text-end font-semibold tabular-nums">{money(p.revenue, locale)}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader title={t("status")} subtitle={`${t("store_rating_short")}: ${num(data.rating, locale, 1)}★ · ${num(data.reviews, locale)} ${t("reviews")}`} />
          <div className="h-48 p-4"><Donut data={statuses.map(([s, n]) => ({ name: t(fsKey(s)), value: n }))} center={<div><p className="font-display text-2xl font-extrabold">{num(statuses.reduce((a, [, n]) => a + n, 0), locale)}</p><p className="text-xs text-muted">{t("orders")}</p></div>} /></div>
          <ul className="grid grid-cols-2 gap-2 px-6 pb-6 text-xs">
            {statuses.map(([s, n], i) => <li key={s} className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: PALETTE[i % PALETTE.length] }} />{t(fsKey(s))}<span className="ms-auto font-semibold">{num(n, locale)}</span></li>)}
          </ul>
        </Card>
      </div>
    </div>
  );
}

// ── Admin ─────────────────────────────────────────────────────────────

interface AdminDash {
  days: number;
  kpis: { gmv: number; take: number; orders: number; aov: number; buyers: number; take_rate: number; changes: Record<string, number | null> };
  series: { date: string; gmv: number; take: number; orders: number }[];
  categories: (Category & { gmv: number })[];
  top_stores: { id: number; name_en: string; name_ar: string; color: string; gmv: number; orders: number }[];
  payment_methods: Record<string, number>;
  cities: [string, number][];
  todo: { held_orders: number; pending_stores: number; payout_requests: number };
  totals: { customers: number; stores: number; products: number };
}

function AdminHome() {
  const { t, locale } = useLocale();
  const [days, setDays] = useState(30);
  const { data } = useApi<AdminDash>(`/api/admin/dashboard?days=${days}`);
  if (!data) return <div className="space-y-6"><Skeleton className="h-12 w-72" /><div className="grid gap-4 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-32" />)}</div><Skeleton className="h-80" /></div>;
  const k = data.kpis;
  const methods = Object.entries(data.payment_methods);
  return (
    <div className="space-y-6">
      <PageHeader title={t("nav_overview")} subtitle={t("admin_dash_sub")} action={<Periods value={days} onChange={setDays} />} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={t("gmv")} value={money(k.gmv, locale)} icon={<CircleDollarSign className="size-5" />} hint={<Change value={k.changes.gmv} />} />
        <StatCard label={t("take")} value={money(k.take, locale)} icon={<Wallet className="size-5" />} tone="green" hint={<span className="text-muted">{t("take_rate")} {pct(k.take_rate, locale)}</span>} />
        <StatCard label={t("orders")} value={num(k.orders, locale)} icon={<Receipt className="size-5" />} tone="amber" hint={<Change value={k.changes.orders} />} />
        <StatCard label={t("buyers")} value={num(k.buyers, locale)} icon={<Users className="size-5" />} tone="rose" hint={<Change value={k.changes.buyers} />} />
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <CardHeader title={t("gmv_trend")} subtitle={`${t("aov")}: ${money(k.aov, locale)}`} />
          <div className="h-72 p-4 sm:p-6"><RevenueChart data={data.series} series={[{ key: "gmv", label: t("gmv"), color: "#7c3aed" }, { key: "take", label: t("take"), color: "#ff6b57" }]} /></div>
        </Card>
        <Card className="p-3">
          <p className="px-3 pb-1 pt-3 font-semibold">{t("todo")}</p>
          <TodoRow href="/app/risk" icon={ShieldAlert} label={t("held_orders")} count={data.todo.held_orders} tone="bg-rose-50 text-rose-600 dark:bg-rose-500/15" />
          <TodoRow href="/app/stores" icon={StoreIcon} label={t("pending_stores")} count={data.todo.pending_stores} tone="bg-amber-50 text-amber-600 dark:bg-amber-500/15" />
          <TodoRow href="/app/payouts" icon={Wallet} label={t("payout_requests")} count={data.todo.payout_requests} tone="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15" />
          <dl className="m-3 grid grid-cols-3 gap-2 text-center">
            {([["customers", "role_label_customer", Users], ["stores", "stores_word", StoreIcon], ["products", "nav_products", Package]] as const).map(([key, label, Icon]) => (
              <div key={key} className="rounded-2xl bg-surface-2 p-3"><Icon className="mx-auto size-4 text-brand-500" /><dd className="mt-1 font-bold">{num(data.totals[key], locale)}</dd><dt className="text-[11px] text-muted">{t(label)}</dt></div>
            ))}
          </dl>
        </Card>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader title={t("by_category")} />
          <div className="p-6"><HBars data={data.categories.map((c) => ({ name: name(c, locale), value: c.gmv }))} format={(v) => money(v, locale, { compact: true })} /></div>
        </Card>
        <Card>
          <CardHeader title={t("top_stores")} />
          <div className="p-6"><HBars data={data.top_stores.map((s) => ({ name: name(s, locale), value: s.gmv, color: s.color }))} format={(v) => money(v, locale, { compact: true })} /></div>
        </Card>
        <Card>
          <CardHeader title={t("payment_mix")} />
          <div className="h-44 p-4"><Donut data={methods.map(([m, n]) => ({ name: t(pmKey(m)), value: n }))} center={<p className="font-display text-xl font-extrabold">{num(k.orders, locale)}</p>} /></div>
          <ul className="space-y-1.5 px-6 text-sm">
            {methods.map(([m, n], i) => <li key={m} className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: PALETTE[i] }} />{t(pmKey(m))}<span className="ms-auto font-semibold">{pct((n / Math.max(1, k.orders)) * 100, locale, 0)}</span></li>)}
          </ul>
          <p className="mt-5 border-t border-line px-6 pt-4 text-sm font-semibold">{t("top_cities")}</p>
          <ul className="space-y-1 px-6 pb-6 pt-2 text-sm">
            {data.cities.map(([c, n]) => <li key={c} className="flex justify-between"><span>{c}</span><span className="text-muted">{num(n, locale)}</span></li>)}
          </ul>
        </Card>
      </div>
    </div>
  );
}

// ── Customer ──────────────────────────────────────────────────────────

function CustomerHome() {
  const { t, locale } = useLocale();
  const { user } = useAuth();
  const { data: orders } = useApi<{ items: Order[]; total: number }>("/api/orders?size=50");
  const { data: wish } = useApi<ProductCard[]>("/api/wishlist");
  const { data: recs } = useApi<{ items: ProductCard[] }>("/api/recommendations?limit=14");
  const live = orders?.items.filter((o) => !["delivered", "cancelled"].includes(o.status)).length ?? 0;
  const spent = orders?.items.reduce((a, o) => a + o.total - o.refunded, 0) ?? 0;
  return (
    <div className="space-y-8">
      <PageHeader title={`${t("hello")}, ${user?.name.split(" ")[0]}`} subtitle={t("customer_home_sub")} />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label={t("orders_count")} value={num(orders?.total ?? 0, locale)} icon={<Receipt className="size-5" />} />
        <StatCard label={t("in_progress")} value={num(live, locale)} icon={<Truck className="size-5" />} tone="amber" />
        <StatCard label={t("total_spent")} value={money(spent, locale)} icon={<PackageCheck className="size-5" />} tone="green" />
      </div>
      <Card>
        <CardHeader title={t("recent_orders")} action={<Link href="/app/orders" className="text-sm font-semibold text-brand-600 hover:underline dark:text-brand-300">{t("view_all")}</Link>} />
        <ul className="divide-y divide-line p-2 sm:p-4">
          {(orders?.items ?? []).slice(0, 4).map((o) => (
            <li key={o.id}>
              <Link href={`/app/orders/${o.id}`} className="flex items-center gap-4 rounded-2xl px-2 py-3 transition hover:bg-surface-2">
                <div className="flex -space-x-3 rtl:space-x-reverse">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {o.images.slice(0, 3).map((img, i) => img && <img key={i} src={thumb(img, 96)} alt="" className="size-11 rounded-xl border-2 border-surface object-cover" />)}
                </div>
                <div className="min-w-0 flex-1"><p className="font-mono text-sm font-semibold">{o.number}</p><p className="text-xs text-muted">{day(o.created_at, locale)} · {num(o.items_count, locale)} {t("items")}</p></div>
                <Badge tone={FS_TONE[o.status]}>{t(fsKey(o.status))}</Badge>
                <span className="hidden w-24 text-end font-semibold sm:block">{money(o.total, locale)}</span>
              </Link>
            </li>
          ))}
          {orders && orders.items.length === 0 && <li className="p-6 text-center text-sm text-muted">{t("no_orders")}</li>}
        </ul>
      </Card>
      {wish && wish.length > 0 && (
        <section>
          <div className="mb-4 flex items-center justify-between"><h2 className="flex items-center gap-2 font-display text-xl font-bold"><Heart className="size-5 text-coral-500" />{t("saved_items")}</h2><Link href="/app/wishlist" className="text-sm font-semibold text-brand-600 hover:underline dark:text-brand-300">{t("view_all")}</Link></div>
          <ProductRail items={wish} />
        </section>
      )}
      {recs && (
        <section>
          <h2 className="mb-4 flex items-center gap-2 font-display text-xl font-bold"><Sparkles className="size-5 text-brand-500" />{t("for_you")}</h2>
          <ProductRail items={recs.items} />
        </section>
      )}
    </div>
  );
}

export default function Overview() {
  const { user } = useAuth();
  if (!user) return null;
  return user.role === "vendor" ? <VendorHome /> : user.role === "admin" ? <AdminHome /> : <CustomerHome />;
}

