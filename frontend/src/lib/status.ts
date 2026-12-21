import type { Tone } from "@/components/ui";
import type { DictKey } from "./i18n-dict";

export const FS_TONE: Record<string, Tone> = {
  on_hold: "amber", pending: "sky", processing: "violet", shipped: "brand", partially_shipped: "brand", delivered: "green", cancelled: "gray",
};
export const fsKey = (s: string) => `fs_${s}` as DictKey;
export const evKey = (s: string) => `ev_${s}` as DictKey;
export const psKey = (s: string) => `ps_${s}` as DictKey;
export const pmKey = (s: string) => `pm_${s}` as DictKey;
export const FLOW = ["pending", "processing", "shipped", "delivered"] as const;
