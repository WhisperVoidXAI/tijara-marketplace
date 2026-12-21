"use client";

import { useState } from "react";
import { Ban, CheckCircle2, MapPin, PackageCheck, Phone, Truck } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useLive, useLocale } from "@/lib/providers";
import { FS_TONE, fsKey, pmKey, psKey } from "@/lib/status";
import type { StoreOrder } from "@/lib/types";
import { money, num, thumb } from "@/lib/utils";
import { Timeline } from "./parcel";
import { Badge, Button, Field, Input, Select } from "./ui";

const CARRIERS = ["Aramex", "SMSA", "Jordan Post", "Naqel"];

/** Everything a seller needs to fulfil one parcel, with the next action front and centre. */
export function VendorParcel({ so, onChange }: { so: StoreOrder; onChange: (so: StoreOrder) => void }) {
  const { t, locale } = useLocale();
  const { toast } = useLive();
  const [busy, setBusy] = useState<string | null>(null);
  const [carrier, setCarrier] = useState(CARRIERS[0]);
  const [tracking, setTracking] = useState("");

  const act = async (action: string, json?: unknown) => {
    setBusy(action);
    try {
      const next = await api<StoreOrder>(`/api/vendor/orders/${so.id}/${action}`, { method: "POST", json: json ?? {} });
      onChange(next);
      toast({ title: t("order_updated"), body: `${next.number} · ${t(fsKey(next.status))}`, tone: "green" });
    } catch (err) {
      toast({ title: t("error_title"), body: err instanceof ApiError ? err.message : String(err), tone: "red" });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="font-mono text-lg font-bold">{so.number}</p><p className="text-xs text-muted">{new Date(so.created_at).toLocaleString(locale === "ar" ? "ar-JO-u-nu-latn" : "en-GB")}</p></div>
        <Badge tone={FS_TONE[so.status]}>{t(fsKey(so.status))}</Badge>
      </div>

      {so.status === "pending" && (
        <div className="flex gap-2">
          <Button className="flex-1" loading={busy === "accept"} onClick={() => void act("accept")}><CheckCircle2 className="size-4" />{t("accept")}</Button>
          <Button variant="danger" loading={busy === "cancel"} onClick={() => void act("cancel", { note: null })}><Ban className="size-4" />{t("cancel_order")}</Button>
        </div>
      )}
      {so.status === "processing" && (
        <div className="space-y-3 rounded-2xl border border-line p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("carrier")}><Select value={carrier} onChange={(e) => setCarrier(e.target.value)}>{CARRIERS.map((c) => <option key={c}>{c}</option>)}</Select></Field>
            <Field label={t("tracking_number")}><Input value={tracking} onChange={(e) => setTracking(e.target.value)} dir="ltr" /></Field>
          </div>
          <div className="flex gap-2">
            <Button className="flex-1" loading={busy === "ship"} onClick={() => void act("ship", { carrier, tracking_number: tracking || null })}><Truck className="size-4" />{t("mark_shipped")}</Button>
            <Button variant="danger" loading={busy === "cancel"} onClick={() => void act("cancel", { note: null })}><Ban className="size-4" /></Button>
          </div>
        </div>
      )}
      {so.status === "shipped" && (
        <div className="space-y-2">
          <p className="text-sm text-muted">{so.carrier} · <span className="font-mono">{so.tracking_number}</span></p>
          <Button className="w-full" loading={busy === "deliver"} onClick={() => void act("deliver")}><PackageCheck className="size-4" />{t("mark_delivered")}</Button>
        </div>
      )}

      <ul className="divide-y divide-line rounded-2xl border border-line">
        {so.items.map((i) => (
          <li key={i.id} className="flex items-center gap-3 p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {i.image && <img src={thumb(i.image, 96)} alt="" className="size-12 rounded-xl object-cover" />}
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{locale === "ar" ? i.title_ar : i.title}</p><p className="text-xs text-muted">{i.variant_label} · ×{num(i.quantity, locale)}</p></div>
            <span className="text-sm font-semibold tabular-nums">{money(i.line_total, locale)}</span>
          </li>
        ))}
      </ul>

      <dl className="space-y-2 rounded-2xl bg-surface-2 p-4 text-sm">
        <div className="flex justify-between"><dt className="text-muted">{t("subtotal")}</dt><dd>{money(so.subtotal, locale)}</dd></div>
        <div className="flex justify-between"><dt className="text-muted">{t("shipping")}</dt><dd>{money(so.shipping, locale)}</dd></div>
        {!!so.store_discount && <div className="flex justify-between"><dt className="text-muted">{t("store_discount")}</dt><dd>−{money(so.store_discount, locale)}</dd></div>}
        {!!so.platform_discount && <div className="flex justify-between"><dt className="text-muted">{t("platform_discount")}</dt><dd className="text-muted">−{money(so.platform_discount, locale)}</dd></div>}
        <div className="flex justify-between"><dt className="text-muted">{t("commission")}</dt><dd>−{money(so.commission ?? 0, locale)}</dd></div>
        <div className="flex justify-between border-t border-line pt-2 font-semibold"><dt>{t("your_net")}</dt><dd className="text-emerald-600 dark:text-emerald-400">{money(so.net ?? 0, locale)}</dd></div>
        <div className="flex justify-between text-xs"><dt className="text-muted">{t("payment_method")}</dt><dd>{so.payment_method ? t(pmKey(so.payment_method)) : ""} · {so.payment_status ? t(psKey(so.payment_status)) : ""}</dd></div>
      </dl>

      {so.address && (
        <div className="rounded-2xl border border-line p-4 text-sm">
          <p className="mb-2 font-semibold">{t("ship_to")}</p>
          <p>{so.address.name}</p>
          <p className="flex items-center gap-1.5 text-muted"><MapPin className="size-3.5" />{so.address.street}, {so.address.area}, {so.address.city}</p>
          <p className="flex items-center gap-1.5 text-muted" dir="ltr"><Phone className="size-3.5" />{so.address.phone}</p>
          {so.address.notes && <p className="mt-1 text-xs text-muted">“{so.address.notes}”</p>}
        </div>
      )}

      <div><p className="mb-3 text-sm font-semibold">{t("timeline")}</p><Timeline events={so.events} /></div>
    </div>
  );
}
