"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api, tokenStore } from "./api";
import { goTo, openSocket } from "./demo";
import { dictionaries, type DictKey, type Locale } from "./i18n-dict";
import type { Notification, User } from "./types";
import { addLine } from "./utils";

interface LocaleCtx { locale: Locale; dir: "rtl" | "ltr"; t: (key: DictKey) => string; toggle: () => void }
interface ThemeCtx { dark: boolean; toggle: () => void }
interface AuthCtx {
  user: User | null; ready: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (body: { name: string; email: string; password: string; city?: string }) => Promise<User>;
  adopt: (token: string, user: User) => void;
  logout: () => void;
}
export interface CartLine { variant_id: number; quantity: number }
interface CartCtx {
  lines: CartLine[]; count: number; coupon: string | null; ready: boolean;
  add: (variantId: number, quantity?: number) => void;
  set: (variantId: number, quantity: number) => void;
  remove: (variantId: number) => void;
  clear: () => void;
  setCoupon: (code: string | null) => void;
  bump: number;
}
export interface Toast { id: number; title: string; body?: string; tone: "brand" | "green" | "red"; link?: string | null }
interface LiveCtx {
  connected: boolean; notifications: Notification[]; unread: number; toasts: Toast[];
  markAllRead: () => Promise<void>; refresh: () => Promise<void>;
  toast: (t: Omit<Toast, "id">) => void; dismiss: (id: number) => void;
}

const LocaleContext = createContext<LocaleCtx | null>(null);
const ThemeContext = createContext<ThemeCtx | null>(null);
const AuthContext = createContext<AuthCtx | null>(null);
const CartContext = createContext<CartCtx | null>(null);
const LiveContext = createContext<LiveCtx | null>(null);

const CART_KEY = "tijara.cart";

export function Providers({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState<Locale>("en");
  const [dark, setDark] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem("tijara.locale") as Locale | null;
    setLocale(saved ?? (navigator.language.startsWith("ar") ? "ar" : "en"));
    const theme = window.localStorage.getItem("tijara.theme");
    setDark(theme ? theme === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches);
    if (tokenStore.get()) {
      api<User>("/api/auth/me").then(setUser).catch(() => tokenStore.clear()).finally(() => setReady(true));
    } else {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
  }, [locale]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  const toggleLocale = useCallback(() => {
    setLocale((current) => {
      const next = current === "ar" ? "en" : "ar";
      window.localStorage.setItem("tijara.locale", next);
      return next;
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setDark((current) => {
      window.localStorage.setItem("tijara.theme", current ? "light" : "dark");
      return !current;
    });
  }, []);

  const adopt = useCallback((token: string, u: User) => {
    tokenStore.set(token);
    setUser(u);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const data = await api<{ access_token: string; user: User }>("/api/auth/login", { method: "POST", json: { email, password } });
    adopt(data.access_token, data.user);
    return data.user;
  }, [adopt]);

  const register = useCallback(async (body: { name: string; email: string; password: string; city?: string }) => {
    const data = await api<{ access_token: string; user: User }>("/api/auth/register", { method: "POST", json: body });
    adopt(data.access_token, data.user);
    return data.user;
  }, [adopt]);

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
    goTo("/");
  }, []);

  const localeValue = useMemo<LocaleCtx>(() => ({
    locale, dir: locale === "ar" ? "rtl" : "ltr", t: (key) => dictionaries[locale][key] ?? key, toggle: toggleLocale,
  }), [locale, toggleLocale]);

  return (
    <LocaleContext.Provider value={localeValue}>
      <ThemeContext.Provider value={{ dark, toggle: toggleTheme }}>
        <AuthContext.Provider value={{ user, ready, login, register, adopt, logout }}>
          <CartProvider>
            <LiveProvider user={user}>{children}</LiveProvider>
          </CartProvider>
        </AuthContext.Provider>
      </ThemeContext.Provider>
    </LocaleContext.Provider>
  );
}

/** The cart lives in localStorage, so it survives reloads and works before signing in. */
function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [coupon, setCouponState] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [bump, setBump] = useState(0);

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(CART_KEY) ?? "{}") as { lines?: CartLine[]; coupon?: string | null };
      setLines(Array.isArray(saved.lines) ? saved.lines.filter((l) => l.variant_id && l.quantity > 0) : []);
      setCouponState(saved.coupon ?? null);
    } catch {
      /* a corrupt cart is simply discarded */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) window.localStorage.setItem(CART_KEY, JSON.stringify({ lines, coupon }));
  }, [lines, coupon, ready]);

  const add = useCallback((variantId: number, quantity = 1) => {
    setLines((current) => addLine(current, variantId, quantity));
    setBump((b) => b + 1);
  }, []);
  const set = useCallback((variantId: number, quantity: number) => {
    setLines((current) => current.map((l) => (l.variant_id === variantId ? { ...l, quantity: Math.max(1, Math.min(20, quantity)) } : l)));
  }, []);
  const remove = useCallback((variantId: number) => setLines((current) => current.filter((l) => l.variant_id !== variantId)), []);
  const clear = useCallback(() => {
    setLines([]);
    setCouponState(null);
  }, []);
  const setCoupon = useCallback((code: string | null) => setCouponState(code ? code.toUpperCase() : null), []);

  const value = useMemo<CartCtx>(() => ({
    lines, coupon, ready, add, set, remove, clear, setCoupon, bump,
    count: lines.reduce((n, l) => n + l.quantity, 0),
  }), [lines, coupon, ready, add, set, remove, clear, setCoupon, bump]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

/** Keeps a WebSocket open while signed in: new notifications arrive instantly and pop a toast. */
function LiveProvider({ user, children }: { user: User | null; children: React.ReactNode }) {
  const [connected, setConnected] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), []);
  const toast = useCallback((t: Omit<Toast, "id">) => {
    const id = nextId.current++;
    setToasts((list) => [...list.slice(-3), { ...t, id }]);
    setTimeout(() => dismiss(id), 5000);
  }, [dismiss]);

  const refresh = useCallback(async () => {
    if (!tokenStore.get()) return;
    const data = await api<{ items: Notification[]; unread: number }>("/api/notifications");
    setNotifications(data.items);
    setUnread(data.unread);
  }, []);

  const markAllRead = useCallback(async () => {
    await api("/api/notifications/read", { method: "POST" });
    setNotifications((list) => list.map((n) => ({ ...n, read: true })));
    setUnread(0);
  }, []);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setUnread(0);
      return;
    }
    void refresh().catch(() => undefined);
    let socket: WebSocket | null = null;
    let closed = false;
    let retry = 0;
    let ping: ReturnType<typeof setInterval> | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const open = () => {
      const token = tokenStore.get();
      if (!token || closed) return;
      socket = openSocket(`/api/ws?token=${encodeURIComponent(token)}`);
      socket.onopen = () => {
        retry = 0;
        setConnected(true);
        ping = setInterval(() => socket?.readyState === WebSocket.OPEN && socket.send("ping"), 25_000);
      };
      socket.onmessage = (event) => {
        const msg = JSON.parse(event.data) as { type: string; notification?: Notification };
        if (msg.type === "notification" && msg.notification) {
          const n = msg.notification;
          setNotifications((list) => [n, ...list].slice(0, 30));
          setUnread((u) => u + 1);
          window.dispatchEvent(new CustomEvent("tijara:notification", { detail: n }));
          toast({ title: n.title, body: n.body, link: n.link, tone: n.kind === "risk" ? "red" : n.kind === "payout" ? "green" : "brand" });
        }
      };
      socket.onclose = () => {
        setConnected(false);
        if (ping) clearInterval(ping);
        if (!closed) timer = setTimeout(open, Math.min(30_000, 1000 * 2 ** retry++));
      };
    };
    open();
    return () => {
      closed = true;
      if (ping) clearInterval(ping);
      if (timer) clearTimeout(timer);
      socket?.close();
    };
  }, [user, refresh, toast]);

  return (
    <LiveContext.Provider value={{ connected, notifications, unread, toasts, markAllRead, refresh, toast, dismiss }}>
      {children}
    </LiveContext.Provider>
  );
}

function use<T>(ctx: React.Context<T | null>, name: string): T {
  const value = useContext(ctx);
  if (!value) throw new Error(`${name} must be used inside <Providers>`);
  return value;
}

export const useLocale = () => use(LocaleContext, "useLocale");
export const useTheme = () => use(ThemeContext, "useTheme");
export const useAuth = () => use(AuthContext, "useAuth");
export const useCart = () => use(CartContext, "useCart");
export const useLive = () => use(LiveContext, "useLive");
