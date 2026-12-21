"use client";

import { SiteLayout } from "@/components/site";
import { StoreTile } from "@/components/store-tile";
import { Skeleton } from "@/components/ui";
import { useLocale } from "@/lib/providers";
import type { Store } from "@/lib/types";
import { useApi } from "@/lib/use-api";

export default function StoresPage() {
  const { t } = useLocale();
  const { data } = useApi<Store[]>("/api/stores");
  return (
    <SiteLayout>
      <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6">
        <h1 className="font-display text-3xl font-extrabold tracking-tight">{t("top_stores")}</h1>
        <p className="mt-1 text-muted">{t("top_stores_sub")}</p>
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {data ? data.map((s) => <StoreTile key={s.id} store={s} />) : Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-64 rounded-3xl" />)}
        </div>
      </div>
    </SiteLayout>
  );
}
