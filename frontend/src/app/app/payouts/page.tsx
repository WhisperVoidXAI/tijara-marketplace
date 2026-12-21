"use client";

import { useState } from "react";
import { ArrowDownToLine, Banknote, CheckCircle2, Clock, Hourglass, RotateCcw, Truck, Wallet } from "lucide-react";
import { Badge, Button, Card, CardHeader, PageHeader, Skeleton, StatCard } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { fill } from "@/lib/i18n-dict";
import { useAuth, useLive, useLocale } from "@/lib/providers";
import type { Balance } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { day, money, name } from "@/lib/utils";

interface Payout { id: number; amount: number; status: "requested" | "paid"; reference: string | null; created_at: string; paid_at: string | null; store?: { id: number; name_en: string; name_ar: string } }

function PayoutRows({ items, onPay, busy }: { items: Payout[]; onPay?: (p: Payout) => void; busy?: number | null }) {
  const { t, locale } = useLocale();
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="bg-surface-2/70 text-xs uppercase tracking-wide text-muted">
          <tr>
            {items[0]?.store && <th className="px-4 py-3 text-start font-semibold">{t("store_f")}</th>}
            <th className="px-4 py-3 text-start font-semibold">{t("date")}</th>
            <th className="px-4 py-3 text-start font-semibold">{t("amount")}</th>
            <th className="px-4 py-3 text-start font-semibold">{t("status")}</th>
            <th className="px-4 py-3 text-start font-semibold">{t("reference")}</th>
            {onPay && <th className="px-4 py-3" />}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {items.map((p) => (
            <tr key={p.id}>
              {p.store && <td className="px-4 py-3 font-medium">{name(p.store, locale)}</td>}
              <td className="px-4 py-3 text-muted">{day(p.created_at, locale)}</td>
              <td className="px-4 py-3 font-semibold tabular-nums">{money(p.amount, locale)}</td>
              <td className="px-4 py-3"><Badge tone={p.status === "paid" ? "green" : "amber"}>{t(p.status === "paid" ? "pay_paid" : "pay_requested")}</Badge></td>
              <td className="px-4 py-3 font-mono text-xs text-muted">{p.reference ?? "—"}{p.paid_at ? ` · ${day(p.paid_at, locale)}` : ""}</td>
              {onPay && <td className="px-4 py-3 text-end">{p.status === "requested" && <Button size="sm" loading={busy === p.id} onClick={() => onPay(p)}><CheckCircle2 className="size-4" />{t("mark_paid")}</Button>}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function VendorPayouts() {
  const { t, locale } = useLocale();
  const { toast } = useLive();
  const { data, reload } = useApi<{ balance: Balance; items: Payout[] }>("/api/vendor/payouts");
  const [busy, setBusy] = useState(false);
  const request = async () => {
    setBusy(true);
    try {
      const p = await api<Payout>("/api/vendor/payouts", { method: "POST" });
      toast({ title: t("payout_requested"), body: money(p.amount, locale), tone: "green" });
      reload();
    } catch (err) {
      toast({ title: t("error_title"), body: err instanceof ApiError ? err.message : String(err), tone: "red" });
    } finally {
      setBusy(false);
    }
  };
  if (!data) return <Skeleton className="h-96" />;
  const b = data.balance;
  return (
    <div className="space-y-6">
      <PageHeader title={t("nav_payouts")} subtitle={t("payouts_sub")}
        action={<Button size="lg" loading={busy} disabled={b.available < 10} onClick={() => void request()}><ArrowDownToLine className="size-5" />{fill(t("request_payout"), money(b.available, locale))}</Button>} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={t("available")} value={money(b.available, locale)} icon={<Wallet className="size-5" />} tone="green" />
        <StatCard label={t("pending_clearance")} value={money(b.pending, locale)} icon={<Hourglass className="size-5" />} tone="amber" />
        <StatCard label={t("in_transit")} value={money(b.in_transit, locale)} icon={<Truck className="size-5" />} />
        <StatCard label={t("paid_out")} value={money(b.paid_out, locale)} icon={<Banknote className="size-5" />} tone="rose" hint={<span className="flex items-center gap-1"><RotateCcw className="size-3" />{t("refunded")}: {money(b.refunds, locale)}</span>} />
      </div>
      {b.requested > 0 && <p className="flex items-center gap-2 rounded-2xl bg-amber-50 p-4 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-200"><Clock className="size-4" />{t("requested")}: <b>{money(b.requested, locale)}</b></p>}
      <Card className="overflow-hidden"><CardHeader title={t("payout_history")} /><div className="mt-4"><PayoutRows items={data.items} /></div></Card>
    </div>
  );
}

function AdminPayouts() {
  const { t, locale } = useLocale();
  const { toast } = useLive();
  const { data, reload } = useApi<{ items: Payout[]; balances: (Balance & { store_id: number; name_en: string; name_ar: string })[] }>("/api/admin/payouts");
  const [busy, setBusy] = useState<number | null>(null);
  const pay = async (p: Payout) => {
    setBusy(p.id);
    try {
      const res = await api<{ reference: string }>(`/api/admin/payouts/${p.id}/pay`, { method: "POST" });
      toast({ title: t("payout_paid"), body: `${money(p.amount, locale)} · ${res.reference}`, tone: "green" });
      reload();
    } catch (err) {
      toast({ title: t("error_title"), body: err instanceof ApiError ? err.message : String(err), tone: "red" });
    } finally {
      setBusy(null);
    }
  };
  if (!data) return <Skeleton className="h-96" />;
  const requested = data.items.filter((p) => p.status === "requested");
  return (
    <div className="space-y-6">
      <PageHeader title={t("nav_payouts")} subtitle={t("payouts_admin_sub")} />
      <Card className="overflow-hidden">
        <CardHeader title={t("payout_requests")} subtitle={money(requested.reduce((a, p) => a + p.amount, 0), locale)} />
        <div className="mt-4">{requested.length ? <PayoutRows items={requested} onPay={(p) => void pay(p)} busy={busy} /> : <p className="p-8 text-center text-sm text-muted">{t("queue_clear")}</p>}</div>
      </Card>
      <Card className="overflow-hidden">
        <CardHeader title={t("store_balances")} />
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-surface-2/70 text-xs uppercase tracking-wide text-muted">
              <tr>{(["store_f", "available", "pending_clearance", "in_transit", "requested", "paid_out"] as const).map((h) => <th key={h} className="px-4 py-3 text-start font-semibold">{t(h)}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.balances.map((b) => (
                <tr key={b.store_id}>
                  <td className="px-4 py-3 font-medium">{name(b, locale)}</td>
                  <td className="px-4 py-3 font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{money(b.available, locale)}</td>
                  <td className="px-4 py-3 tabular-nums">{money(b.pending, locale)}</td>
                  <td className="px-4 py-3 tabular-nums">{money(b.in_transit, locale)}</td>
                  <td className="px-4 py-3 tabular-nums">{money(b.requested, locale)}</td>
                  <td className="px-4 py-3 tabular-nums text-muted">{money(b.paid_out, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card className="overflow-hidden"><CardHeader title={t("payout_history")} /><div className="mt-4"><PayoutRows items={data.items.filter((p) => p.status === "paid").slice(0, 40)} /></div></Card>
    </div>
  );
}

export default function PayoutsPage() {
  const { user } = useAuth();
  return user?.role === "admin" ? <AdminPayouts /> : <VendorPayouts />;
}
