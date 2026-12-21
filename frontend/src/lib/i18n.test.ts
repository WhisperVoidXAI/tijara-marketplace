import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { dictionaries } from "./i18n-dict";

const en = dictionaries.en as Record<string, string>;
const ar = dictionaries.ar as Record<string, string>;

/** Keys built at runtime from API enums, e.g. t(`fs_${order.status}`). They mirror the backend's enums. */
const FAMILIES: Record<string, string[]> = {
  fs: ["on_hold", "pending", "processing", "shipped", "partially_shipped", "delivered", "cancelled"],
  ev: ["placed", "on_hold", "pending", "processing", "shipped", "delivered", "cancelled"],
  ps: ["paid", "pending", "refunded", "partially_refunded"],
  pm: ["card", "cliq", "cod"],
  rstatus: ["requested", "refunded", "rejected"],
  reason: ["damaged", "not_as_described", "wrong_item", "size", "changed_mind", "other"],
  coupon: ["invalid", "expired", "used_up", "not_applicable", "min_subtotal"],
  pstatus: ["draft", "active", "archived"],
  sstatus: ["pending", "approved", "suspended"],
  inv: ["out", "critical", "low", "ok"],
  trend: ["up", "down", "flat"],
  role_label: ["admin", "vendor", "customer"],
  ent: ["category", "coupon", "order", "order_item", "payout", "product", "return", "store", "store_order", "user", "variant"],
  act: ["accept", "apply", "approve", "cancel", "checkout", "commission", "create", "deliver", "patch", "pay", "refund", "register",
    "reject", "request", "return", "settings", "ship", "stock", "update", "approved", "suspended", "pending"],
};

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sources(path) : /\.tsx?$/.test(name) && !name.includes(".test.") ? [path] : [];
  });
}

describe("i18n dictionary", () => {
  it("has a non-empty English and Arabic string for every key", () => {
    expect(Object.keys(ar).sort()).toEqual(Object.keys(en).sort());
    for (const key of Object.keys(en)) {
      expect(en[key].trim(), key).not.toBe("");
      expect(ar[key].trim(), key).not.toBe("");
    }
  });

  it("keeps placeholders in both languages", () => {
    for (const key of Object.keys(en)) expect(ar[key].includes("{x}"), key).toBe(en[key].includes("{x}"));
  });

  it("covers every dynamically-built key", () => {
    const missing = Object.entries(FAMILIES).flatMap(([prefix, values]) => values.map((v) => `${prefix}_${v}`).filter((k) => !(k in en)));
    expect(missing).toEqual([]);
  });

  it("covers every key literal referenced in the source", () => {
    const missing = new Set<string>();
    for (const file of sources(join(__dirname, ".."))) {
      const code = readFileSync(file, "utf8");
      for (const m of code.matchAll(/\bt\("([a-z0-9_]+)"\)/g)) if (!(m[1] in en)) missing.add(m[1]);
      for (const arr of code.matchAll(/\[([^\]]*)\] as DictKey\[\]/g)) {
        for (const m of arr[1].matchAll(/"([a-z0-9_]+)"/g)) if (!(m[1] in en)) missing.add(m[1]);
      }
    }
    expect([...missing]).toEqual([]);
  });
});
