import { cn } from "@/lib/utils";

export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-9 shrink-0", className)} aria-hidden>
      <defs>
        <linearGradient id="tj-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8b5cf6" /><stop offset="1" stopColor="#4c1d95" /></linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#tj-g)" />
      <path d="M18 24h28l-2.4 22.2A4 4 0 0 1 39.6 50H24.4a4 4 0 0 1-4-3.8z" fill="#fff" />
      <path d="M25 26v-4a7 7 0 0 1 14 0v4" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="40" cy="38" r="5" fill="#ff6b57" />
    </svg>
  );
}

export function Logo({ label = "Tijara", className, light }: { label?: string; className?: string; light?: boolean }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <Mark />
      <span className={cn("font-display text-[22px] font-extrabold tracking-tight", light ? "text-white" : "text-ink")}>{label}</span>
    </span>
  );
}
