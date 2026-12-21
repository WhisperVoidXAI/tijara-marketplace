"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { CategoryIcon, CATEGORY_TINT } from "@/components/icons";
import { Button, Card, Input, PageHeader, Skeleton } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useLive, useLocale } from "@/lib/providers";
import type { Category } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { cn, money, name, num, pct } from "@/lib/utils";

type Row = Category & { gmv_90d: number; commission_90d: number; products: number; children: Category[] };

function RateEditor({ cat, onSaved }: { cat: Row; onSaved: (rate: number) => void }) {
  const { t } = useLocale();
  const { toast } = useLive();
  const [value, setValue] = useState(String(Math.round(cat.commission_rate * 1000) / 10));
  const [busy, setBusy] = useState(false);
  const dirty = Number(value) / 100 !== cat.commission_rate;
  const save = async () => {
    setBusy(true);
    try {
      const rate = Number(value) / 100;
      await api(`/api/admin/categories/${cat.id}`, { method: "PATCH", json: { commission_rate: rate } });
      toast({ title: t("rate_saved"), tone: "green" });
      onSaved(rate);
    } catch (err) {
      toast({ title: t("error_title"), body: err instanceof ApiError ? err.message : String(err), tone: "red" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex items-center gap-2">
      <div className="relative w-24"><Input type="number" min={0} max={50} step={0.5} value={value} onChange={(e) => setValue(e.target.value)} dir="ltr" className="pe-7" aria-label={t("commission_rate")} /><span className="absolute end-3 top-1/2 -translate-y-1/2 text-sm text-muted">%</span></div>
      <Button size="sm" variant={dirty ? "primary" : "ghost"} disabled={!dirty} loading={busy} onClick={() => void save()} aria-label={t("save")}><Check className="size-4" /></Button>
    </div>
  );
}

export default function CategoriesPage() {
  const { t, locale } = useLocale();
  const { data, setData } = useApi<Row[]>("/api/admin/categories");
  const total = (data ?? []).reduce((a, c) => a + c.commission_90d, 0);
  return (
    <div>
      <PageHeader title={t("nav_categories")} subtitle={t("categories_sub")} />
      {!data ? <Skeleton className="h-96" /> : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.map((c) => (
            <Card key={c.id} className="p-5">
              <div className="flex items-start gap-4">
                <div className={cn("grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-white", CATEGORY_TINT[c.slug])}><CategoryIcon name={c.icon} className="size-6" /></div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{name(c, locale)}</p>
                  <p className="text-xs text-muted">{num(c.products, locale)} {t("products_word")} · {c.children.map((x) => name(x, locale)).join("، ")}</p>
                </div>
                <RateEditor cat={c} onSaved={(rate) => setData(data.map((x) => (x.id === c.id ? { ...x, commission_rate: rate, commission_90d: x.gmv_90d * rate } : x)))} />
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
                <div className="rounded-2xl bg-surface-2 p-3"><dd className="font-bold">{money(c.gmv_90d, locale, { compact: true })}</dd><dt className="text-[11px] text-muted">{t("gmv_90d")}</dt></div>
                <div className="rounded-2xl bg-surface-2 p-3"><dd className="font-bold">{money(c.commission_90d, locale, { compact: true })}</dd><dt className="text-[11px] text-muted">{t("commission_90d")}</dt></div>
                <div className="rounded-2xl bg-surface-2 p-3"><dd className="font-bold">{pct(total ? (c.commission_90d / total) * 100 : 0, locale, 0)}</dd><dt className="text-[11px] text-muted">{t("take")}</dt></div>
              </dl>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
