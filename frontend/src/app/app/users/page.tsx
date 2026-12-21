"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Avatar, Badge, Button, Card, Input, PageHeader, Segmented, Skeleton } from "@/components/ui";
import { api, ApiError, qs } from "@/lib/api";
import type { DictKey } from "@/lib/i18n-dict";
import { useAuth, useLive, useLocale } from "@/lib/providers";
import type { User } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { day, money } from "@/lib/utils";

export default function UsersPage() {
  const { t, locale } = useLocale();
  const { user: me } = useAuth();
  const { toast } = useLive();
  const [role, setRole] = useState("");
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setTerm(q.trim()), 250);
    return () => clearTimeout(timer);
  }, [q]);
  const { data, setData } = useApi<User[]>(`/api/admin/users${qs({ role: role || null, q: term || null, limit: 200 })}`);
  const toggle = async (u: User) => {
    try {
      const next = await api<User>(`/api/admin/users/${u.id}`, { method: "PATCH", json: { active: !u.active } });
      if (data) setData(data.map((x) => (x.id === u.id ? { ...x, ...next } : x)));
    } catch (err) {
      toast({ title: t("error_title"), body: err instanceof ApiError ? err.message : String(err), tone: "red" });
    }
  };
  return (
    <div>
      <PageHeader title={t("nav_users")} subtitle={t("users_sub")} />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Segmented value={role} onChange={setRole} options={[{ value: "", label: t("all") }, ...(["customer", "vendor", "admin"] as const).map((r) => ({ value: r, label: t(`role_label_${r}` as DictKey) }))]} />
        <div className="relative ms-auto w-full sm:w-72">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search_users")} className="ps-9" />
        </div>
      </div>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-surface-2/70 text-xs uppercase tracking-wide text-muted">
              <tr>{(["name", "kind", "city", "spend", "joined", "status", "actions"] as DictKey[]).map((h) => <th key={h} className="px-4 py-3 text-start font-semibold">{t(h)}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {!data && Array.from({ length: 8 }, (_, i) => <tr key={i}><td colSpan={7} className="p-3"><Skeleton className="h-9" /></td></tr>)}
              {data?.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3"><div className="flex items-center gap-3"><Avatar name={u.name} size="sm" /><div><p className="font-medium">{u.name}</p><p className="text-xs text-muted">{u.email}</p></div></div></td>
                  <td className="px-4 py-3"><Badge tone={u.role === "admin" ? "violet" : u.role === "vendor" ? "brand" : "gray"}>{t(`role_label_${u.role}` as DictKey)}</Badge></td>
                  <td className="px-4 py-3 text-muted">{u.city ?? "—"}</td>
                  <td className="px-4 py-3 tabular-nums">{u.role === "customer" ? money(u.spend ?? 0, locale) : "—"}</td>
                  <td className="px-4 py-3 text-muted">{day(u.created_at, locale)}</td>
                  <td className="px-4 py-3"><Badge tone={u.active ? "green" : "red"}>{t(u.active ? "active" : "disabled")}</Badge></td>
                  <td className="px-4 py-3">{u.id !== me?.id && <Button size="sm" variant="ghost" onClick={() => void toggle(u)}>{t(u.active ? "disable" : "enable")}</Button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
