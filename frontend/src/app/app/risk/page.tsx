"use client";

import { useState } from "react";
import { Ban, CheckCircle2, MapPin, ShieldAlert, ShieldCheck, User as UserIcon } from "lucide-react";
import { Badge, Button, Card, EmptyState, PageHeader, ProgressRing, Segmented, Skeleton } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useLive, useLocale } from "@/lib/providers";
import { FS_TONE, fsKey, pmKey } from "@/lib/status";
import type { Order } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { ago, cn, day, money, name, num, thumb } from "@/lib/utils";

export default function RiskPage() {
  const { t, locale } = useLocale();
  const { toast } = useLive();
  const [scope, setScope] = useState("held");
  const { data, reload } = useApi<Order[]>(`/api/admin/risk?held_only=${scope === "held"}`);
  const [busy, setBusy] = useState<string | null>(null);
  const act = async (o: Order, action: "approve" | "cancel") => {
    setBusy(`${o.id}-${action}`);
    try {
      await api(`/api/admin/risk/${o.id}/${action}`, { method: "POST" });
      toast({ title: t(action === "approve" ? "approve_release" : "cancel_refund"), body: o.number, tone: action === "approve" ? "green" : "brand" });
      reload();
    } catch (err) {
      toast({ title: t("error_title"), body: err instanceof ApiError ? err.message : String(err), tone: "red" });
    } finally {
      setBusy(null);
    }
  };
  return (
    <div>
      <PageHeader title={t("nav_risk")} subtitle={t("risk_sub")} />
      <Segmented value={scope} onChange={setScope} className="mb-5" options={[{ value: "held", label: t("held_orders") }, { value: "all", label: t("show_all_flagged") }]} />
      {!data ? <Skeleton className="h-96" /> : data.length === 0 ? <EmptyState icon={<ShieldCheck className="size-6" />} title={t("queue_clear")} /> : (
        <div className="space-y-4">
          {data.map((o) => {
            const score = o.risk?.score ?? 0;
            const held = o.status === "on_hold";
            return (
              <Card key={o.id} className={cn("p-5 sm:p-6", score >= 70 && held && "border-rose-200 dark:border-rose-500/30")}>
                <div className="grid gap-6 lg:grid-cols-[auto_1fr_auto]">
                  <div className="flex items-center gap-4 lg:flex-col lg:items-center">
                    <ProgressRing value={score} size={84} stroke={8} label={num(score, locale)} tint={score >= 70 ? "stroke-rose-500" : score >= 40 ? "stroke-amber-500" : "stroke-emerald-500"} />
                    <p className="text-xs font-medium text-muted">{t("risk_score")}</p>
                  </div>
                  <div className="min-w-0 space-y-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="font-mono text-lg font-bold">{o.number}</p>
                      <Badge tone={FS_TONE[o.status]}>{t(fsKey(o.status))}</Badge>
                      <span className="text-sm text-muted">{ago(o.created_at, locale)}</span>
                    </div>
                    <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
                      <span className="flex items-center gap-1.5"><UserIcon className="size-4 text-muted" />{o.customer?.name} <span className="text-muted">· {o.customer?.email}</span></span>
                      {o.customer && <span className="text-muted">{t("account_age")} {day(o.customer.since, locale)}</span>}
                      <span className="flex items-center gap-1.5 text-muted"><MapPin className="size-4" />{o.address.city}, {o.address.area}</span>
                    </div>
                    <div>
                      <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold"><ShieldAlert className="size-4 text-rose-500" />{t("why_flagged")}</p>
                      <ul className="flex flex-wrap gap-2">
                        {(o.risk?.reasons ?? []).map((r, i) => (
                          <li key={i} className={cn("rounded-full px-3 py-1 text-xs font-medium", r.points > 0 ? "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300")}>
                            {locale === "ar" ? r.ar : r.en} <b>{r.points > 0 ? "+" : ""}{num(r.points, locale)}</b>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {o.store_orders.flatMap((s) => s.items).slice(0, 6).map((i) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img key={i.id} src={thumb(i.image, 96)} alt={i.title} title={`${i.title} ×${i.quantity}`} className="size-11 rounded-xl object-cover" />
                      ))}
                      <span className="text-sm text-muted">{num(o.items_count, locale)} {t("items")} · {o.store_orders.map((s) => name(s.store, locale)).join("، ")}</span>
                    </div>
                  </div>
                  <div className="flex flex-col items-stretch justify-between gap-3 lg:w-56 lg:items-end">
                    <div className="lg:text-end"><p className="font-display text-2xl font-extrabold">{money(o.total, locale)}</p><p className="text-xs text-muted">{t(pmKey(o.payment_method))}</p></div>
                    {held && (
                      <div className="flex gap-2 lg:flex-col">
                        <Button className="flex-1" loading={busy === `${o.id}-approve`} onClick={() => void act(o, "approve")}><CheckCircle2 className="size-4" />{t("approve_release")}</Button>
                        <Button className="flex-1" variant="secondary" loading={busy === `${o.id}-cancel`} onClick={() => void act(o, "cancel")}><Ban className="size-4" />{t("cancel_refund")}</Button>
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
