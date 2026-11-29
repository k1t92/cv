"use client";

import type { Session } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { isConfigured, supabase } from "@/lib/supabase";
import { listDishes, listProducts, loadSettings, saveSettings } from "@/lib/db";
import { todayISO } from "@/lib/dates";
import type { Dish, Product, Settings } from "@/lib/types";

interface AppState {
  session: Session;
  settings: Settings;
  updateSettings: (patch: Partial<Omit<Settings, "user_id">>) => Promise<void>;
  products: Product[];
  reloadProducts: () => Promise<void>;
  dishes: Dish[];
  reloadDishes: () => Promise<void>;
  date: string;
  setDate: (d: string) => void;
  toast: (msg: string, kind?: "ok" | "error") => void;
  signOut: () => Promise<void>;
  /** Меняется после любого изменения дневника — экраны перечитывают данные. */
  diaryVersion: number;
  bumpDiary: () => void;
}

const Ctx = createContext<AppState | null>(null);

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp вне AppProvider");
  return v;
}

const noopSubscribe = () => () => {};

type Toast = { id: number; msg: string; kind: "ok" | "error" };

export function AppProvider({ children, login, loading, notConfigured }: { children: ReactNode; login: ReactNode; loading: ReactNode; notConfigured: ReactNode }) {
  // true только в браузере: сессия хранится на устройстве, сервер её не знает
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [date, setDate] = useState(() => (typeof window === "undefined" ? "" : todayISO()));
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [diaryVersion, setDiaryVersion] = useState(0);
  const bumpDiary = useCallback(() => setDiaryVersion((v) => v + 1), []);

  const toast = useCallback((msg: string, kind: "ok" | "error" = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "error" ? 6000 : 2500);
  }, []);

  useEffect(() => {
    if (!isConfigured) return;
    const db = supabase();
    db.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const { data: sub } = db.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      if (!s) {
        setSettings(null);
        setProducts([]);
        setDishes([]);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    Promise.all([loadSettings(), listProducts(), listDishes()])
      .then(([s, p, d]) => {
        if (!alive) return;
        setLoadError(null);
        setSettings(s);
        setProducts(p);
        setDishes(d);
      })
      .catch((e: Error) => alive && setLoadError(e.message));
    return () => {
      alive = false;
    };
  }, [userId]);

  // При возврате на вкладку (например, после записи с телефона) подтягиваем свежие продукты.
  useEffect(() => {
    if (!userId) return;
    const onVis = () => {
      if (document.visibilityState !== "visible") return;
      listProducts().then(setProducts).catch(() => {});
      listDishes().then(setDishes).catch(() => {});
      bumpDiary();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [userId, bumpDiary]);

  const reloadProducts = useCallback(async () => {
    // блюда зависят от продуктов (удаление продукта убирает его из блюд), поэтому обновляем вместе
    const [p, d] = await Promise.all([listProducts(), listDishes()]);
    setProducts(p);
    setDishes(d);
  }, []);
  const reloadDishes = useCallback(async () => {
    setDishes(await listDishes());
  }, []);

  const updateSettings = useCallback(async (patch: Partial<Omit<Settings, "user_id">>) => {
    setSettings((s) => (s ? { ...s, ...patch } : s));
    try {
      setSettings(await saveSettings(patch));
    } catch (e) {
      toast((e as Error).message, "error");
      setSettings(await loadSettings());
    }
  }, [toast]);

  const signOut = useCallback(async () => {
    await supabase().auth.signOut();
  }, []);

  const value = useMemo<AppState | null>(
    () => (session && settings ? { session, settings, updateSettings, products, reloadProducts, dishes, reloadDishes, date, setDate, toast, signOut, diaryVersion, bumpDiary } : null),
    [session, settings, updateSettings, products, reloadProducts, dishes, reloadDishes, date, toast, signOut, diaryVersion, bumpDiary],
  );

  let body: ReactNode;
  if (!mounted) body = loading;
  else if (!isConfigured) body = notConfigured;
  else if (!authReady) body = loading;
  else if (!session) body = login;
  else if (loadError)
    body = (
      <div className="mx-auto max-w-md p-6 text-center">
        <p className="font-medium">Не удалось загрузить данные</p>
        <p className="mt-2 text-sm text-muted">{loadError}</p>
        <button className="mt-4 text-sm text-accent underline" onClick={() => location.reload()}>Повторить</button>
      </div>
    );
  else if (!value) body = loading;
  else body = <Ctx.Provider value={value}>{children}</Ctx.Provider>;

  return (
    <>
      {body}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 md:bottom-6" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`anim-sheet pointer-events-auto max-w-md rounded-xl px-4 py-2.5 text-sm shadow-lg ${t.kind === "error" ? "bg-danger text-white" : "bg-text text-bg"}`}>
            {t.msg}
          </div>
        ))}
      </div>
    </>
  );
}
