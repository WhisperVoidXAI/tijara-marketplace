"use client";

import { useState } from "react";
import { Check, RotateCcw, X } from "lucide-react";
import { Badge, Button, Card, EmptyState, PageHeader, Segmented, Skeleton } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import type { DictKey } from "@/lib/i18n-dict";
import { useLive, useLocale } from "@/lib/providers";
import { useApi } from "@/lib/use-api";
import { ago, money, num, thumb } from "@/lib/utils";

interface Ret {
  id: number; status: "requested" | "refunded" | "rejected"; reason: string; note: string; amount: number; created_at: string; resolved_at: string | null;
  item: { id: number; title: string; variant_label: string; image: string | null; quantity: number }; order_number: string; store_order_id: number; customer: string;
}

export default function ReturnsPage() {
  const { t, locale } = useLocale();
  const { toast } = useLive();
  const [filter, setFilter] = useState<"" | Ret["status"]>("requested");
  const [busy, setBusy] = useState<string | null>(null);
  const { data, setData } = useApi<Ret[]>("/api/vendor/returns");
  const rows = (data ?? []).filter((r) => !filter || r.status === filter);
  const resolve = async (r: Ret, approve: boolean) => {
    setBusy(`${r.id}-${approve}`);
    try {
      const res = await api<{ status: Ret["status"] }>(`/api/vendor/returns/${r.id}/resolve`, { method: "POST", json: { approve } });
      if (data) setData(data.map((x) => (x.id === r.id ? { ...x, status: res.status } : x)));
      toast({ title: t(`rstatus_${res.status}` as DictKey), body: `${r.order_number} · ${money(r.amount, locale)}`, tone: approve ? "green" : "brand" });
    } catch (err) {
      toast({ title: t("error_title"), body: err instanceof ApiError ? err.message : String(err), tone: "red" });
    } finally {
      setBusy(null);
    }
  };
  const count = (s: Ret["status"]) => (data ?? []).filter((r) => r.status === s).length;
  return (
    <div>
      <PageHeader title={t("nav_returns")} subtitle={t("returns_sub")} />
      <Segmented value={filter} onChange={setFilter} className="mb-5"
        options={[{ value: "", label: t("all") }, ...(["requested", "refunded", "rejected"] as const).map((s) => ({ value: s, label: `${t(`rstatus_${s}` as DictKey)} (${num(count(s), locale)})` }))]} />
      {!data ? <Skeleton className="h-80" /> : rows.length === 0 ? <EmptyState icon={<RotateCcw className="size-6" />} title={t("no_returns")} /> : (
        <div className="space-y-3">
          {rows.map((r) => (
            <Card key={r.id} className="flex flex-wrap items-center gap-4 p-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {r.item.image && <img src={thumb(r.item.image, 120)} alt="" className="size-16 rounded-2xl object-cover" />}
              <div className="min-w-0 flex-1">
                <p className="font-medium">{r.item.title}</p>
                <p className="text-sm text-muted">{r.item.variant_label} · ×{num(r.item.quantity, locale)} · <span className="font-mono">{r.order_number}</span> · {r.customer}</p>
                <p className="mt-1 text-sm"><Badge tone="amber">{t(`reason_${r.reason}` as DictKey)}</Badge>{r.note && <span className="ms-2 text-muted" dir="auto">“{r.note}”</span>}</p>
              </div>
              <div className="text-end"><p className="font-display text-lg font-extrabold">{money(r.amount, locale)}</p><p className="text-xs text-muted">{ago(r.created_at, locale)}</p></div>
              {r.status === "requested" ? (
                <div className="flex gap-2">
                  <Button size="sm" loading={busy === `${r.id}-true`} onClick={() => void resolve(r, true)}><Check className="size-4" />{t("approve_refund")}</Button>
                  <Button size="sm" variant="secondary" loading={busy === `${r.id}-false`} onClick={() => void resolve(r, false)}><X className="size-4" />{t("reject")}</Button>
                </div>
              ) : <Badge tone={r.status === "refunded" ? "green" : "gray"}>{t(`rstatus_${r.status}` as DictKey)}</Badge>}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
