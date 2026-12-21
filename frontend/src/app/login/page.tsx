"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ArrowRight, ShieldCheck, ShoppingBag, Store as StoreIcon } from "lucide-react";
import { TopControls } from "@/components/controls";
import { Logo } from "@/components/logo";
import { Button, Field, Input, Segmented } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { useAuth, useLocale } from "@/lib/providers";
import type { User } from "@/lib/types";
import { cn } from "@/lib/utils";

const DEMO_PASSWORD = "tijara12345";
const DEMOS = [
  { email: "customer@tijara.dev", role: "role_customer", desc: "role_customer_desc", icon: ShoppingBag, tint: "from-coral-400 to-coral-600" },
  { email: "vendor@tijara.dev", role: "role_vendor", desc: "role_vendor_desc", icon: StoreIcon, tint: "from-brand-500 to-fuchsia-500" },
  { email: "admin@tijara.dev", role: "role_admin", desc: "role_admin_desc", icon: ShieldCheck, tint: "from-slate-600 to-slate-900" },
] as const;

function LoginForm() {
  const { t } = useLocale();
  const { login, register } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [form, setForm] = useState({ name: "", email: "", password: "", city: "Amman" });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const done = (user: User) => {
    const next = params.get("next");
    router.push(next && next.startsWith("/") ? next : user.role === "customer" ? "/" : "/app");
  };
  const run = async (key: string, fn: () => Promise<User>) => {
    setBusy(key);
    setError(null);
    try {
      done(await fn());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="w-full max-w-md">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">{t(mode === "in" ? "welcome_back" : "create_account")}</h1>
      <p className="mt-2 text-muted">{t("login_sub")}</p>

      <div className="mt-8">
        <p className="text-sm font-semibold">{t("demo_accounts")}</p>
        <p className="mb-3 text-xs text-muted">{t("demo_hint")}</p>
        <div className="grid gap-2">
          {DEMOS.map(({ email, role, desc, icon: Icon, tint }) => (
            <button key={email} disabled={!!busy} onClick={() => void run(email, () => login(email, DEMO_PASSWORD))}
              className="group flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-start transition hover:border-brand-300 hover:shadow-soft disabled:opacity-60">
              <div className={cn("grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white", tint)}><Icon className="size-5" /></div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{t(role)}</p>
                <p className="truncate text-xs text-muted">{t(desc)} · {email}</p>
              </div>
              {busy === email ? <span className="size-4 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" /> : <ArrowRight className="flip-rtl size-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand-500" />}
            </button>
          ))}
        </div>
      </div>

      <div className="my-8 flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>

      <Segmented value={mode} onChange={setMode} options={[{ value: "in", label: t("sign_in") }, { value: "up", label: t("create_account") }]} className="mb-5 w-full [&>button]:flex-1" />
      <form className="space-y-4" onSubmit={(e) => {
        e.preventDefault();
        void run("form", () => (mode === "in" ? login(form.email, form.password) : register({ name: form.name, email: form.email, password: form.password, city: form.city })));
      }}>
        {mode === "up" && <Field label={t("name")}><Input required minLength={2} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" /></Field>}
        <Field label={t("email")}><Input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" dir="ltr" /></Field>
        <Field label={t("password")}><Input required type="password" minLength={mode === "up" ? 8 : 1} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete={mode === "in" ? "current-password" : "new-password"} dir="ltr" /></Field>
        {error && <p className="rounded-2xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}
        <Button type="submit" size="lg" className="w-full" loading={busy === "form"}>{t(mode === "in" ? "sign_in" : "create_account")}</Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted"><Link href="/sell" className="font-semibold text-brand-600 hover:underline dark:text-brand-300">{t("sell_on")}</Link></p>
    </div>
  );
}

export default function LoginPage() {
  const { t } = useLocale();
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col px-6 py-6 sm:px-12">
        <div className="flex items-center justify-between"><Link href="/"><Logo label={t("brand")} /></Link><TopControls compact /></div>
        <div className="flex flex-1 items-center justify-center py-10"><Suspense><LoginForm /></Suspense></div>
      </div>
      <div className="hero-mesh relative hidden overflow-hidden lg:block">
        <div className="dot-grid absolute inset-0" />
        <div className="relative flex h-full flex-col justify-end p-14 text-white">
          <div className="mb-10 grid grid-cols-3 gap-3">
            {["1542291026-7eec264c27ff", "1505740420928-5e560c06d30e", "1588405748880-12d1d2a59f75", "1555041469-a586c61ea9bc", "1523275335684-37898b6baf30", "1447933601403-0c6688de566e"].map((id, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={id} src={`https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=360&q=70`} alt="" className={cn("aspect-square w-full rounded-3xl object-cover shadow-2xl", i % 2 ? "translate-y-6" : "")} />
            ))}
          </div>
          <p className="max-w-lg font-display text-4xl font-extrabold leading-tight">{t("login_side_title")}</p>
          <p className="mt-4 max-w-lg text-white/75">{t("login_side_body")}</p>
        </div>
      </div>
    </div>
  );
}
