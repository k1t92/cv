import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { db, DEFAULT_SETTINGS } from "./db";
import { timerSnapshot, timerSubscribe } from "./timer";
import type { Exercise, Session, Settings, WorkoutTemplate } from "./types";

const EMPTY: never[] = [];

export function useSessions(): Session[] | undefined {
  return useLiveQuery(() => db.sessions.toArray());
}

export function useActiveSession(): Session | null | undefined {
  return useLiveQuery(async () => (await db.sessions.where("status").equals("active").first()) ?? null);
}

export function useExercises(): Exercise[] {
  return useLiveQuery(() => db.exercises.toArray()) ?? EMPTY;
}

export function useExerciseMap(): Map<string, Exercise> {
  const list = useExercises();
  return useMemo(() => new Map(list.map((e) => [e.id, e])), [list]);
}

export function useTemplates(): WorkoutTemplate[] {
  return useLiveQuery(() => db.templates.toArray().then((t) => t.sort((a, b) => a.id.localeCompare(b.id)))) ?? EMPTY;
}

export function useSettings(): Settings {
  return useLiveQuery(async () => ({ ...DEFAULT_SETTINGS, ...(await db.settings.get("settings")) })) ?? DEFAULT_SETTINGS;
}

export function useMeta<T>(key: string): T | undefined {
  return useLiveQuery(async () => (await db.meta.get(key))?.value as T | undefined, [key]);
}

export function useTimer() {
  return useSyncExternalStore(timerSubscribe, timerSnapshot, () => null);
}

/** Перерисовка раз в `ms` — для часов «идёт 34 мин». */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}
