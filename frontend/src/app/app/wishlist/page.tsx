"use client";

import { Heart } from "lucide-react";
import { ProductGrid } from "@/components/product";
import { Button, EmptyState, PageHeader } from "@/components/ui";
import { useLocale } from "@/lib/providers";
import type { ProductCard } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { useWishlist } from "@/lib/use-wishlist";

export default function WishlistPage() {
  const { t } = useLocale();
  const { data } = useApi<ProductCard[]>("/api/wishlist");
  const { ids } = useWishlist();
  const items = data?.filter((p) => ids.size === 0 || ids.has(p.id));
  return (
    <div>
      <PageHeader title={t("wishlist")} subtitle={t("saved_items")} />
      {data && items?.length === 0 ? (
        <EmptyState icon={<Heart className="size-6" />} title={t("wishlist_empty")} action={<Button href="/">{t("start_shopping")}</Button>} />
      ) : (
        <ProductGrid items={items} loading={!data} cols="lg:grid-cols-4" />
      )}
    </div>
  );
}
