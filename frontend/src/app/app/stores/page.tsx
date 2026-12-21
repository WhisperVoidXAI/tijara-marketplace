"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, ExternalLink, PauseCircle, PlayCircle } from "lucide-react";
import { Badge, Button, Card, PageHeader, Segmented, Skeleton } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import type { DictKey } from "@/lib/i18n-dict";
import { useLive, useLocale } from "@/lib/providers";
import type { Store } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { day, money, name, num } from "@/lib/utils";

const TONE = { pending: "amber", approved: "green", suspended: "red" } as const;

export default function AdminStoresPage() {
  const { t, locale } = useLocale();
  const { toast } = useLive();
  const [filter, setFilter] = useState("");
  const { data, setData } = useApi<Store[]>("/api/admin/stores");
  const [busy, setBusy] = useState<number | null>(null);
  const setStatus = async (s: Store, status: Store["status"]) => {
    setBusy(s.id);
    try {
      const next = await api<Store>(`/api/admin/stores/${s.id}`, { method: "PATCH", json: { status } });
      if (data) setData(data.map((x) => (x.id === s.id ? { ...x, ...next } : x)));
      toast({ title: t("store_updated"), body: `${name(s, locale)} · ${t(`sstatus_${status}` as DictKey)}`, tone: status === "approved" ? "green" : "brand" });
    } catch (err) {
      toast({ title: t("error_title"), body: err instanceof ApiError ? err.message : String(err), tone: "red" });
    } finally {
      setBusy(null);
    }
  };
  const rows = (data ?? []).filter((s) => !filter || s.status === filter);
  const count = (st: string) => (data ?? []).filter((s) => s.status === st).length;
  return (
    <div>
      <PageHeader title={t("nav_stores")} subtitle={t("stores_sub")} />
      <Segmented value={filter} onChange={setFilter} className="mb-5"
        options={[{ value: "", label: t("all") }, ...(["pending", "approved", "suspended"] as const).map((s) => ({ value: s, label: `${t(`sstatus_${s}` as DictKey)} (${num(count(s), locale)})` }))]} />
      {!data ? <Skeleton className="h-96" /> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="bg-surface-2/70 text-xs uppercase tracking-wide text-muted">
                <tr>{(["store_f", "owner", "nav_products", "orders", "gmv", "joined", "status", "actions"] as DictKey[]).map((h) => <th key={h} className="px-4 py-3 text-start font-semibold">{t(h)}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((s) => (
                  <tr key={s.id} className={s.status === "pending" ? "bg-amber-50/50 dark:bg-amber-500/5" : ""}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="grid size-10 place-items-center rounded-xl font-display font-extrabold text-white" style={{ background: s.color }}>{name(s, locale).slice(0, 1)}</div>
                        <div><p className="font-semibold">{name(s, locale)}</p><p className="text-xs text-muted">{s.city}</p></div>
                      </div>
                    </td>
                    <td className="px-4 py-3"><p>{s.owner?.name}</p><p className="text-xs text-muted">{s.owner?.email}</p></td>
                    <td className="px-4 py-3 tabular-nums">{num(s.products ?? 0, locale)}</td>
                    <td className="px-4 py-3 tabular-nums">{num(s.orders ?? 0, locale)}</td>
                    <td className="px-4 py-3 font-semibold tabular-nums">{money(s.gmv ?? 0, locale)}</td>
                    <td className="px-4 py-3 text-muted">{day(s.created_at, locale)}</td>
                    <td className="px-4 py-3"><Badge tone={TONE[s.status]}>{t(`sstatus_${s.status}` as DictKey)}</Badge></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        {s.status === "pending" && <Button size="sm" loading={busy === s.id} onClick={() => void setStatus(s, "approved")}><CheckCircle2 className="size-3.5" />{t("approve")}</Button>}
                        {s.status === "approved" && <Button size="sm" variant="secondary" loading={busy === s.id} onClick={() => void setStatus(s, "suspended")}><PauseCircle className="size-3.5" />{t("suspend")}</Button>}
                        {s.status === "suspended" && <Button size="sm" variant="secondary" loading={busy === s.id} onClick={() => void setStatus(s, "approved")}><PlayCircle className="size-3.5" />{t("reinstate")}</Button>}
                        {s.status === "approved" && <Link href={`/store/${s.slug}`} target="_blank" className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-2" aria-label={t("visit_store")}><ExternalLink className="size-4" /></Link>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
