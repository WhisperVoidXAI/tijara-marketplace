"use client";

import Link from "next/link";
import { useState } from "react";
import { MessageSquareReply, MessageSquareText, PackageCheck } from "lucide-react";
import { Stars } from "@/components/product";
import { Button, Card, EmptyState, PageHeader, Segmented, Select, Skeleton, Textarea } from "@/components/ui";
import { api, ApiError, qs } from "@/lib/api";
import { useLive, useLocale } from "@/lib/providers";
import type { Review } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { ago, cn, num, thumb, title } from "@/lib/utils";

function ReplyBox({ review, onDone }: { review: Review; onDone: (r: Review) => void }) {
  const { t } = useLocale();
  const { toast } = useLive();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    try {
      const r = await api<Review>(`/api/vendor/reviews/${review.id}/reply`, { method: "POST", json: { reply: text } });
      toast({ title: t("reply_sent"), tone: "green" });
      onDone({ ...review, reply: r.reply });
    } catch (err) {
      toast({ title: t("error_title"), body: err instanceof ApiError ? err.message : String(err), tone: "red" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
      <Textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("reply")} className="flex-1" dir="auto" />
      <Button size="sm" loading={busy} disabled={text.trim().length < 2} onClick={() => void send()}><MessageSquareReply className="size-4" />{t("reply")}</Button>
    </div>
  );
}

export default function VendorReviewsPage() {
  const { t, locale } = useLocale();
  const [unanswered, setUnanswered] = useState("1");
  const [rating, setRating] = useState("");
  const { data, setData } = useApi<Review[]>(`/api/vendor/reviews${qs({ unanswered: unanswered === "1" ? true : null, rating: rating || null })}`);
  return (
    <div>
      <PageHeader title={t("nav_reviews")} subtitle={t("reviews_sub")} />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Segmented value={unanswered} onChange={setUnanswered} options={[{ value: "1", label: t("unanswered") }, { value: "", label: t("all") }]} />
        <Select value={rating} onChange={(e) => setRating(e.target.value)} className="w-40">
          <option value="">{t("all")} ★</option>
          {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} ★</option>)}
        </Select>
      </div>
      {!data ? <Skeleton className="h-96" /> : data.length === 0 ? <EmptyState icon={<MessageSquareText className="size-6" />} title={t("no_reviews")} /> : (
        <div className="space-y-3">
          {data.map((r) => (
            <Card key={r.id} className={cn("p-5", r.rating <= 2 && !r.reply && "border-rose-200 dark:border-rose-500/30")}>
              <div className="flex flex-wrap items-start gap-4">
                {r.product && (
                  <Link href={`/product/${r.product.id}`} className="flex w-full items-center gap-3 sm:w-64">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {r.product.image && <img src={thumb(r.product.image, 96)} alt="" className="size-12 rounded-xl object-cover" />}
                    <span className="line-clamp-2 text-sm font-medium">{title(r.product, locale)}</span>
                  </Link>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><Stars value={r.rating} /><p className="font-semibold">{r.title}</p></div>
                  <p className="mt-1 text-sm leading-relaxed" dir="auto">{r.body}</p>
                  <p className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted">
                    <span className="font-medium text-ink">{r.user_name}</span><span>{ago(r.created_at, locale)}</span>
                    {r.verified && <span className="flex items-center gap-1 text-emerald-600"><PackageCheck className="size-3.5" />{t("verified_purchase")}</span>}
                    <span>{t("helpful")} {num(r.helpful, locale)}</span>
                  </p>
                  {r.reply ? (
                    <div className="mt-3 rounded-2xl border-s-4 border-brand-500 bg-surface-2 p-3 text-sm"><p className="mb-1 text-xs font-semibold text-brand-600 dark:text-brand-300">{t("seller_reply")}</p><p dir="auto">{r.reply}</p></div>
                  ) : <ReplyBox review={r} onDone={(next) => setData(data.map((x) => (x.id === next.id ? next : x)))} />}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
