import { describe, expect, it } from "vitest";
import { qs } from "./api";
import { fill } from "./i18n-dict";
import { addLine, initials, money, shippingProgress, thumb } from "./utils";

describe("formatting helpers", () => {
  it("builds initials", () => {
    expect(initials("Layla Haddad")).toBe("LH");
    expect(initials("Hala")).toBe("H");
  });

  it("formats dinars, dropping decimals only on whole amounts", () => {
    expect(money(25, "en")).toMatch(/25(?!\.)/);
    expect(money(9.5, "en")).toMatch(/9\.50/);
    expect(money(1234.5, "ar")).toMatch(/1,234\.50|1٬234٫50|1,234.50/);
  });

  it("resizes Unsplash thumbnails", () => {
    expect(thumb("https://images.unsplash.com/photo-1?auto=format&fit=crop&w=900&q=80", 200)).toContain("w=200");
    expect(thumb(null)).toBe("");
  });

  it("fills placeholders", () => {
    expect(fill("Add {x} more", "5 JOD")).toBe("Add 5 JOD more");
  });
});

describe("cart maths", () => {
  it("merges lines and caps quantities at 20", () => {
    let cart = addLine([], 7, 2);
    cart = addLine(cart, 7, 3);
    cart = addLine(cart, 9, 1);
    expect(cart).toEqual([{ variant_id: 7, quantity: 5 }, { variant_id: 9, quantity: 1 }]);
    expect(addLine(cart, 7, 50)[0].quantity).toBe(20);
  });

  it("tracks free-shipping progress", () => {
    expect(shippingProgress(30, 60)).toBe(50);
    expect(shippingProgress(90, 60)).toBe(100);
    expect(shippingProgress(10, null)).toBe(100);
  });
});

describe("query strings", () => {
  it("repeats arrays and skips empty values", () => {
    expect(qs({ q: "oud", brand: ["Aura", "Musk"], store: "", page: 2, x: null })).toBe("?q=oud&brand=Aura&brand=Musk&page=2");
    expect(qs({})).toBe("");
  });
});
