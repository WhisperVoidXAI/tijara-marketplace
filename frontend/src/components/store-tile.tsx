"use client";

import Link from "next/link";
import { Star } from "lucide-react";
import { useLocale } from "@/lib/providers";
import type { Store } from "@/lib/types";
import { name, num, thumb } from "@/lib/utils";

export function StoreTile({ store: s }: { store: Store }) {
  const { t, locale } = useLocale();
  return (
    <Link href={`/store/${s.slug}`} className="group overflow-hidden rounded-3xl border border-line bg-surface transition hover:-translate-y-1 hover:shadow-lift">
      <div className="relative h-28 overflow-hidden" style={{ background: s.color }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {s.banner && <img src={thumb(s.banner, 600)} alt="" className="size-full object-cover opacity-80 mix-blend-luminosity transition duration-500 group-hover:scale-105" />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
      </div>
      <div className="relative px-5 pb-5">
        <div className="-mt-7 grid size-14 place-items-center rounded-2xl border-4 border-surface font-display text-xl font-extrabold text-white shadow-md" style={{ background: s.color }}>
          {name(s, locale).slice(0, 1)}
        </div>
        <p className="mt-2 font-semibold">{name(s, locale)}</p>
        <p className="line-clamp-1 text-sm text-muted">{locale === "ar" ? s.tagline_ar : s.tagline_en}</p>
        <div className="mt-3 flex items-center gap-3 text-xs text-muted">
          {s.rating ? <span className="flex items-center gap-1 font-medium text-ink"><Star className="size-3.5 fill-amber-400 text-amber-400" />{num(s.rating, locale, 1)}</span> : null}
          <span>{num(s.products ?? 0, locale)} {t("products_word")}</span>
          <span>· {s.city}</span>
        </div>
      </div>
    </Link>
  );
}
