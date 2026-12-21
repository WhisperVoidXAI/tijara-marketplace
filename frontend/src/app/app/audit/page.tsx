"use client";

import { Avatar, Badge, Card, PageHeader, Skeleton } from "@/components/ui";
import type { DictKey } from "@/lib/i18n-dict";
import { dictionaries } from "@/lib/i18n-dict";
import { useLocale } from "@/lib/providers";
import { useApi } from "@/lib/use-api";
import { ago, dateTime } from "@/lib/utils";

interface Event { id: number; user: string | null; role: string | null; action: string; entity: string; entity_id: number | null; detail: string | null; created_at: string }

export default function AuditPage() {
  const { t, locale } = useLocale();
  const { data } = useApi<Event[]>("/api/admin/audit?limit=200");
  const action = (a: string) => {
    const key = `act_${a}` as DictKey;
    return key in dictionaries.en ? t(key) : a;
  };
  const entity = (x: string) => {
    const key = `ent_${x}` as DictKey;
    return key in dictionaries.en ? t(key) : x;
  };
  return (
    <div>
      <PageHeader title={t("nav_audit")} subtitle={t("audit_sub")} />
      <Card className="overflow-hidden">
        {!data ? <div className="p-6"><Skeleton className="h-96" /></div> : (
          <ul className="divide-y divide-line">
            {data.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                <Avatar name={e.user ?? t("system")} size="sm" />
                <p className="min-w-0 flex-1">
                  <span className="font-semibold">{e.user ?? t("system")}</span>{" "}
                  <span className="text-muted">{action(e.action)}</span>{" "}
                  <Badge tone="gray">{entity(e.entity)}{e.entity_id ? ` #${e.entity_id}` : ""}</Badge>
                  {e.detail && <span className="ms-2 font-mono text-xs text-muted">{e.detail}</span>}
                </p>
                {e.role && <Badge tone={e.role === "admin" ? "violet" : e.role === "vendor" ? "brand" : "gray"}>{t(`role_label_${e.role}` as DictKey)}</Badge>}
                <time className="w-32 text-end text-xs text-muted" title={dateTime(e.created_at, locale)}>{ago(e.created_at, locale)}</time>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
