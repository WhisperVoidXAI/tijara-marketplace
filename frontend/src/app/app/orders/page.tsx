"use client";

import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ChevronRight, Receipt, Search } from "lucide-react";
import { VendorParcel } from "@/components/vendor-parcel";
import { Badge, Card, Drawer, EmptyState, Input, PageHeader, Segmented, Skeleton } from "@/components/ui";
import { qs } from "@/lib/api";
import { useAuth, useLocale } from "@/lib/providers";
import { FS_TONE, fsKey, pmKey } from "@/lib/status";
import type { Notification, Order, StoreOrder } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { cn, ago, day, money, name, num, thumb } from "@/lib/utils";

const FILTERS = ["", "on_hold", "pending", "processing", "shipped", "delivered", "cancelled"] as const;

function CustomerOrders() {
  const { t, locale } = useLocale();
  const [status, setStatus] = useState("");
  const { data } = useApi<{ items: Order[]; total: number }>(`/api/orders${qs({ status: status || null, size: 50 })}`);
  return (
    <div>
      <PageHeader title={t("my_orders")} subtitle={t("my_orders_sub")} />
      <Segmented value={status} onChange={setStatus} className="mb-5 max-w-full overflow-x-auto"
        options={FILTERS.filter((f) => f !== "on_hold").map((f) => ({ value: f, label: f ? t(fsKey(f)) : t("all") }))} />
      {!data ? <Skeleton className="h-96" /> : data.items.length === 0 ? <EmptyState icon={<Receipt className="size-6" />} title={t("no_orders")} /> : (
        <ul className="space-y-3">
          {data.items.map((o) => (
            <li key={o.id}>
              <Link href={`/app/orders/${o.id}`}>
                <Card className="flex flex-wrap items-center gap-4 p-4 transition hover:-translate-y-0.5 hover:shadow-lift sm:p-5">
                  <div className="flex -space-x-3 rtl:space-x-reverse">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {o.images.slice(0, 4).map((img, i) => img && <img key={i} src={thumb(img, 120)} alt="" className="size-14 rounded-2xl border-2 border-surface object-cover" />)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-mono font-semibold">{o.number}</p>
                    <p className="text-sm text-muted">{day(o.created_at, locale)} · {num(o.items_count, locale)} {t("items")} · {o.store_orders.map((s) => name(s.store, locale)).join("، ")}</p>
                  </div>
                  <Badge tone={FS_TONE[o.status]}>{t(fsKey(o.status))}</Badge>
                  <div className="w-28 text-end"><p className="font-display text-lg font-extrabold">{money(o.total, locale)}</p><p className="text-xs text-muted">{t(pmKey(o.payment_method))}</p></div>
                  <ChevronRight className="flip-rtl size-5 text-muted" />
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function VendorOrders() {
  const { t, locale } = useLocale();
  const params = useSearchParams();
  const router = useRouter();
  const [status, setStatus] = useState(params.get("status") ?? "");
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState<StoreOrder | null>(null);
  const { data, reload, setData } = useApi<{ items: StoreOrder[]; total: number; counts: Record<string, number> }>(`/api/vendor/orders${qs({ status: status || null, q: term || null, size: 100 })}`);

  useEffect(() => {
    const timer = setTimeout(() => setTerm(q.trim()), 250);
    return () => clearTimeout(timer);
  }, [q]);
  useEffect(() => {
    const refresh = (e: Event) => { if ((e as CustomEvent<Notification>).detail.kind === "order") reload(); };
    window.addEventListener("tijara:notification", refresh);
    return () => window.removeEventListener("tijara:notification", refresh);
  }, [reload]);

  const update = (so: StoreOrder) => {
    setOpen(so);
    if (data) setData({ ...data, items: data.items.map((x) => (x.id === so.id ? so : x)) });
  };
  const counts = data?.counts ?? {};
  return (
    <div>
      <PageHeader title={t("nav_orders")} subtitle={t("orders_sub_vendor")} />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="flex max-w-full gap-1 overflow-x-auto rounded-xl border border-line bg-surface-2/70 p-1 scrollbar-none">
          {FILTERS.filter((f) => f !== "on_hold").map((f) => (
            <button key={f} onClick={() => { setStatus(f); router.replace(f ? `/app/orders?status=${f}` : "/app/orders"); }}
              className={cn("flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition", status === f ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink")}>
              {f ? t(fsKey(f)) : t("all")}
              {f && counts[f] ? <span className={cn("rounded-full px-1.5 text-[11px] font-bold", f === "pending" ? "bg-coral-500 text-white" : "bg-line text-muted")}>{num(counts[f], locale)}</span> : null}
            </button>
          ))}
        </div>
        <div className="relative ms-auto w-full sm:w-72">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search_orders")} className="ps-9" />
        </div>
      </div>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-surface-2/70 text-start text-xs uppercase tracking-wide text-muted">
              <tr>{["order_number", "customer", "date", "items", "amount", "your_net", "status"].map((h) => <th key={h} className="px-4 py-3 text-start font-semibold">{t(h as "status")}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {!data && Array.from({ length: 8 }, (_, i) => <tr key={i}><td colSpan={7} className="p-3"><Skeleton className="h-8" /></td></tr>)}
              {data?.items.map((so) => (
                <tr key={so.id} onClick={() => setOpen(so)} className="cursor-pointer transition hover:bg-surface-2/60">
                  <td className="px-4 py-3 font-mono font-semibold">{so.number}</td>
                  <td className="px-4 py-3"><p className="font-medium">{so.customer?.name}</p><p className="text-xs text-muted">{so.customer?.city}</p></td>
                  <td className="px-4 py-3 text-muted">{ago(so.created_at, locale)}</td>
                  <td className="px-4 py-3">
                    <div className="flex -space-x-2 rtl:space-x-reverse">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {so.items.slice(0, 3).map((i) => i.image && <img key={i.id} src={thumb(i.image, 80)} alt="" className="size-8 rounded-lg border-2 border-surface object-cover" />)}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-semibold tabular-nums">{money(so.total, locale)}</td>
                  <td className="px-4 py-3 tabular-nums text-emerald-600 dark:text-emerald-400">{money(so.net ?? 0, locale)}</td>
                  <td className="px-4 py-3"><Badge tone={FS_TONE[so.status]}>{t(fsKey(so.status))}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data && data.items.length === 0 && <p className="p-10 text-center text-sm text-muted">{t("no_orders")}</p>}
      </Card>
      <Drawer open={!!open} onClose={() => setOpen(null)} title={open ? `${t("parcel")} ${open.number}` : ""}>
        {open && <VendorParcel so={open} onChange={update} />}
      </Drawer>
    </div>
  );
}

export default function OrdersPage() {
  const { user } = useAuth();
  return <Suspense>{user?.role === "vendor" ? <VendorOrders /> : <CustomerOrders />}</Suspense>;
}
