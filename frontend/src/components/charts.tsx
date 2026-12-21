"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useLocale } from "@/lib/providers";
import { day, money, num } from "@/lib/utils";

const tooltipStyle = { background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 12, color: "var(--text)" };
const axis = { fontSize: 11, fill: "var(--muted)" };
export const PALETTE = ["#7c3aed", "#ff6b57", "#0ea5e9", "#10b981", "#f59e0b", "#ec4899", "#6366f1", "#14b8a6"];

/** Revenue (and optionally commission) per day, as soft gradient areas. */
export function RevenueChart({ data, series }: { data: Record<string, number | string>[]; series: { key: string; label: string; color: string }[] }) {
  const { locale } = useLocale();
  return (
    <ResponsiveContainer>
      <AreaChart data={data} margin={{ top: 10, left: 0, right: 8, bottom: 0 }}>
        <defs>
          {series.map((s) => (
            <linearGradient key={s.key} id={`g-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={s.color} stopOpacity={0.35} /><stop offset="1" stopColor={s.color} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="date" tickFormatter={(d: string) => day(d, locale, { day: "numeric", month: "short" })} tick={axis} axisLine={false} tickLine={false} minTickGap={28} reversed={locale === "ar"} />
        <YAxis tickFormatter={(v: number) => (v >= 1000 ? `${num(v / 1000, locale, 1)}k` : num(v, locale))} tick={axis} axisLine={false} tickLine={false} width={44} orientation={locale === "ar" ? "right" : "left"} />
        <Tooltip formatter={(v: number) => money(v, locale)} labelFormatter={(d: string) => day(d, locale, { weekday: "short", day: "numeric", month: "long" })} contentStyle={tooltipStyle} />
        {series.map((s) => <Area isAnimationActive={false} key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2.2} fill={`url(#g-${s.key})`} />)}
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function Donut({ data, center, valueFormat }: { data: { name: string; value: number }[]; center?: React.ReactNode; valueFormat?: (v: number) => string }) {
  const total = data.reduce((a, d) => a + d.value, 0);
  return (
    <div className="relative h-full">
      <ResponsiveContainer>
        <PieChart>
          <Pie isAnimationActive={false} data={total ? data : [{ name: "—", value: 1 }]} dataKey="value" nameKey="name" innerRadius="64%" outerRadius="90%" paddingAngle={total ? 2 : 0} stroke="none">
            {(total ? data : [{ name: "—", value: 1 }]).map((_, i) => <Cell key={i} fill={total ? PALETTE[i % PALETTE.length] : "var(--surface-2)"} />)}
          </Pie>
          {total > 0 && <Tooltip formatter={(v: number) => (valueFormat ? valueFormat(v) : String(v))} contentStyle={tooltipStyle} />}
        </PieChart>
      </ResponsiveContainer>
      {center && <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">{center}</div>}
    </div>
  );
}

/** Weekly units sold (history) followed by the forecast weeks, in one bar series. */
export function ForecastBars({ history, forecast, labels }: { history: number[]; forecast: number[]; labels: { history: string; forecast: string } }) {
  const { locale } = useLocale();
  const data = [
    ...history.map((v, i) => ({ w: i - history.length + 1, v, kind: "h" })),
    ...forecast.map((v, i) => ({ w: i + 1, v, kind: "f" })),
  ];
  return (
    <ResponsiveContainer>
      <BarChart data={data} margin={{ top: 6, left: 0, right: 0, bottom: 0 }} barCategoryGap={2}>
        <XAxis dataKey="w" hide reversed={locale === "ar"} />
        <YAxis hide />
        <Tooltip cursor={{ fill: "var(--surface-2)" }} contentStyle={tooltipStyle}
          formatter={(v: number, _n, item) => [num(v, locale, 1), (item?.payload as { kind: string }).kind === "f" ? labels.forecast : labels.history]}
          labelFormatter={() => ""} />
        <Bar isAnimationActive={false} dataKey="v" radius={[3, 3, 0, 0]}>
          {data.map((d, i) => <Cell key={i} fill={d.kind === "f" ? "#ff6b57" : "#8b5cf6"} fillOpacity={d.kind === "f" ? 0.85 : 0.75} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function HBars({ data, format }: { data: { name: string; value: number; color?: string }[]; format: (v: number) => string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="space-y-3">
      {data.map((d, i) => (
        <li key={d.name}>
          <div className="mb-1 flex justify-between gap-3 text-sm"><span className="truncate">{d.name}</span><span className="shrink-0 font-semibold tabular-nums">{format(d.value)}</span></div>
          <div className="h-2 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full" style={{ width: `${(d.value / max) * 100}%`, background: d.color ?? PALETTE[i % PALETTE.length] }} /></div>
        </li>
      ))}
    </ul>
  );
}
