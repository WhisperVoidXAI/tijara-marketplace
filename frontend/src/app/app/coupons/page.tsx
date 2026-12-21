"use client";

import { useState } from "react";
import { BadgePercent, Plus } from "lucide-react";
import { Badge, Button, Card, EmptyState, Field, Input, Modal, PageHeader, ProgressBar, Select, Skeleton } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useAuth, useLive, useLocale } from "@/lib/providers";
import type { Coupon } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { cn, day, money, num } from "@/lib/utils";

function NewCoupon({ base, onClose, onSaved }: { base: string; onClose: () => void; onSaved: () => void }) {
  const { t } = useLocale();
  const { toast } = useLive();
  const [f, setF] = useState({ code: "", kind: "percent", value: "10", min_subtotal: "0", max_discount: "", usage_limit: "", ends_at: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api(base, { method: "POST", json: {
        code: f.code, kind: f.kind, value: Number(f.value), min_subtotal: Number(f.min_subtotal) || 0,
        max_discount: f.max_discount ? Number(f.max_discount) : null, usage_limit: f.usage_limit ? Number(f.usage_limit) : null,
        ends_at: f.ends_at ? `${f.ends_at}T23:59:59` : null,
      } });
      toast({ title: t("coupon_created"), body: f.code.toUpperCase(), tone: "green" });
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open onClose={onClose} title={t("new_coupon")}>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <Field label={t("code")}><Input required minLength={3} pattern="[A-Za-z0-9_\-]+" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} dir="ltr" className="font-mono uppercase" /></Field>
        <Field label={t("kind")}><Select value={f.kind} onChange={set("kind")}><option value="percent">{t("kind_percent")}</option><option value="fixed">{t("kind_fixed")}</option></Select></Field>
        <Field label={t("value")}><Input required type="number" min="0.01" max={f.kind === "percent" ? 90 : 10000} step="0.01" value={f.value} onChange={set("value")} dir="ltr" /></Field>
        <Field label={t("min_basket")}><Input type="number" min="0" step="0.01" value={f.min_subtotal} onChange={set("min_subtotal")} dir="ltr" /></Field>
        <Field label={t("max_discount")}><Input type="number" min="0" step="0.01" value={f.max_discount} onChange={set("max_discount")} dir="ltr" /></Field>
        <Field label={t("usage")}><Input type="number" min="1" value={f.usage_limit} onChange={set("usage_limit")} dir="ltr" placeholder="∞" /></Field>
        <div className="sm:col-span-2"><Field label={t("ends_in")}><Input type="date" value={f.ends_at} onChange={set("ends_at")} dir="ltr" /></Field></div>
        {error && <p className="rounded-2xl bg-rose-50 p-3 text-sm text-rose-700 sm:col-span-2 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}
        <div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" variant="secondary" onClick={onClose}>{t("cancel")}</Button><Button type="submit" loading={busy}>{t("save")}</Button></div>
      </form>
    </Modal>
  );
}

export default function CouponsPage() {
  const { t, locale } = useLocale();
  const { user } = useAuth();
  const { toast } = useLive();
  const admin = user?.role === "admin";
  const base = admin ? "/api/admin/coupons" : "/api/vendor/coupons";
  const { data, reload, setData } = useApi<Coupon[]>(base);
  const [open, setOpen] = useState(false);
  const toggle = async (c: Coupon) => {
    try {
      const next = await api<Coupon>(`/api/vendor/coupons/${c.id}`, { method: "PATCH", json: { active: !c.active } });
      if (data) setData(data.map((x) => (x.id === c.id ? next : x)));
    } catch (err) {
      toast({ title: t("error_title"), body: err instanceof ApiError ? err.message : String(err), tone: "red" });
    }
  };
  return (
    <div>
      <PageHeader title={t("nav_coupons")} subtitle={t(admin ? "platform_coupons_sub" : "coupons_sub")} action={<Button onClick={() => setOpen(true)}><Plus className="size-4" />{t("new_coupon")}</Button>} />
      {!data ? <Skeleton className="h-80" /> : data.length === 0 ? <EmptyState icon={<BadgePercent className="size-6" />} title={t("no_results")} /> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((c) => {
            const expired = c.ends_at ? new Date(c.ends_at) < new Date() : false;
            return (
              <Card key={c.id} className={cn("relative overflow-hidden p-5", (!c.active || expired) && "opacity-60")}>
                <div className="absolute -end-6 -top-6 size-24 rounded-full bg-gradient-to-br from-brand-500/20 to-coral-500/20" />
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xl font-bold tracking-wider">{c.code}</p>
                    <p className="mt-1 font-display text-2xl font-extrabold text-brand-600 dark:text-brand-300">{c.kind === "percent" ? `${num(c.value, locale)}%` : money(c.value, locale)}</p>
                  </div>
                  <Badge tone={c.store_id ? "violet" : "brand"}>{c.store_name ?? t("brand")}</Badge>
                </div>
                <dl className="mt-4 space-y-1 text-sm">
                  {c.min_subtotal > 0 && <div className="flex justify-between"><dt className="text-muted">{t("min_basket")}</dt><dd>{money(c.min_subtotal, locale)}</dd></div>}
                  {c.max_discount && <div className="flex justify-between"><dt className="text-muted">{t("max_discount")}</dt><dd>{money(c.max_discount, locale)}</dd></div>}
                  {c.ends_at && <div className="flex justify-between"><dt className="text-muted">{t("ends_in")}</dt><dd>{day(c.ends_at, locale)}</dd></div>}
                </dl>
                <div className="mt-4">
                  <div className="mb-1 flex justify-between text-xs text-muted"><span>{t("usage")}</span><span>{num(c.used_count, locale)}{c.usage_limit ? ` / ${num(c.usage_limit, locale)}` : ""}</span></div>
                  <ProgressBar value={c.usage_limit ? (c.used_count / c.usage_limit) * 100 : Math.min(100, c.used_count)} />
                </div>
                {!admin && (
                  <label className="mt-4 flex cursor-pointer items-center justify-between text-sm">
                    <span>{c.active ? t("active") : t("disabled")}</span>
                    <input type="checkbox" checked={c.active} onChange={() => void toggle(c)} className="size-5 accent-brand-600" />
                  </label>
                )}
              </Card>
            );
          })}
        </div>
      )}
      {open && <NewCoupon base={base} onClose={() => setOpen(false)} onSaved={() => { setOpen(false); reload(); }} />}
    </div>
  );
}
