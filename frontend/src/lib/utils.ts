import { clsx, type ClassValue } from "clsx";

export const cn = (...inputs: ClassValue[]) => clsx(inputs);

export function initials(name: string): string {
  return name.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("");
}

const nf = (locale: string) => (locale === "ar" ? "ar-JO-u-nu-latn" : "en-JO");

/** Prices in Jordanian dinars. Whole amounts drop the decimals (25 JOD), others keep two (9.50 JOD). */
export function money(value: number, locale: string, opts: { compact?: boolean; digits?: number } = {}): string {
  const whole = Math.abs(value - Math.round(value)) < 0.005;
  const digits = opts.digits ?? (opts.compact ? 1 : whole ? 0 : 2);
  return new Intl.NumberFormat(nf(locale), {
    style: "currency", currency: "JOD", notation: opts.compact ? "compact" : "standard",
    maximumFractionDigits: digits, minimumFractionDigits: opts.compact ? 0 : digits,
  }).format(value);
}

export function num(value: number, locale: string, digits = 0): string {
  return new Intl.NumberFormat(nf(locale), { maximumFractionDigits: digits }).format(value);
}

export function pct(value: number | null | undefined, locale: string, digits = 1, signed = false): string {
  if (value == null) return "—";
  const s = new Intl.NumberFormat(nf(locale), { maximumFractionDigits: digits, signDisplay: signed ? "exceptZero" : "auto" }).format(value);
  return `${s}%`;
}

export function day(iso: string, locale: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }): string {
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-JO-u-nu-latn" : "en-GB", opts).format(new Date(iso));
}

export function dateTime(iso: string, locale: string): string {
  return day(iso, locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function ago(iso: string, locale: string, now = Date.now()): string {
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000);
  const rtf = new Intl.RelativeTimeFormat(locale === "ar" ? "ar" : "en", { numeric: "auto" });
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]];
  for (const [unit, size] of steps) if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
  return rtf.format(seconds, "second");
}

export const title = (p: { title_en: string; title_ar: string }, locale: string) => (locale === "ar" ? p.title_ar : p.title_en);
export const name = (p: { name_en: string; name_ar: string }, locale: string) => (locale === "ar" ? p.name_ar : p.name_en);

/** A smaller Unsplash rendition for thumbnails. */
export function thumb(url: string | null | undefined, width = 400): string {
  if (!url) return "";
  return url.replace(/w=\d+/, `w=${width}`);
}

/** Share of the free-shipping threshold already in the basket, 0–100. */
export function shippingProgress(subtotal: number, threshold: number | null): number {
  if (!threshold) return 100;
  return Math.min(100, Math.round((subtotal / threshold) * 100));
}

/** Merge a cart line into a cart: quantities add up, capped at 20 per line. */
export function addLine(cart: { variant_id: number; quantity: number }[], variantId: number, quantity: number) {
  const existing = cart.find((l) => l.variant_id === variantId);
  if (existing) return cart.map((l) => (l.variant_id === variantId ? { ...l, quantity: Math.min(20, l.quantity + quantity) } : l));
  return [...cart, { variant_id: variantId, quantity: Math.min(20, quantity) }];
}
