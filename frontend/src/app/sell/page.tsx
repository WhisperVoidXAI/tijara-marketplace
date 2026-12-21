"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BarChart3, BrainCircuit, CheckCircle2, Store as StoreIcon, Wallet } from "lucide-react";
import { SiteLayout } from "@/components/site";
import { Button, Card, Field, Input, Select } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useAuth, useLive, useLocale } from "@/lib/providers";
import type { User } from "@/lib/types";

const CITIES: [string, string][] = [["Amman", "عمّان"], ["Irbid", "إربد"], ["Zarqa", "الزرقاء"], ["Aqaba", "العقبة"], ["Salt", "السلط"], ["Madaba", "مادبا"]];

export default function SellPage() {
  const { t, locale } = useLocale();
  const { adopt } = useAuth();
  const { toast } = useLive();
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "", phone: "", store_name_en: "", store_name_ar: "", city: "Amman" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = await api<{ access_token: string; user: User }>("/api/auth/apply", { method: "POST", json: { ...form, phone: form.phone || null } });
      adopt(data.access_token, data.user);
      toast({ title: t("application_sent"), tone: "green" });
      router.push("/app");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const perks = [
    { icon: BrainCircuit, title: t("ai_write"), body: t("sell_banner_body") },
    { icon: BarChart3, title: t("nav_inventory"), body: t("inventory_sub") },
    { icon: Wallet, title: t("nav_payouts"), body: t("payouts_sub") },
  ];

  return (
    <SiteLayout>
      <section className="hero-mesh relative overflow-hidden">
        <div className="dot-grid absolute inset-0" />
        <div className="relative mx-auto max-w-[1200px] px-4 py-16 text-white sm:px-6">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold"><StoreIcon className="size-4 text-coral-300" />{t("seller_center")}</span>
          <h1 className="mt-4 max-w-2xl font-display text-4xl font-extrabold leading-tight sm:text-5xl">{t("sell_banner_title")}</h1>
          <p className="mt-4 max-w-xl text-white/75">{t("sell_banner_body")}</p>
        </div>
      </section>
      <div className="mx-auto -mt-10 grid max-w-[1200px] gap-8 px-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_480px]">
        <div className="space-y-4 pt-16">
          {perks.map(({ icon: Icon, title, body }) => (
            <div key={title} className="flex gap-4">
              <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><Icon className="size-6" /></div>
              <div><p className="font-semibold">{title}</p><p className="mt-1 text-sm leading-relaxed text-muted">{body}</p></div>
            </div>
          ))}
          <ul className="space-y-2 pt-4 text-sm">
            {[t("feat_ship_body"), t("feat_pay_body"), t("seller_fees") + ": 7% – 15%"].map((x) => <li key={x} className="flex items-center gap-2"><CheckCircle2 className="size-4 text-emerald-500" />{x}</li>)}
          </ul>
        </div>
        <Card className="relative p-6 sm:p-8">
          <h2 className="font-display text-2xl font-extrabold">{t("apply_title")}</h2>
          <p className="mt-1 text-sm text-muted">{t("apply_sub")}</p>
          <form onSubmit={submit} className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label={t("full_name")}><Input required minLength={2} value={form.name} onChange={set("name")} /></Field></div>
            <Field label={t("email")}><Input required type="email" value={form.email} onChange={set("email")} dir="ltr" /></Field>
            <Field label={t("password")}><Input required type="password" minLength={8} value={form.password} onChange={set("password")} dir="ltr" autoComplete="new-password" /></Field>
            <Field label={t("store_name_en")}><Input required minLength={2} value={form.store_name_en} onChange={set("store_name_en")} dir="ltr" /></Field>
            <Field label={t("store_name_ar")}><Input required minLength={2} value={form.store_name_ar} onChange={set("store_name_ar")} dir="rtl" /></Field>
            <Field label={t("phone")}><Input value={form.phone} onChange={set("phone")} dir="ltr" inputMode="tel" /></Field>
            <Field label={t("city")}><Select value={form.city} onChange={set("city")}>{CITIES.map(([en, ar]) => <option key={en} value={en}>{locale === "ar" ? ar : en}</option>)}</Select></Field>
            {error && <p className="rounded-2xl bg-rose-50 p-3 text-sm text-rose-700 sm:col-span-2 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}
            <Button type="submit" size="lg" className="sm:col-span-2" loading={busy}>{t("submit_application")}</Button>
          </form>
        </Card>
      </div>
    </SiteLayout>
  );
}
