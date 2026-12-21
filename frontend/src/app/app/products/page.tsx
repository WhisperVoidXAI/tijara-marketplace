"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Archive, ExternalLink, Gauge, Package, Pencil, Plus, Search, Sparkles, Trash2, Zap } from "lucide-react";
import { Badge, Button, Card, EmptyState, Field, Input, Modal, PageHeader, Segmented, Select, Skeleton, Textarea } from "@/components/ui";
import { api, ApiError, qs } from "@/lib/api";
import type { DictKey } from "@/lib/i18n-dict";
import { useLive, useLocale } from "@/lib/providers";
import type { Category, VendorProduct } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { cn, money, name, num, thumb, title } from "@/lib/utils";

interface Draft {
  id?: number; category_id: number; title_en: string; title_ar: string; brand: string; description_en: string; description_ar: string;
  price: string; compare_at: string; images: string; attributes: string; tags: string; status: "active" | "draft" | "archived";
  variants: { id?: number; options: string; price_delta: string; stock: string }[];
}
interface PriceCheck { position: "above" | "below" | "competitive" | "unknown"; median?: number; suggested_low?: number; suggested_high?: number; vs_median_pct?: number; percentile?: number; peers: number; compared_with: { id: number; title_en: string; title_ar: string; price: number; store: string }[] }

const toLines = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `${k}: ${v}`).join("\n");
const fromLines = (s: string) => Object.fromEntries(s.split("\n").map((l) => l.split(/:(.*)/s).map((x) => x.trim())).filter(([k, v]) => k && v).map(([k, v]) => [k, v]));
const optsToText = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `${k}=${v}`).join(", ");
const textToOpts = (s: string) => Object.fromEntries(s.split(",").map((p) => p.split("=").map((x) => x.trim())).filter(([k, v]) => k && v));

function blank(categoryId: number): Draft {
  return { category_id: categoryId, title_en: "", title_ar: "", brand: "", description_en: "", description_ar: "", price: "", compare_at: "", images: "", attributes: "", tags: "", status: "active", variants: [{ options: "", price_delta: "0", stock: "10" }] };
}

function Editor({ productId, cats, onClose, onSaved }: { productId: number | null; cats: Category[]; onClose: () => void; onSaved: () => void }) {
  const { t, locale } = useLocale();
  const { toast } = useLive();
  const subs = cats.flatMap((c) => (c.children ?? []).map((x) => ({ ...x, parent: c })));
  const [d, setD] = useState<Draft | null>(productId ? null : blank(subs[0]?.id ?? 0));
  const [busy, setBusy] = useState<string | null>(null);
  const [check, setCheck] = useState<PriceCheck | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!productId) return;
    api<VendorProduct>(`/api/vendor/products/${productId}`).then((p) => setD({
      id: p.id, category_id: p.category_id, title_en: p.title_en, title_ar: p.title_ar, brand: p.brand,
      description_en: p.description_en ?? "", description_ar: p.description_ar ?? "", price: String(p.price), compare_at: p.compare_at ? String(p.compare_at) : "",
      images: (p.images ?? []).join("\n"), attributes: toLines(p.attributes ?? {}), tags: (p.tags ?? []).join(", "), status: p.status,
      variants: p.variants.map((v) => ({ id: v.id, options: optsToText(v.options), price_delta: String(v.price_delta), stock: String(v.stock) })),
    })).catch((e) => setError(String(e)));
  }, [productId]);

  if (!d) return <Modal open onClose={onClose} title={t("edit_product")} wide><Skeleton className="h-96" /></Modal>;
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD({ ...d, [k]: v });

  const aiWrite = async () => {
    setBusy("ai");
    try {
      const res = await api<{ description_en: string; description_ar: string }>("/api/vendor/ai/describe", { method: "POST", json: { title_en: d.title_en, title_ar: d.title_ar, brand: d.brand, category_id: d.category_id, attributes: fromLines(d.attributes) } });
      setD({ ...d, description_en: res.description_en, description_ar: res.description_ar });
      toast({ title: t("ai_written"), tone: "green" });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  };
  const priceCheck = async () => {
    setBusy("price");
    try {
      setCheck(await api<PriceCheck>("/api/vendor/ai/price-check", { method: "POST", json: { title_en: d.title_en, category_id: d.category_id, price: Number(d.price), product_id: d.id ?? null } }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("save");
    setError(null);
    const body = {
      category_id: d.category_id, title_en: d.title_en, title_ar: d.title_ar, brand: d.brand, description_en: d.description_en, description_ar: d.description_ar,
      price: Number(d.price), compare_at: d.compare_at ? Number(d.compare_at) : null,
      images: d.images.split("\n").map((s) => s.trim()).filter(Boolean), attributes: fromLines(d.attributes),
      tags: d.tags.split(",").map((s) => s.trim()).filter(Boolean), status: d.status,
      variants: d.variants.map((v) => ({ id: v.id ?? null, options: textToOpts(v.options), price_delta: Number(v.price_delta) || 0, stock: Number(v.stock) || 0 })),
    };
    try {
      await api(d.id ? `/api/vendor/products/${d.id}` : "/api/vendor/products", { method: d.id ? "PUT" : "POST", json: body });
      toast({ title: t("product_saved"), tone: "green" });
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  };

  const pos: Record<PriceCheck["position"], [DictKey, string]> = {
    above: ["price_above", "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-200"],
    below: ["price_below", "bg-sky-50 text-sky-800 dark:bg-sky-500/10 dark:text-sky-200"],
    competitive: ["price_competitive", "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200"],
    unknown: ["price_unknown", "bg-surface-2 text-muted"],
  };

  return (
    <Modal open onClose={onClose} title={d.id ? t("edit_product") : t("new_product")} wide>
      <form onSubmit={save} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("title_en")}><Input required minLength={3} value={d.title_en} onChange={(e) => set("title_en", e.target.value)} dir="ltr" /></Field>
          <Field label={t("title_ar")}><Input required minLength={2} value={d.title_ar} onChange={(e) => set("title_ar", e.target.value)} dir="rtl" /></Field>
          <Field label={t("brand_f")}><Input value={d.brand} onChange={(e) => set("brand", e.target.value)} /></Field>
          <Field label={t("sub_category")}>
            <Select value={d.category_id} onChange={(e) => set("category_id", Number(e.target.value))}>
              {cats.map((c) => <optgroup key={c.id} label={name(c, locale)}>{(c.children ?? []).map((x) => <option key={x.id} value={x.id}>{name(x, locale)}</option>)}</optgroup>)}
            </Select>
          </Field>
          <Field label={t("sale_price")}><Input required type="number" min="0.01" step="0.01" value={d.price} onChange={(e) => set("price", e.target.value)} dir="ltr" /></Field>
          <Field label={t("list_price")}><Input type="number" min="0" step="0.01" value={d.compare_at} onChange={(e) => set("compare_at", e.target.value)} dir="ltr" /></Field>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" loading={busy === "price"} disabled={!d.title_en || !d.price} onClick={() => void priceCheck()}><Gauge className="size-4" />{t("price_check")}</Button>
          <Button type="button" variant="secondary" loading={busy === "ai"} disabled={d.title_en.length < 3} onClick={() => void aiWrite()}><Sparkles className="size-4 text-brand-500" />{t("ai_write")}</Button>
        </div>
        {check && (
          <div className={cn("rounded-2xl p-4 text-sm", pos[check.position][1])}>
            <p className="font-semibold">{t(pos[check.position][0])}</p>
            {check.suggested_low != null && check.suggested_high != null && <p className="mt-1">{t("suggested_range")}: <b>{money(check.suggested_low, locale)} – {money(check.suggested_high, locale)}</b>{check.median != null && <> · {t("median")} {money(check.median, locale)}</>}</p>}
            {check.compared_with.length > 0 && <ul className="mt-2 space-y-0.5 text-xs opacity-80">{check.compared_with.map((p) => <li key={p.id}>{title(p, locale)} · {p.store} · {money(p.price, locale)}</li>)}</ul>}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("description_en")}><Textarea rows={5} value={d.description_en} onChange={(e) => set("description_en", e.target.value)} dir="ltr" /></Field>
          <Field label={t("description_ar")}><Textarea rows={5} value={d.description_ar} onChange={(e) => set("description_ar", e.target.value)} dir="rtl" /></Field>
          <Field label={t("attributes")} hint={t("attr_hint")}><Textarea rows={4} value={d.attributes} onChange={(e) => set("attributes", e.target.value)} /></Field>
          <Field label={t("image_urls")}><Textarea rows={4} value={d.images} onChange={(e) => set("images", e.target.value)} dir="ltr" placeholder="https://images.unsplash.com/…" /></Field>
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between"><p className="text-sm font-semibold">{t("variants")}</p>
            <Button type="button" size="sm" variant="ghost" onClick={() => set("variants", [...d.variants, { options: "", price_delta: "0", stock: "0" }])}><Plus className="size-3.5" />{t("add_variant")}</Button></div>
          <div className="space-y-2">
            {d.variants.map((v, i) => (
              <div key={i} className="grid grid-cols-[minmax(0,1fr)_90px_90px_36px] items-center gap-2">
                <Input value={v.options} placeholder="color=Black, size=M" dir="ltr" aria-label={t("option_name")} onChange={(e) => set("variants", d.variants.map((x, j) => (j === i ? { ...x, options: e.target.value } : x)))} />
                <Input type="number" step="0.01" value={v.price_delta} aria-label={t("price_delta")} dir="ltr" onChange={(e) => set("variants", d.variants.map((x, j) => (j === i ? { ...x, price_delta: e.target.value } : x)))} />
                <Input type="number" min="0" value={v.stock} aria-label={t("stock")} dir="ltr" onChange={(e) => set("variants", d.variants.map((x, j) => (j === i ? { ...x, stock: e.target.value } : x)))} />
                <button type="button" disabled={d.variants.length < 2} onClick={() => set("variants", d.variants.filter((_, j) => j !== i))} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30" aria-label={t("remove")}><Trash2 className="size-4" /></button>
              </div>
            ))}
            <p className="text-xs text-muted">{t("option_name")}=… · {t("price_delta")} · {t("stock")}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <Segmented value={d.status} onChange={(v) => set("status", v)} options={(["active", "draft", "archived"] as const).map((s) => ({ value: s, label: t(`pstatus_${s}` as DictKey) }))} />
          <div className="flex gap-2"><Button type="button" variant="secondary" onClick={onClose}>{t("cancel")}</Button><Button type="submit" loading={busy === "save"}>{t("save")}</Button></div>
        </div>
        {error && <p className="rounded-2xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}
      </form>
    </Modal>
  );
}

export default function ProductsPage() {
  const { t, locale } = useLocale();
  const { toast } = useLive();
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const { data, reload, setData } = useApi<VendorProduct[]>(`/api/vendor/products${qs({ status: status || null, q: term || null })}`);
  const { data: cats } = useApi<Category[]>("/api/categories");
  useEffect(() => {
    const timer = setTimeout(() => setTerm(q.trim()), 250);
    return () => clearTimeout(timer);
  }, [q]);

  const patch = async (p: VendorProduct, body: Record<string, unknown>) => {
    try {
      const next = await api<VendorProduct>(`/api/vendor/products/${p.id}`, { method: "PATCH", json: body });
      if (data) setData(data.map((x) => (x.id === p.id ? { ...x, ...next } : x)));
      toast({ title: t("product_saved"), tone: "green" });
    } catch (err) {
      toast({ title: t("error_title"), body: err instanceof ApiError ? err.message : String(err), tone: "red" });
    }
  };

  return (
    <div>
      <PageHeader title={t("nav_products")} subtitle={t("products_sub")} action={<Button onClick={() => setEditing("new")} disabled={!cats}><Plus className="size-4" />{t("new_product")}</Button>} />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Segmented value={status} onChange={setStatus} options={[{ value: "", label: t("all") }, ...(["active", "draft", "archived"] as const).map((s) => ({ value: s, label: t(`pstatus_${s}` as DictKey) }))]} />
        <div className="relative ms-auto w-full sm:w-72">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search_products")} className="ps-9" />
        </div>
      </div>
      {data && data.length === 0 ? <EmptyState icon={<Package className="size-6" />} title={t("no_results")} /> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="bg-surface-2/70 text-xs uppercase tracking-wide text-muted">
                <tr>{(["nav_products", "price", "stock", "sold", "store_rating_short", "views", "status", "actions"] as DictKey[]).map((h) => <th key={h} className="px-4 py-3 text-start font-semibold">{t(h)}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-line">
                {!data && Array.from({ length: 8 }, (_, i) => <tr key={i}><td colSpan={8} className="p-3"><Skeleton className="h-10" /></td></tr>)}
                {data?.map((p) => (
                  <tr key={p.id} className="transition hover:bg-surface-2/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {p.image && <img src={thumb(p.image, 96)} alt="" className="size-11 rounded-xl object-cover" />}
                        <div className="min-w-0"><p className="max-w-[280px] truncate font-medium">{title(p, locale)}</p><p className="font-mono text-xs text-muted">{p.sku} · {num(p.variants.length, locale)} {t("variants")}</p></div>
                      </div>
                    </td>
                    <td className="px-4 py-3"><p className="font-semibold tabular-nums">{money(p.price, locale)}</p>{p.compare_at && <p className="text-xs text-muted line-through">{money(p.compare_at, locale)}</p>}</td>
                    <td className="px-4 py-3"><span className={cn("font-semibold tabular-nums", p.stock === 0 ? "text-rose-600" : p.stock <= 10 ? "text-amber-600" : "")}>{num(p.stock, locale)}</span></td>
                    <td className="px-4 py-3 tabular-nums">{num(p.sold_count, locale)}</td>
                    <td className="px-4 py-3 tabular-nums">{p.rating_count ? `${num(p.rating_avg, locale, 1)}★ (${num(p.rating_count, locale)})` : "—"}</td>
                    <td className="px-4 py-3 tabular-nums text-muted">{num(p.views, locale)}</td>
                    <td className="px-4 py-3"><Badge tone={p.status === "active" ? "green" : p.status === "draft" ? "amber" : "gray"}>{t(`pstatus_${p.status}` as DictKey)}</Badge></td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <button onClick={() => setEditing(p.id)} className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink" title={t("edit")} aria-label={t("edit")}><Pencil className="size-4" /></button>
                        {p.status === "active" && <Link href={`/product/${p.id}`} target="_blank" className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink" aria-label="Open"><ExternalLink className="size-4" /></Link>}
                        {p.status !== "archived"
                          ? <button onClick={() => void patch(p, { status: "archived" })} className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink" title={t("archive")} aria-label={t("archive")}><Archive className="size-4" /></button>
                          : <button onClick={() => void patch(p, { status: "active" })} className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink" title={t("activate")} aria-label={t("activate")}><Zap className="size-4" /></button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {editing !== null && cats && <Editor productId={editing === "new" ? null : editing} cats={cats} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </div>
  );
}
