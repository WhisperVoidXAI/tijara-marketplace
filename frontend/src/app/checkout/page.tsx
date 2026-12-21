"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Banknote, CheckCircle2, CreditCard, Info, Lock, MapPin, ShieldAlert, Smartphone } from "lucide-react";
import { SiteLayout } from "@/components/site";
import { CouponBox, Totals } from "@/components/summary";
import { Button, Card, EmptyState, Field, Input, Select, Skeleton, Textarea } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { fill } from "@/lib/i18n-dict";
import { useAuth, useCart, useLocale } from "@/lib/providers";
import type { Address, Order, PaymentMethod } from "@/lib/types";
import { useQuote } from "@/lib/use-quote";
import { cn, money, name, num, thumb } from "@/lib/utils";

const CITIES: [string, string][] = [["Amman", "عمّان"], ["Irbid", "إربد"], ["Zarqa", "الزرقاء"], ["Aqaba", "العقبة"], ["Salt", "السلط"], ["Madaba", "مادبا"]];

function Success({ order }: { order: Order }) {
  const { t, locale } = useLocale();
  const held = order.status === "on_hold";
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center">
      <div className={cn("mx-auto grid size-20 place-items-center rounded-full", held ? "bg-amber-100 text-amber-600 dark:bg-amber-500/15" : "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15")}>
        {held ? <ShieldAlert className="size-10" /> : <CheckCircle2 className="size-10" />}
      </div>
      <h1 className="mt-6 font-display text-3xl font-extrabold">{t(held ? "order_held" : "order_placed")}</h1>
      <p className="mx-auto mt-3 max-w-lg text-muted">{t(held ? "order_held_sub" : "order_placed_sub")}</p>
      <Card className="mt-8 p-6 text-start">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <div><p className="text-xs text-muted">{t("order_number")}</p><p className="font-mono font-bold">{order.number}</p></div>
          <div className="text-end"><p className="text-xs text-muted">{t("total")}</p><p className="font-display text-xl font-extrabold">{money(order.total, locale)}</p></div>
        </div>
        <ul className="mt-4 space-y-3">
          {order.store_orders.map((so) => (
            <li key={so.id} className="flex items-center gap-3">
              <div className="flex -space-x-3 rtl:space-x-reverse">
                {so.items.slice(0, 3).map((i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={i.id} src={thumb(i.image, 96)} alt="" className="size-11 rounded-xl border-2 border-surface object-cover" />
                ))}
              </div>
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{name(so.store, locale)}</p><p className="text-xs text-muted">{t("parcel")} {so.number}</p></div>
              <span className="text-sm font-semibold">{money(so.total, locale)}</span>
            </li>
          ))}
        </ul>
      </Card>
      <div className="mt-8 flex justify-center gap-3">
        <Button href={`/app/orders/${order.id}`} size="lg">{t("track_order")}</Button>
        <Button href="/" variant="secondary" size="lg">{t("continue_shopping")}</Button>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  const { t, locale } = useLocale();
  const { user, ready } = useAuth();
  const cart = useCart();
  const { quote } = useQuote();
  const [address, setAddress] = useState<Address>({ name: "", phone: "", city: "Amman", area: "", street: "", notes: "" });
  const [method, setMethod] = useState<PaymentMethod>("card");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placed, setPlaced] = useState<Order | null>(null);

  useEffect(() => {
    if (user) setAddress((a) => ({ ...a, name: a.name || user.name, phone: a.phone || user.phone || "", city: user.city && CITIES.some(([c]) => c === user.city) ? user.city : a.city }));
  }, [user]);

  const place = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quote) return;
    setBusy(true);
    setError(null);
    try {
      const order = await api<Order>("/api/orders", { method: "POST", json: { items: cart.lines, coupon: quote.coupon ? cart.coupon : null, address, payment_method: method } });
      cart.clear();
      setPlaced(order);
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  if (placed) return <SiteLayout><Success order={placed} /></SiteLayout>;

  const methods: { id: PaymentMethod; icon: React.ComponentType<{ className?: string }>; label: string; note: string }[] = [
    { id: "card", icon: CreditCard, label: t("pay_card"), note: t("pay_card_note") },
    { id: "cliq", icon: Smartphone, label: t("pay_cliq"), note: t("pay_cliq_note") },
    { id: "cod", icon: Banknote, label: t("pay_cod"), note: t("pay_cod_note") },
  ];
  const set = (k: keyof Address) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setAddress((a) => ({ ...a, [k]: e.target.value }));

  return (
    <SiteLayout>
      <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
        <h1 className="flex items-center gap-3 font-display text-3xl font-extrabold tracking-tight"><Lock className="size-6 text-emerald-500" />{t("checkout")}</h1>
        {ready && !user ? (
          <div className="mt-8"><EmptyState icon={<Lock className="size-6" />} title={t("sign_in_checkout")} action={<Button href="/login?next=/checkout">{t("sign_in")}</Button>} /></div>
        ) : user && user.role !== "customer" ? (
          <div className="mt-8"><EmptyState icon={<Info className="size-6" />} title={t("shopper_only")} action={<Button href="/login?next=/checkout">{t("sign_in")}</Button>} /></div>
        ) : cart.ready && !cart.lines.length ? (
          <div className="mt-8"><EmptyState icon={<Info className="size-6" />} title={t("cart_empty")} action={<Button href="/">{t("start_shopping")}</Button>} /></div>
        ) : (
          <form onSubmit={place} className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
            <div className="space-y-6">
              <Card className="p-6">
                <p className="mb-5 flex items-center gap-2 font-semibold"><MapPin className="size-5 text-brand-500" />{t("delivery_address")}</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t("full_name")}><Input required minLength={2} value={address.name} onChange={set("name")} autoComplete="name" /></Field>
                  <Field label={t("phone")}><Input required minLength={7} value={address.phone} onChange={set("phone")} inputMode="tel" autoComplete="tel" placeholder="07X XXX XXXX" dir="ltr" /></Field>
                  <Field label={t("city")}>
                    <Select value={address.city} onChange={set("city")}>{CITIES.map(([en, ar]) => <option key={en} value={en}>{locale === "ar" ? ar : en}</option>)}</Select>
                  </Field>
                  <Field label={t("area")}><Input required minLength={2} value={address.area} onChange={set("area")} placeholder={locale === "ar" ? "مثل: عبدون" : "e.g. Abdoun"} /></Field>
                  <div className="sm:col-span-2"><Field label={t("street")}><Input required minLength={2} value={address.street} onChange={set("street")} autoComplete="street-address" /></Field></div>
                  <div className="sm:col-span-2"><Field label={t("notes")}><Textarea rows={2} value={address.notes ?? ""} onChange={set("notes")} /></Field></div>
                </div>
              </Card>
              <Card className="p-6">
                <p className="mb-5 flex items-center gap-2 font-semibold"><CreditCard className="size-5 text-brand-500" />{t("payment")}</p>
                <div className="grid gap-3 sm:grid-cols-3">
                  {methods.map(({ id, icon: Icon, label }) => (
                    <button type="button" key={id} onClick={() => setMethod(id)}
                      className={cn("flex flex-col items-start gap-2 rounded-2xl border-2 p-4 text-start transition", method === id ? "border-brand-500 bg-brand-50 dark:bg-brand-500/10" : "border-line hover:border-brand-300")}>
                      <Icon className={cn("size-6", method === id ? "text-brand-600 dark:text-brand-300" : "text-muted")} />
                      <span className="text-sm font-semibold">{label}</span>
                    </button>
                  ))}
                </div>
                <p className="mt-4 flex items-start gap-2 rounded-2xl bg-surface-2 p-4 text-sm text-muted"><Info className="mt-0.5 size-4 shrink-0 text-brand-500" />{methods.find((m) => m.id === method)?.note}</p>
              </Card>
            </div>

            <Card className="space-y-5 p-6 lg:sticky lg:top-40">
              <p className="font-semibold">{t("review_order")}</p>
              {!quote ? <Skeleton className="h-40" /> : (
                <>
                  <ul className="max-h-72 space-y-3 overflow-y-auto pe-1 scrollbar-thin">
                    {quote.stores.flatMap((s) => s.lines).map((l) => (
                      <li key={l.variant_id} className="flex items-center gap-3">
                        <div className="relative">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={thumb(l.image, 96)} alt="" className="size-12 rounded-xl object-cover" />
                          <span className="absolute -end-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-ink text-[10px] font-bold text-bg">{num(l.quantity, locale)}</span>
                        </div>
                        <div className="min-w-0 flex-1"><p className="truncate text-sm">{locale === "ar" ? l.title_ar : l.title_en}</p><p className="text-xs text-muted">{l.variant_label}</p></div>
                        <span className="text-sm font-semibold tabular-nums">{money(l.line_total, locale)}</span>
                      </li>
                    ))}
                  </ul>
                  <CouponBox error={quote.coupon_error} />
                  <Totals subtotal={quote.subtotal} shipping={quote.shipping} discount={quote.discount} total={quote.total} />
                  {quote.stores.length > 1 && <p className="text-xs text-muted">{fill(t("parcels_note"), num(quote.stores.length, locale))}</p>}
                </>
              )}
              {error && <p className="rounded-2xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}
              <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!quote || quote.issues.length > 0}>
                <Lock className="size-4" />{t("place_order")}{quote ? ` · ${money(quote.total, locale)}` : ""}
              </Button>
              <p className="text-center text-xs text-muted">{t("pay_card_note")}</p>
              <Link href="/cart" className="block text-center text-sm font-medium text-brand-600 hover:underline dark:text-brand-300">{t("your_cart")}</Link>
            </Card>
          </form>
        )}
      </div>
    </SiteLayout>
  );
}
