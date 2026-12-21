"use client";

import { Check, Circle, X } from "lucide-react";
import { useLocale } from "@/lib/providers";
import { evKey, FLOW } from "@/lib/status";
import type { OrderEvent, StoreOrder } from "@/lib/types";
import { cn, dateTime } from "@/lib/utils";

/** Pending → preparing → shipped → delivered, with the time each step happened. */
export function Stepper({ status, events }: { status: StoreOrder["status"]; events: OrderEvent[] }) {
  const { t, locale } = useLocale();
  if (status === "cancelled") {
    const ev = events.find((e) => e.status === "cancelled");
    return (
      <p className="flex items-center gap-2 rounded-2xl bg-surface-2 px-4 py-3 text-sm text-muted">
        <X className="size-4 text-rose-500" />{t("ev_cancelled")}{ev?.note ? ` · ${ev.note}` : ""}{ev ? ` · ${dateTime(ev.created_at, locale)}` : ""}
      </p>
    );
  }
  const reached = status === "on_hold" ? -1 : FLOW.indexOf(status as (typeof FLOW)[number]);
  const at = (s: string) => events.find((e) => e.status === s || (s === "pending" && e.status === "placed"))?.created_at;
  return (
    <ol className="grid grid-cols-4 gap-1">
      {FLOW.map((s, i) => {
        const done = i <= reached;
        const when = at(s);
        return (
          <li key={s} className="relative">
            <div className="flex items-center">
              <span className={cn("z-10 grid size-7 shrink-0 place-items-center rounded-full border-2", done ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-surface text-muted")}>
                {done ? <Check className="size-3.5" /> : <Circle className="size-2" />}
              </span>
              {i < FLOW.length - 1 && <span className={cn("h-0.5 flex-1", i < reached ? "bg-brand-600" : "bg-line")} />}
            </div>
            <p className={cn("mt-2 text-xs font-medium", done ? "text-ink" : "text-muted")}>{t(evKey(s === "pending" ? "placed" : s))}</p>
            {done && when && <p className="text-[11px] text-muted">{dateTime(when, locale)}</p>}
          </li>
        );
      })}
    </ol>
  );
}

export function Timeline({ events }: { events: OrderEvent[] }) {
  const { t, locale } = useLocale();
  return (
    <ol className="relative space-y-4 border-s-2 border-line ps-5">
      {[...events].reverse().map((e, i) => (
        <li key={i} className="relative">
          <span className={cn("absolute -start-[27px] top-1 size-3 rounded-full ring-4 ring-surface", i === 0 ? "bg-brand-600" : "bg-line")} />
          <p className="text-sm font-medium">{t(evKey(e.status))}</p>
          {e.note && <p className="text-xs text-muted">{e.note}</p>}
          <p className="text-[11px] text-muted">{dateTime(e.created_at, locale)}</p>
        </li>
      ))}
    </ol>
  );
}
