import { useCallback, useSyncExternalStore } from "react";

const EMPTY: string[] = [];
const memory = new Map<string, string[]>();
const listeners = new Set<() => void>();

function read(key: string) {
  if (!memory.has(key)) {
    let list: string[] = [];
    try {
      const raw = JSON.parse(localStorage.getItem(key) ?? "[]");
      if (Array.isArray(raw)) list = raw.filter((x) => typeof x === "string");
    } catch {}
    memory.set(key, list);
  }
  return memory.get(key)!;
}
function subscribe(fn: () => void) {
  const sync = (e: StorageEvent) => { if (e.key) memory.delete(e.key); else memory.clear(); fn(); };
  listeners.add(fn); addEventListener("storage", sync);
  return () => { listeners.delete(fn); removeEventListener("storage", sync); };
}

/** A list of photo IDs in localStorage, shared between components and tabs. */
export function useIdList(key: "erik:collection" | "erik:likes") {
  const ids = useSyncExternalStore(subscribe, () => read(key), () => EMPTY);
  const set = useCallback((next: string[]) => {
    memory.set(key, next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
    listeners.forEach((l) => l());
  }, [key]);
  const toggle = useCallback((id: string) => {
    const now = read(key), has = now.includes(id);
    set(has ? now.filter((x) => x !== id) : [...now, id]);
    return !has;
  }, [key, set]);
  return { ids, set, toggle };
}
