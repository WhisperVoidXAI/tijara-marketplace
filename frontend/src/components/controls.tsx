"use client";

import { Languages, Moon, Sun } from "lucide-react";
import { useLocale, useTheme } from "@/lib/providers";
import { cn } from "@/lib/utils";

export function TopControls({ light, compact }: { light?: boolean; compact?: boolean }) {
  const { t, toggle } = useLocale();
  const theme = useTheme();
  const base = cn("grid h-9 place-items-center rounded-xl text-sm font-medium transition",
    light ? "text-white/80 hover:bg-white/10 hover:text-white" : "text-muted hover:bg-surface-2 hover:text-ink");
  return (
    <div className="flex items-center gap-1">
      <button onClick={toggle} className={cn(base, compact ? "w-9" : "px-2.5")} aria-label={t("switch_lang")} title={t("switch_lang")}>
        {compact ? <Languages className="size-[18px]" /> : <span className="flex items-center gap-1.5"><Languages className="size-4" />{t("switch_lang")}</span>}
      </button>
      <button onClick={theme.toggle} className={cn(base, "w-9")} aria-label={t("theme")} title={t("theme")}>
        {theme.dark ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
      </button>
    </div>
  );
}
