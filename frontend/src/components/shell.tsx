"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertTriangle, BadgePercent, Boxes, Heart, LayoutDashboard, LogOut, Menu, MessageSquareText, Package, Receipt, RotateCcw,
  ScrollText, Settings, ShieldAlert, ShieldCheck, ShoppingBag, Store as StoreIcon, Tags, Users, Wallet, X,
} from "lucide-react";
import { usePagePath } from "@/lib/path";
import { useAuth, useLocale } from "@/lib/providers";
import type { DictKey } from "@/lib/i18n-dict";
import type { Role, Store } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { cn } from "@/lib/utils";
import { NotificationBell } from "./bell";
import { TopControls } from "./controls";
import { Logo } from "./logo";
import { Avatar } from "./ui";

interface NavItem { href: string; label: DictKey; icon: React.ComponentType<{ className?: string }> }
const NAV: Record<Role, { section: DictKey; items: NavItem[] }[]> = {
  customer: [
    { section: "nav_shop", items: [
      { href: "/app", label: "nav_overview", icon: LayoutDashboard },
      { href: "/app/orders", label: "nav_orders", icon: Receipt },
      { href: "/app/wishlist", label: "nav_wishlist", icon: Heart },
    ] },
  ],
  vendor: [
    { section: "nav_sell", items: [
      { href: "/app", label: "nav_overview", icon: LayoutDashboard },
      { href: "/app/orders", label: "nav_orders", icon: Receipt },
      { href: "/app/products", label: "nav_products", icon: Package },
      { href: "/app/inventory", label: "nav_inventory", icon: Boxes },
      { href: "/app/returns", label: "nav_returns", icon: RotateCcw },
      { href: "/app/reviews", label: "nav_reviews", icon: MessageSquareText },
      { href: "/app/coupons", label: "nav_coupons", icon: BadgePercent },
      { href: "/app/payouts", label: "nav_payouts", icon: Wallet },
      { href: "/app/settings", label: "nav_settings", icon: Settings },
    ] },
  ],
  admin: [
    { section: "nav_operations", items: [
      { href: "/app", label: "nav_overview", icon: LayoutDashboard },
      { href: "/app/risk", label: "nav_risk", icon: ShieldAlert },
      { href: "/app/stores", label: "nav_stores", icon: StoreIcon },
      { href: "/app/categories", label: "nav_categories", icon: Tags },
      { href: "/app/payouts", label: "nav_payouts", icon: Wallet },
      { href: "/app/coupons", label: "nav_coupons", icon: BadgePercent },
      { href: "/app/users", label: "nav_users", icon: Users },
      { href: "/app/audit", label: "nav_audit", icon: ScrollText },
    ] },
  ],
};
const roleKey: Record<Role, DictKey> = { admin: "role_label_admin", vendor: "role_label_vendor", customer: "role_label_customer" };

/** Pages each role may open; anything else bounces to the overview. */
export const ROLE_PAGES: Record<Role, string[]> = {
  customer: ["/app", "/app/orders", "/app/wishlist"],
  vendor: ["/app", "/app/orders", "/app/products", "/app/inventory", "/app/returns", "/app/reviews", "/app/coupons", "/app/payouts", "/app/settings"],
  admin: ["/app", "/app/risk", "/app/stores", "/app/categories", "/app/payouts", "/app/coupons", "/app/users", "/app/audit"],
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, ready, logout } = useAuth();
  const { t } = useLocale();
  const pathname = usePagePath();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { data: dash } = useApi<{ store: Store }>(user?.role === "vendor" ? "/api/vendor/dashboard?days=7" : null);

  useEffect(() => {
    if (ready && !user) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [ready, user, router, pathname]);
  useEffect(() => setOpen(false), [pathname]);

  if (!ready || !user) return <div className="grid min-h-screen place-items-center"><Logo className="animate-pulse" /></div>;
  const section = "/" + pathname.split("/").slice(1, 3).join("/");
  const allowed = ROLE_PAGES[user.role].includes(section);

  const sidebar = (
    <aside className="flex h-full flex-col gap-6 p-5">
      <Link href="/"><Logo label={t("brand")} /></Link>
      {user.role === "vendor" && dash?.store && (
        <div className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3">
          <div className="grid size-10 place-items-center rounded-xl font-display font-extrabold text-white" style={{ background: dash.store.color }}>{dash.store.name_en.slice(0, 1)}</div>
          <div className="min-w-0"><p className="truncate text-sm font-semibold">{dash.store.name_en}</p><p className="truncate text-xs text-muted">{t("seller_center")}</p></div>
        </div>
      )}
      <nav className="flex-1 space-y-6 overflow-y-auto scrollbar-none">
        {NAV[user.role].map((group) => (
          <div key={group.section}>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted/80">{t(group.section)}</p>
            <ul className="space-y-1">
              {group.items.map(({ href, label, icon: Icon }) => {
                const active = href === "/app" ? pathname === "/app" : pathname.startsWith(href);
                return (
                  <li key={href}>
                    <Link href={href} className={cn("group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                      active ? "bg-brand-600 text-white shadow-glow" : "text-muted hover:bg-surface-2 hover:text-ink")}>
                      <Icon className={cn("size-[18px]", active ? "text-white" : "text-muted group-hover:text-brand-500")} />{t(label)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <Link href="/" className="flex items-center gap-3 rounded-2xl bg-gradient-to-br from-brand-700 to-brand-950 p-4 text-white transition hover:opacity-95">
        <ShoppingBag className="size-5 text-coral-300" />
        <span className="text-sm font-semibold">{t("public_site")}</span>
      </Link>
      <div className="flex items-center gap-3 rounded-2xl border border-line p-3">
        <Avatar name={user.name} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{user.name}</p>
          <p className="flex items-center gap-1 truncate text-xs text-muted"><ShieldCheck className="size-3" />{t(roleKey[user.role])}</p>
        </div>
        <button onClick={logout} className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-rose-500" aria-label={t("sign_out")} title={t("sign_out")}>
          <LogOut className="size-4 rtl:rotate-180" />
        </button>
      </div>
    </aside>
  );

  return (
    <div className="min-h-screen">
      <div className="fixed inset-y-0 start-0 z-30 hidden w-72 border-e border-line bg-surface lg:block">{sidebar}</div>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 start-0 w-72 animate-fade-up bg-surface">
            <button className="absolute end-3 top-5 grid size-9 place-items-center rounded-xl text-muted" onClick={() => setOpen(false)} aria-label={t("close")}><X className="size-5" /></button>
            {sidebar}
          </div>
        </div>
      )}
      <div className="lg:ps-72">
        <header className="glass sticky top-0 z-20 border-b border-line">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-8">
            <button className="grid size-9 place-items-center rounded-xl text-muted hover:bg-surface-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Menu"><Menu className="size-5" /></button>
            <p className="truncate text-sm text-muted">{t("hello")}, <span className="font-semibold text-ink">{user.name.split(" ")[0]}</span></p>
            <div className="ms-auto flex items-center gap-1">
              <NotificationBell />
              <TopControls compact />
            </div>
          </div>
          {user.role === "vendor" && dash?.store.status === "pending" && (
            <p className="flex items-center gap-2 border-t border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800 sm:px-8 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200">
              <AlertTriangle className="size-4 shrink-0" />{t("store_pending_banner")}
            </p>
          )}
        </header>
        <main className="mx-auto max-w-[1440px] animate-fade-up px-4 py-8 sm:px-8">{allowed ? children : <Bounce />}</main>
      </div>
    </div>
  );
}

function Bounce() {
  const router = useRouter();
  useEffect(() => router.replace("/app"), [router]);
  return null;
}
