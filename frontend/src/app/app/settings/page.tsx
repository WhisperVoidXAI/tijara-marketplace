"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { Button, Card, Field, Input, PageHeader, Skeleton } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useLive, useLocale } from "@/lib/providers";
import type { Store } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { name } from "@/lib/utils";

export default function SettingsPage() {
  const { t, locale } = useLocale();
  const { toast } = useLive();
  const { data } = useApi<{ store: Store }>("/api/vendor/dashboard?days=7");
  const [f, setF] = useState<{ tagline_en: string; tagline_ar: string; shipping_fee: string; free_shipping_over: string; ships_in_days: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (data && !f) {
      const s = data.store;
      setF({ tagline_en: s.tagline_en, tagline_ar: s.tagline_ar, shipping_fee: String(s.shipping_fee), free_shipping_over: s.free_shipping_over != null ? String(s.free_shipping_over) : "", ships_in_days: String(s.ships_in_days) });
    }
  }, [data, f]);
  if (!data || !f) return <Skeleton className="h-96" />;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/api/vendor/settings", { method: "PUT", json: {
        tagline_en: f.tagline_en, tagline_ar: f.tagline_ar, shipping_fee: Number(f.shipping_fee) || 0,
        free_shipping_over: f.free_shipping_over ? Number(f.free_shipping_over) : null, ships_in_days: Number(f.ships_in_days) || 0,
      } });
      toast({ title: t("saved"), tone: "green" });
    } catch (err) {
      toast({ title: t("error_title"), body: err instanceof ApiError ? err.message : String(err), tone: "red" });
    } finally {
      setBusy(false);
    }
  };
  const s = data.store;
  return (
    <div className="max-w-3xl">
      <PageHeader title={t("nav_settings")} subtitle={t("settings_sub")}
        action={s.status === "approved" ? <Button href={`/store/${s.slug}`} variant="secondary"><ExternalLink className="size-4" />{t("visit_store")}</Button> : undefined} />
      <Card className="overflow-hidden">
        <div className="flex items-center gap-4 p-6" style={{ background: `linear-gradient(135deg, ${s.color}22, transparent)` }}>
          <div className="grid size-16 place-items-center rounded-2xl font-display text-2xl font-extrabold text-white" style={{ background: s.color }}>{name(s, locale).slice(0, 1)}</div>
          <div><p className="font-display text-xl font-extrabold">{name(s, locale)}</p><p className="text-sm text-muted">{s.city} · /{s.slug}</p></div>
        </div>
        <form onSubmit={save} className="grid gap-4 border-t border-line p-6 sm:grid-cols-2">
          <Field label={t("tagline_en")}><Input value={f.tagline_en} onChange={set("tagline_en")} maxLength={200} dir="ltr" /></Field>
          <Field label={t("tagline_ar")}><Input value={f.tagline_ar} onChange={set("tagline_ar")} maxLength={200} dir="rtl" /></Field>
          <Field label={`${t("shipping_fee")} (JOD)`}><Input type="number" min="0" max="100" step="0.5" value={f.shipping_fee} onChange={set("shipping_fee")} dir="ltr" /></Field>
          <Field label={`${t("free_over")} (JOD)`}><Input type="number" min="0" step="1" value={f.free_shipping_over} onChange={set("free_shipping_over")} dir="ltr" placeholder="—" /></Field>
          <Field label={t("ships_in_days")}><Input type="number" min="0" max="30" value={f.ships_in_days} onChange={set("ships_in_days")} dir="ltr" /></Field>
          <div className="flex items-end justify-end sm:col-span-2"><Button type="submit" loading={busy}>{t("save")}</Button></div>
        </form>
      </Card>
      <p className="mt-4 text-sm text-muted"><Link href="/sell" className="hover:underline">{t("seller_fees")}</Link>: 7% – 15%</p>
    </div>
  );
}
