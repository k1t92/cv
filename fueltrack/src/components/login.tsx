"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { Button, Field, Input } from "./ui";

export function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase().auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setError(/invalid/i.test(error.message) ? "Неверный email или пароль" : error.message);
  }

  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-3xl border border-border bg-surface p-6 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <Logo />
          <div>
            <h1 className="text-lg font-semibold">FuelTrack</h1>
            <p className="text-sm text-muted">Питание и КБЖУ</p>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <Field label="Email">{(id) => <Input id={id} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
          <Field label="Пароль" error={error}>
            {(id) => <Input id={id} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />}
          </Field>
          <Button variant="primary" size="lg" disabled={busy} className="mt-2">{busy ? "Вход…" : "Войти"}</Button>
          <p className="text-center text-xs text-muted">Аккаунт создаётся в Supabase. Регистрация из приложения выключена.</p>
        </div>
      </form>
    </main>
  );
}

export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx="16" fill="var(--accent)" />
      <circle cx="32" cy="32" r="17" fill="none" stroke="var(--accent-fg)" strokeOpacity=".35" strokeWidth="6" />
      <path d="M32 15a17 17 0 1 1-16.2 22" fill="none" stroke="var(--accent-fg)" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}

export function NotConfigured() {
  return (
    <main className="mx-auto max-w-lg p-6">
      <h1 className="text-lg font-semibold">FuelTrack не подключён к Supabase</h1>
      <p className="mt-2 text-sm text-muted">
        Добавьте в Vercel → Project → Settings → Environment Variables переменные <code>NEXT_PUBLIC_SUPABASE_URL</code> и{" "}
        <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>, затем сделайте Redeploy. Для локального запуска — файл <code>.env.local</code>.
      </p>
    </main>
  );
}

export function Loading() {
  return (
    <main className="flex min-h-dvh items-center justify-center">
      <span className="h-6 w-6 animate-spin rounded-full border-2 border-accent border-r-transparent" aria-label="Загрузка" />
    </main>
  );
}
