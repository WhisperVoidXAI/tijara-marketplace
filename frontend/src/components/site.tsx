"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import {
  BadgePercent, ChevronDown, CreditCard, Headphones, Heart, LayoutDashboard, LayoutGrid, LogOut, RotateCcw, Search,
  ShieldCheck, ShoppingBag, Store as StoreIcon, Truck, User as UserIcon,
} from "lucide-react";
import { usePagePath } from "@/lib/path";
import { api, qs } from "@/lib/api";
import { useAuth, useCart, useLocale } from "@/lib/providers";
import type { Category, Chip } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { cn, money, name, thumb, title } from "@/lib/utils";
import { NotificationBell, useOutside } from "./bell";
import { TopControls } from "./controls";
import { CategoryIcon } from "./icons";
import { Logo } from "./logo";
import { Avatar } from "./ui";

interface Suggest {
  products: { id: number; title_en: string; title_ar: string; price: number; image: string | null }[];
  categories: Category[];
  chips: Chip[];
}

const POPULAR = {
  en: ["wireless earbuds under 50", "running shoes", "oud perfume", "laptop", "coffee beans", "skincare on sale"],
  ar: ["سماعات لاسلكية أقل من 50", "حذاء جري", "عطر عود", "لابتوب", "قهوة", "عناية بالبشرة عليها خصم"],
};

function SearchBox({ className }: { className?: string }) {
  const { t, locale } = useLocale();
  const router = useRouter();
  const params = useSearchParams();
  const pathname = usePagePath();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<Suggest | null>(null);
  const close = useCallback(() => setOpen(false), []);
  const ref = useOutside<HTMLFormElement>(close);

  useEffect(() => {
    if (pathname === "/search") setQ(params.get("q") ?? "");
  }, [pathname, params]);

  useEffect(() => {
    if (!q.trim()) {
      setData(null);
      return;
    }
    const timer = setTimeout(() => {
      api<Suggest>(`/api/search/suggest${qs({ q })}`).then(setData).catch(() => setData(null));
    }, 160);
    return () => clearTimeout(timer);
  }, [q]);

  const go = (text: string) => {
    setOpen(false);
    router.push(`/search${qs({ q: text.trim() })}`);
  };

  return (
    <form ref={ref} className={cn("relative", className)} onSubmit={(e) => { e.preventDefault(); go(q); }}>
      <Search className="pointer-events-none absolute start-4 top-1/2 size-[18px] -translate-y-1/2 text-muted" />
      <input
        value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
        placeholder={t("search_placeholder")} aria-label={t("search")}
        className="h-12 w-full rounded-2xl border border-line bg-surface-2/70 ps-11 pe-28 text-sm text-ink outline-none transition placeholder:text-muted/80 focus:border-brand-400 focus:bg-surface focus:ring-4 focus:ring-brand-500/15"
      />
      <button type="submit" className="absolute end-1.5 top-1.5 h-9 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white transition hover:bg-brand-700">{t("search")}</button>
      {open && (
        <div className="absolute inset-x-0 top-14 z-50 animate-pop overflow-hidden rounded-2xl border border-line bg-surface shadow-lift">
          {!q.trim() && (
            <div className="p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{t("recent_searches")}</p>
              <div className="flex flex-wrap gap-2">
                {POPULAR[locale].map((s) => (
                  <button type="button" key={s} onClick={() => { setQ(s); go(s); }} className="rounded-full border border-line px-3 py-1.5 text-sm text-ink transition hover:border-brand-300 hover:bg-brand-50 dark:hover:bg-brand-500/10">{s}</button>
                ))}
              </div>
            </div>
          )}
          {q.trim() && data && (
            <div className="max-h-[70vh] overflow-y-auto">
              {data.chips.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3 text-xs">
                  <span className="font-medium text-muted">{t("understood")}:</span>
                  {data.chips.map((c) => <span key={c.key} className="rounded-full bg-brand-50 px-2.5 py-1 font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-200">{locale === "ar" ? c.label_ar : c.label_en}</span>)}
                </div>
              )}
              {data.categories.length > 0 && (
                <div className="border-b border-line p-2">
                  {data.categories.map((c) => (
                    <Link key={c.id} href={`/search?category=${c.slug}`} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm hover:bg-surface-2">
                      <LayoutGrid className="size-4 text-brand-500" /><span className="text-muted">{t("categories_word")}:</span><span className="font-medium">{name(c, locale)}</span>
                    </Link>
                  ))}
                </div>
              )}
              <ul className="p-2">
                {data.products.map((p) => (
                  <li key={p.id}>
                    <Link href={`/product/${p.id}`} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-surface-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {p.image && <img src={thumb(p.image, 96)} alt="" className="size-11 rounded-lg object-cover" />}
                      <span className="min-w-0 flex-1 truncate text-sm">{title(p, locale)}</span>
                      <span className="shrink-0 text-sm font-semibold">{money(p.price, locale)}</span>
                    </Link>
                  </li>
                ))}
                {data.products.length === 0 && <li className="px-3 py-4 text-center text-sm text-muted">{t("no_results")}</li>}
              </ul>
              <button type="submit" className="flex w-full items-center gap-2 border-t border-line px-5 py-3 text-sm font-medium text-brand-600 hover:bg-surface-2 dark:text-brand-300">
                <Search className="size-4" />{t("results_for")} “{q}”
              </button>
            </div>
          )}
        </div>
      )}
    </form>
  );
}

function AccountMenu() {
  const { user, logout } = useAuth();
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useOutside<HTMLDivElement>(close);
  if (!user) {
    return (
      <Link href="/login" className="flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-ink transition hover:bg-surface-2">
        <UserIcon className="size-5" /><span className="hidden sm:inline">{t("sign_in")}</span>
      </Link>
    );
  }
  const items = user.role === "customer"
    ? [{ href: "/app", label: t("account"), icon: LayoutDashboard }, { href: "/app/orders", label: t("my_orders"), icon: ShoppingBag }, { href: "/app/wishlist", label: t("wishlist"), icon: Heart }]
    : [{ href: "/app", label: user.role === "vendor" ? t("seller_center") : t("workspace"), icon: LayoutDashboard }];
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="flex h-10 items-center gap-2 rounded-xl ps-1.5 pe-2 transition hover:bg-surface-2" aria-label={t("account")}>
        <Avatar name={user.name} size="sm" />
        <span className="hidden max-w-[110px] truncate text-sm font-semibold lg:inline">{user.name.split(" ")[0]}</span>
        <ChevronDown className="hidden size-4 text-muted lg:block" />
      </button>
      {open && (
        <div className="absolute end-0 top-12 z-50 w-60 animate-pop overflow-hidden rounded-2xl border border-line bg-surface p-2 shadow-lift">
          <div className="px-3 py-2">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
          {items.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm hover:bg-surface-2"><Icon className="size-4 text-muted" />{label}</Link>
          ))}
          <button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"><LogOut className="size-4 rtl:rotate-180" />{t("sign_out")}</button>
        </div>
      )}
    </div>
  );
}

function CartButton() {
  const { count, bump } = useCart();
  const { t } = useLocale();
  const [pulse, setPulse] = useState(false);
  useEffect(() => {
    if (!bump) return;
    setPulse(true);
    const timer = setTimeout(() => setPulse(false), 450);
    return () => clearTimeout(timer);
  }, [bump]);
  return (
    <Link href="/cart" className={cn("relative flex h-10 items-center gap-2 rounded-xl bg-ink px-3.5 text-sm font-semibold text-bg transition hover:opacity-90", pulse && "scale-110")} aria-label={t("cart")}>
      <ShoppingBag className="size-[18px]" />
      <span className="hidden sm:inline">{t("cart")}</span>
      {count > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-coral-500 px-1.5 text-[11px] font-bold text-white">{count}</span>}
    </Link>
  );
}

export function SiteHeader() {
  const { t, locale } = useLocale();
  const { user } = useAuth();
  const { data: cats } = useApi<Category[]>("/api/categories");
  const pathname = usePagePath();
  const tops = useMemo(() => cats ?? [], [cats]);
  return (
    <header className="sticky top-0 z-40">
      <div className="bg-brand-950 text-white">
        <div className="mx-auto flex h-9 max-w-[1440px] items-center gap-4 px-4 text-xs sm:px-6">
          <p className="flex items-center gap-2 truncate text-white/80"><BadgePercent className="size-3.5 shrink-0 text-coral-300" /><span className="truncate">{t("hero_kicker")}</span></p>
          <div className="ms-auto flex items-center gap-1">
            <Link href="/sell" className="hidden items-center gap-1.5 rounded-lg px-2 py-1 font-medium text-white/80 transition hover:bg-white/10 hover:text-white sm:flex"><StoreIcon className="size-3.5" />{t("sell_on")}</Link>
            <TopControls light compact />
          </div>
        </div>
      </div>
      <div className="glass border-b border-line">
        <div className="mx-auto flex h-[72px] max-w-[1440px] items-center gap-3 px-4 sm:gap-5 sm:px-6">
          <Link href="/" className="shrink-0"><Logo label={t("brand")} /></Link>
          <Suspense fallback={<div className="hidden h-12 flex-1 md:block" />}><SearchBox className="hidden flex-1 md:block" /></Suspense>
          <div className="ms-auto flex items-center gap-1 sm:gap-2">
            <Link href={user ? "/app/wishlist" : "/login"} className="hidden size-10 place-items-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-ink sm:grid" aria-label={t("wishlist")}><Heart className="size-5" /></Link>
            {user && <NotificationBell />}
            <AccountMenu />
            <CartButton />
          </div>
        </div>
        <div className="px-4 pb-3 md:hidden"><Suspense><SearchBox /></Suspense></div>
        <nav className="mx-auto hidden max-w-[1440px] items-center gap-1 overflow-x-auto px-4 pb-2 scrollbar-none sm:px-6 md:flex">
          {tops.map((c) => (
            <Link key={c.id} href={`/search?category=${c.slug}`}
              className={cn("flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-muted transition hover:bg-surface-2 hover:text-ink",
                pathname === "/search" && "data-[active]:text-ink")}>
              <CategoryIcon name={c.icon} className="size-4" />{name(c, locale)}
            </Link>
          ))}
          <Link href="/search?on_sale=true&sort=discount" className="ms-auto flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-coral-600 transition hover:bg-coral-50 dark:text-coral-400 dark:hover:bg-coral-500/10">
            <BadgePercent className="size-4" />{t("deals_title")}
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const { t, locale } = useLocale();
  const { data: cats } = useApi<Category[]>("/api/categories");
  const perks = [
    { icon: Truck, label: t("feat_ship_title") },
    { icon: RotateCcw, label: t("footer_returns") },
    { icon: CreditCard, label: t("footer_secure") },
    { icon: Headphones, label: t("footer_support") },
  ];
  return (
    <footer className="mt-20 border-t border-line bg-surface">
      <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-4 border-b border-line px-4 py-6 sm:px-6 md:grid-cols-4">
        {perks.map(({ icon: Icon, label }) => (
          <div key={label} className="flex items-center gap-3 text-sm font-medium"><div className="grid size-10 place-items-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><Icon className="size-5" /></div>{label}</div>
        ))}
      </div>
      <div className="mx-auto grid max-w-[1440px] gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo label={t("brand")} />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">{t("footer_about")}</p>
          <p className="mt-4 flex items-center gap-2 text-xs text-muted"><ShieldCheck className="size-4 text-emerald-500" />{t("footer_demo")}</p>
        </div>
        <div>
          <p className="mb-3 text-sm font-semibold">{t("footer_shop")}</p>
          <ul className="space-y-2 text-sm text-muted">
            {(cats ?? []).slice(0, 6).map((c) => <li key={c.id}><Link className="hover:text-ink" href={`/search?category=${c.slug}`}>{name(c, locale)}</Link></li>)}
          </ul>
        </div>
        <div>
          <p className="mb-3 text-sm font-semibold">{t("footer_sell")}</p>
          <ul className="space-y-2 text-sm text-muted">
            <li><Link className="hover:text-ink" href="/sell">{t("sell_on")}</Link></li>
            <li><Link className="hover:text-ink" href="/login">{t("seller_center")}</Link></li>
            <li><Link className="hover:text-ink" href="/stores">{t("top_stores")}</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 text-sm font-semibold">{t("footer_help")}</p>
          <ul className="space-y-2 text-sm text-muted">
            <li>{t("footer_returns")}</li>
            <li>{t("feat_pay_body")}</li>
            <li>{t("footer_support")}</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line py-5 text-center text-xs text-muted">© 2026 {t("brand")} · {t("tagline")}</div>
    </footer>
  );
}

export function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
