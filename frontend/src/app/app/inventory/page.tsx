"use client";

import { useState } from "react";
import { AlertOctagon, AlertTriangle, CheckCircle2, PackageX, TrendingDown, TrendingUp, Minus as Flat } from "lucide-react";
import { ForecastBars } from "@/components/charts";
import { Badge, Button, Card, Input, Modal, PageHeader, Segmented, Skeleton, StatCard } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import type { DictKey } from "@/lib/i18n-dict";
import { useLive, useLocale } from "@/lib/providers";
import type { InventoryRow } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { cn, day, num, pct, thumb, title } from "@/lib/utils";

const TONE = { out: "red", critical: "red", low: "amber", ok: "green" } as const;

function StockModal({ row, onClose, onSaved }: { row: InventoryRow; onClose: () => void; onSaved: () => void }) {
  const { t, locale } = useLocale();
  const { toast } = useLive();
  const [values, setValues] = useState<Record<number, string>>(Object.fromEntries(row.variants.map((v) => [v.id, String(v.stock)])));
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      for (const v of row.variants) {
        const next = Number(values[v.id]);
        if (next !== v.stock) await api(`/api/vendor/variants/${v.id}/stock`, { method: "PATCH", json: { stock: next } });
      }
      toast({ title: t("stock_updated"), tone: "green" });
      onSaved();
    } catch (err) {
      toast({ title: t("error_title"), body: err instanceof ApiError ? err.message : String(err), tone: "red" });
    } finally {
      setBusy(false);
    }
  };
  const perVariant = row.variants.length ? Math.ceil(row.reorder_qty / row.variants.length) : 0;
  return (
    <Modal open onClose={onClose} title={t("update_stock")}>
      <p className="mb-4 text-sm font-medium">{title(row, locale)}</p>
      {row.reorder_qty > 0 && <p className="mb-4 rounded-2xl bg-brand-50 p-3 text-sm text-brand-800 dark:bg-brand-500/10 dark:text-brand-200">{t("reorder")}: <b>{num(row.reorder_qty, locale)} {t("units")}</b></p>}
      <ul className="space-y-2">
        {row.variants.map((v) => (
          <li key={v.id} className="flex items-center gap-3">
            <span className="flex-1 truncate text-sm">{v.label || row.sku}</span>
            <Input type="number" min={0} className="w-28" dir="ltr" value={values[v.id]} onChange={(e) => setValues({ ...values, [v.id]: e.target.value })} aria-label={t("stock")} />
            {perVariant > 0 && <button type="button" className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-300" onClick={() => setValues({ ...values, [v.id]: String(v.stock + perVariant) })}>+{num(perVariant, locale)}</button>}
          </li>
        ))}
      </ul>
      <div className="mt-6 flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>{t("cancel")}</Button><Button loading={busy} onClick={() => void save()}>{t("save")}</Button></div>
    </Modal>
  );
}

export default function InventoryPage() {
  const { t, locale } = useLocale();
  const [filter, setFilter] = useState<"" | InventoryRow["status"]>("");
  const [editing, setEditing] = useState<InventoryRow | null>(null);
  const { data, reload } = useApi<{ items: InventoryRow[]; summary: Record<InventoryRow["status"], number>; weeks: number }>("/api/vendor/inventory");
  const rows = (data?.items ?? []).filter((r) => !filter || r.status === filter);
  const trendIcon = { up: TrendingUp, down: TrendingDown, flat: Flat };
  return (
    <div>
      <PageHeader title={t("nav_inventory")} subtitle={t("inventory_sub")} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={t("inv_out")} value={num(data?.summary.out ?? 0, locale)} icon={<PackageX className="size-5" />} tone="rose" />
        <StatCard label={t("inv_critical")} value={num(data?.summary.critical ?? 0, locale)} icon={<AlertOctagon className="size-5" />} tone="amber" />
        <StatCard label={t("inv_low")} value={num(data?.summary.low ?? 0, locale)} icon={<AlertTriangle className="size-5" />} />
        <StatCard label={t("inv_ok")} value={num(data?.summary.ok ?? 0, locale)} icon={<CheckCircle2 className="size-5" />} tone="green" />
      </div>
      <Segmented value={filter} onChange={setFilter} className="mb-5"
        options={[{ value: "", label: t("all") }, ...(["out", "critical", "low", "ok"] as const).map((s) => ({ value: s, label: t(`inv_${s}` as DictKey) }))]} />
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {!data && Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-72" />)}
        {rows.map((r) => {
          const Trend = trendIcon[r.trend];
          return (
            <Card key={r.product_id} className={cn("flex flex-col p-5", (r.status === "out" || r.status === "critical") && "border-rose-200 dark:border-rose-500/30")}>
              <div className="flex items-start gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {r.image && <img src={thumb(r.image, 96)} alt="" className="size-12 rounded-xl object-cover" />}
                <div className="min-w-0 flex-1"><p className="line-clamp-1 font-medium">{title(r, locale)}</p><p className="font-mono text-xs text-muted">{r.sku}</p></div>
                <Badge tone={TONE[r.status]}>{t(`inv_${r.status}` as DictKey)}</Badge>
              </div>
              <div className="mt-4 h-24"><ForecastBars history={r.history} forecast={r.forecast} labels={{ history: t("history_16w"), forecast: t("forecast_4w") }} /></div>
              <div className="mt-1 flex justify-between text-[11px] text-muted"><span className="flex items-center gap-1"><span className="size-2 rounded-sm bg-brand-500" />{t("history_16w")}</span><span className="flex items-center gap-1"><span className="size-2 rounded-sm bg-coral-500" />{t("forecast_4w")}</span></div>
              <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-2xl bg-surface-2 p-2"><dd className="font-bold tabular-nums">{num(r.stock, locale)}</dd><dt className="text-[11px] text-muted">{t("stock")}</dt></div>
                <div className="rounded-2xl bg-surface-2 p-2"><dd className="font-bold tabular-nums">{r.days_of_cover != null ? num(r.days_of_cover, locale) : "∞"}</dd><dt className="text-[11px] text-muted">{t("days_cover")}</dt></div>
                <div className="rounded-2xl bg-surface-2 p-2"><dd className="font-bold tabular-nums">{num(r.daily_rate, locale, 1)}</dd><dt className="text-[11px] text-muted">{t("per_day")}</dt></div>
              </dl>
              <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                <span className="flex items-center gap-1"><Trend className="size-3.5" />{t(`trend_${r.trend}` as DictKey)}</span>
                {r.stockout_date && <span>{t("sells_out")} <b className="text-ink">{day(r.stockout_date, locale, { day: "numeric", month: "short" })}</b></span>}
                {r.mape != null && <span>{t("forecast_error")} {pct(r.mape, locale, 0)}</span>}
              </div>
              <div className="mt-auto flex items-center justify-between gap-3 pt-4">
                {r.reorder_qty > 0 ? <p className="text-sm">{t("reorder")}: <b>{num(r.reorder_qty, locale)}</b> {t("units")}</p> : <span />}
                <Button size="sm" variant={r.reorder_qty > 0 ? "primary" : "secondary"} onClick={() => setEditing(r)}>{t("update_stock")}</Button>
              </div>
            </Card>
          );
        })}
      </div>
      {editing && <StockModal row={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </div>
  );
}
