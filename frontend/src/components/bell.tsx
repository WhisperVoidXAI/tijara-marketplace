"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { useLive, useLocale } from "@/lib/providers";
import { ago, cn } from "@/lib/utils";

export function useOutside<T extends HTMLElement>(onOutside: () => void) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onOutside();
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [onOutside]);
  return ref;
}

export function NotificationBell({ className }: { className?: string }) {
  const { t, locale } = useLocale();
  const { notifications, unread, markAllRead, connected } = useLive();
  const [open, setOpen] = useState(false);
  const ref = useOutside<HTMLDivElement>(() => setOpen(false));
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className={cn("relative grid size-10 place-items-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-ink", className)} aria-label={t("notifications")}>
        <Bell className="size-5" />
        {unread > 0 && <span className="absolute end-1 top-1 grid min-w-[18px] place-items-center rounded-full bg-coral-500 px-1 text-[10px] font-bold text-white">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <div className="absolute end-0 top-12 z-50 w-[360px] max-w-[calc(100vw-2rem)] animate-pop overflow-hidden rounded-2xl border border-line bg-surface text-ink shadow-lift">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div className="flex items-center gap-2">
              <p className="font-semibold">{t("notifications")}</p>
              <span className={cn("flex items-center gap-1 text-[11px]", connected ? "text-emerald-600" : "text-muted")}>
                <span className={cn("size-1.5 rounded-full", connected ? "animate-pulse bg-emerald-500" : "bg-muted")} />{connected ? t("live") : t("offline")}
              </span>
            </div>
            {unread > 0 && <button onClick={() => void markAllRead()} className="flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline dark:text-brand-300"><CheckCheck className="size-3.5" />{t("mark_all_read")}</button>}
          </div>
          <ul className="max-h-[420px] divide-y divide-line overflow-y-auto">
            {notifications.length === 0 && <li className="p-6 text-center text-sm text-muted">{t("no_notifications")}</li>}
            {notifications.map((n) => (
              <li key={n.id}>
                <Link href={n.link ?? "/app"} onClick={() => setOpen(false)} className={cn("flex gap-3 px-4 py-3 transition hover:bg-surface-2", !n.read && "bg-brand-50/60 dark:bg-brand-500/5")}>
                  <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-brand-500")} />
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{n.title}</p>
                    {n.body && <p className="truncate text-xs text-muted">{n.body}</p>}
                    <p className="mt-0.5 text-[11px] text-muted">{ago(n.created_at, locale)}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
