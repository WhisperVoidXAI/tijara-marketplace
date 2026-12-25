"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Ban, CheckCircle2, MapPin, MessageSquarePlus, Phone, RotateCcw, Star, Truck } from "lucide-react";
import { Stepper } from "@/components/parcel";
import { Totals } from "@/components/summary";
import { VendorParcel } from "@/components/vendor-parcel";
import { Badge, Button, Card, ErrorState, Field, Input, Modal, Select, Skeleton, Textarea } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import type { DictKey } from "@/lib/i18n-dict";
import { useAuth, useLive, useLocale } from "@/lib/providers";
import { FS_TONE, fsKey, pmKey, psKey } from "@/lib/status";
import type { Notification, Order, OrderItem, StoreOrder } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { cn, dateTime, money, name, num, thumb } from "@/lib/utils";

const REASONS = ["damaged", "not_as_described", "wrong_item", "size", "changed_mind", "other"] as const;

function ReturnModal({ item, onClose, onDone }: { item: OrderItem; onClose: () => void; onDone: () => void }) {
  const { t, locale } = useLocale();
  const { toast } = useLive();
  const [reason, setReason] = useState<(typeof REASONS)[number]>("damaged");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      await api("/api/returns", { method: "POST", json: { item_id: item.id, reason, note } });
      toast({ title: t("return_sent"), tone: "green" });
      onDone();
    } catch (err) {
      toast({ title: t("error_title"), body: err instanceof ApiError ? err.message : String(err), tone: "red" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open onClose={onClose} title={t("request_return")}>
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {item.image && <img src={thumb(item.image, 96)} alt="" className="size-12 rounded-xl object-cover" />}
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{locale === "ar" ? item.title_ar : item.title}</p><p className="text-xs text-muted">{t("refund_of")}: <b>{money(item.refund_amount, locale)}</b></p></div>
        </div>
        <Field label={t("return_reason")}>
          <Select value={reason} onChange={(e) => setReason(e.target.value as (typeof REASONS)[number])}>{REASONS.map((r) => <option key={r} value={r}>{t(`reason_${r}` as DictKey)}</option>)}</Select>
        </Field>
        <Field label={t("return_note")}><Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></Field>
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>{t("cancel")}</Button><Button loading={busy} onClick={() => void submit()}><RotateCcw className="size-4" />{t("request_return")}</Button></div>
      </div>
    </Modal>
  );
}

function ReviewModal({ item, onClose, onDone }: { item: OrderItem; onClose: () => void; onDone: () => void }) {
  const { t, locale } = useLocale();
  const { toast } = useLive();
  const [rating, setRating] = useState(5);
  const [hover, setHover] = useState(0);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      await api("/api/reviews", { method: "POST", json: { item_id: item.id, rating, title, body } });
      toast({ title: t("review_thanks"), tone: "green", link: `/product/${item.product_id}` });
      onDone();
    } catch (err) {
      toast({ title: t("error_title"), body: err instanceof ApiError ? err.message : String(err), tone: "red" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open onClose={onClose} title={t("write_review")}>
      <div className="space-y-4">
        <p className="text-sm font-medium">{locale === "ar" ? item.title_ar : item.title}</p>
        <div className="flex gap-1" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} onMouseEnter={() => setHover(n)} onClick={() => setRating(n)} aria-label={`${n}`}>
              <Star className={cn("size-9 transition", n <= (hover || rating) ? "fill-amber-400 text-amber-400" : "text-line")} />
            </button>
          ))}
        </div>
        <Field label={t("review_title")}><Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} /></Field>
        <Field label={t("review_body")}><Textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} maxLength={3000} /></Field>
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>{t("cancel")}</Button><Button loading={busy} onClick={() => void submit()}>{t("write_review")}</Button></div>
      </div>
    </Modal>
  );
}

function Parcel({ order, so, onCancel, onAction }: { order: Order; so: StoreOrder; onCancel: (so: StoreOrder) => void; onAction: (kind: "return" | "review", item: OrderItem) => void }) {
  const { t, locale } = useLocale();
  const canCancel = so.status === "pending" || so.status === "on_hold";
  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-muted">{t("shipped_by")}</p>
          <Link href={`/store/${so.store.slug}`} className="font-semibold hover:text-brand-600">{name(so.store, locale)}</Link>
        </div>
        <div className="flex items-center gap-2">
          {so.tracking_number && <span className="flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1 text-xs"><Truck className="size-3.5" />{so.carrier} · <span className="font-mono">{so.tracking_number}</span></span>}
          <Badge tone={FS_TONE[so.status]}>{t(fsKey(so.status))}</Badge>
        </div>
      </div>
      <div className="mt-5"><Stepper status={so.status} events={so.events} /></div>
      <ul className="mt-5 divide-y divide-line">
        {so.items.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center gap-4 py-4">
            <Link href={`/product/${i.product_id}`} className="size-16 shrink-0 overflow-hidden rounded-2xl bg-surface-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {i.image && <img src={thumb(i.image, 160)} alt="" className="size-full object-cover" />}
            </Link>
            <div className="min-w-0 flex-1">
              <Link href={`/product/${i.product_id}`} className="line-clamp-1 font-medium hover:text-brand-600">{locale === "ar" ? i.title_ar : i.title}</Link>
              <p className="text-sm text-muted">{i.variant_label} · {money(i.unit_price, locale)} × {num(i.quantity, locale)}</p>
              {i.return && <Badge tone={i.return.status === "refunded" ? "green" : i.return.status === "rejected" ? "gray" : "amber"} className="mt-1">{t("nav_returns")}: {t(`rstatus_${i.return.status}` as DictKey)} · {money(i.return.amount, locale)}</Badge>}
            </div>
            <span className="font-semibold tabular-nums">{money(i.line_total, locale)}</span>
            <div className="flex w-full gap-2 sm:w-auto">
              {i.reviewable && <Button size="sm" variant="secondary" onClick={() => onAction("review", i)}><MessageSquarePlus className="size-3.5" />{t("write_review")}</Button>}
              {i.review_id && <span className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="size-3.5" />{t("reviewed")}</span>}
              {i.returnable && <Button size="sm" variant="ghost" onClick={() => onAction("return", i)}><RotateCcw className="size-3.5" />{t("request_return")}</Button>}
            </div>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-sm">
        <span className="text-muted">{t("parcel")} · {t("total")} <b className="text-ink">{money(so.total, locale)}</b></span>
        {canCancel && order.status !== "cancelled" && <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => onCancel(so)}><Ban className="size-3.5" />{t("cancel_parcel")}</Button>}
      </div>
    </Card>
  );
}

function CustomerOrder({ id }: { id: string }) {
  const { t, locale } = useLocale();
  const { toast } = useLive();
  const { data: order, error, reload, setData } = useApi<Order>(`/api/orders/${id}`);
  const [modal, setModal] = useState<{ kind: "return" | "review"; item: OrderItem } | null>(null);

  useEffect(() => {
    const refresh = () => reload();
    window.addEventListener("tijara:notification", refresh);
    return () => window.removeEventListener("tijara:notification", refresh);
  }, [reload]);

  const cancel = async (so: StoreOrder) => {
    if (!order || !window.confirm(t("cancel_confirm"))) return;
    try {
      setData(await api<Order>(`/api/orders/${order.id}/parcels/${so.id}/cancel`, { method: "POST" }));
      toast({ title: t("parcel_cancelled"), tone: "green" });
    } catch (err) {
      toast({ title: t("error_title"), body: err instanceof ApiError ? err.message : String(err), tone: "red" });
    }
  };

  if (error) return <ErrorState message={error} onRetry={reload} title={t("error_title")} retry={t("retry")} />;
  if (!order) return <div className="space-y-4"><Skeleton className="h-12 w-80" /><Skeleton className="h-72" /></div>;
  return (
    <div className="space-y-6">
      <Link href="/app/orders" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="flip-rtl size-4" />{t("my_orders")}</Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-mono text-2xl font-bold">{order.number}</h1>
          <p className="text-sm text-muted">{t("placed_on")} {dateTime(order.created_at, locale)}</p>
        </div>
        <Badge tone={FS_TONE[order.status]} className="text-sm">{t(fsKey(order.status))}</Badge>
      </div>
      {order.status === "on_hold" && <p className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">{t("order_held_sub")}</p>}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          {order.store_orders.map((so) => <Parcel key={so.id} order={order} so={so} onCancel={(s) => void cancel(s)} onAction={(kind, item) => setModal({ kind, item })} />)}
        </div>
        <div className="space-y-4 lg:sticky lg:top-24">
          <Card className="p-6">
            <p className="mb-4 font-semibold">{t("order_summary")}</p>
            <Totals subtotal={order.subtotal} shipping={order.shipping} discount={order.discount} total={order.total} refunded={order.refunded} />
            <div className="mt-4 space-y-1 border-t border-line pt-4 text-sm">
              <p className="flex justify-between"><span className="text-muted">{t("payment_method")}</span><span>{t(pmKey(order.payment_method))}</span></p>
              <p className="flex justify-between"><span className="text-muted">{t("status")}</span><span>{t(psKey(order.payment_status))}</span></p>
              {order.coupon_code && <p className="flex justify-between"><span className="text-muted">{t("coupon")}</span><span className="font-mono">{order.coupon_code}</span></p>}
            </div>
          </Card>
          <Card className="p-6 text-sm">
            <p className="mb-3 font-semibold">{t("ship_to")}</p>
            <p className="font-medium">{order.address.name}</p>
            <p className="mt-1 flex items-start gap-1.5 text-muted"><MapPin className="mt-0.5 size-3.5 shrink-0" />{order.address.street}, {order.address.area}, {order.address.city}</p>
            <p className="mt-1 flex items-center gap-1.5 text-muted" dir="ltr"><Phone className="size-3.5" />{order.address.phone}</p>
          </Card>
        </div>
      </div>
      {modal?.kind === "return" && <ReturnModal item={modal.item} onClose={() => setModal(null)} onDone={() => { setModal(null); reload(); }} />}
      {modal?.kind === "review" && <ReviewModal item={modal.item} onClose={() => setModal(null)} onDone={() => { setModal(null); reload(); }} />}
    </div>
  );
}

function VendorOrder({ id }: { id: string }) {
  const { t } = useLocale();
  const { data, error, reload, setData } = useApi<StoreOrder>(`/api/vendor/orders/${id}`);
  useEffect(() => {
    const refresh = (e: Event) => { if ((e as CustomEvent<Notification>).detail.kind === "order") reload(); };
    window.addEventListener("tijara:notification", refresh);
    return () => window.removeEventListener("tijara:notification", refresh);
  }, [reload]);
  if (error) return <ErrorState message={error} onRetry={reload} title={t("error_title")} retry={t("retry")} />;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href="/app/orders" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="flip-rtl size-4" />{t("nav_orders")}</Link>
      <Card className="p-6">{data ? <VendorParcel so={data} onChange={setData} /> : <Skeleton className="h-96" />}</Card>
    </div>
  );
}

export default function OrderPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  if (!user) return null;
  return user.role === "vendor" ? <VendorOrder id={id} /> : <CustomerOrder id={id} />;
}
