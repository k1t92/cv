import Dexie, { type EntityTable } from "dexie";
import { EXERCISES } from "@/data/exercises";
import { PRESETS, type PresetId } from "@/data/program";
import type { BodyEntry, Exercise, Photo, Session, Settings, WorkoutTemplate } from "./types";

/**
 * Локальная база (IndexedDB). Источник истины — устройство: всё работает без сети,
 * каждое изменение сразу пишется на диск. Резервная копия — экспорт JSON (lib/backup.ts).
 */
export class GymDB extends Dexie {
  exercises!: EntityTable<Exercise, "id">;
  templates!: EntityTable<WorkoutTemplate, "id">;
  sessions!: EntityTable<Session, "id">;
  body!: EntityTable<BodyEntry, "id">;
  photos!: EntityTable<Photo, "id">;
  settings!: EntityTable<Settings, "id">;
  meta!: EntityTable<{ key: string; value: unknown }, "key">;

  constructor(name = "gymtrack") {
    super(name);
    this.version(1).stores({
      exercises: "id, name, favorite",
      templates: "id",
      sessions: "id, status, startedAt, workoutId",
      body: "id, date",
      photos: "id, date",
      settings: "id",
      meta: "key",
    });
  }
}

/**
 * База текущего профиля. Каждый профиль — отдельная IndexedDB (см. lib/profiles.ts);
 * `db` назначается в main.tsx до первого рендера, переключение профиля перезагружает страницу.
 */
export let db: GymDB = undefined as unknown as GymDB;
export function openDb(name: string): GymDB {
  db = new GymDB(name);
  return db;
}

export const DEFAULT_SETTINGS: Settings = {
  id: "settings",
  name: "",
  barWeight: 20,
  plates: [25, 20, 15, 10, 5, 2.5, 1.25],
  calibrationWeeks: 2,
  sound: true,
  vibrate: true,
  updatedAt: 0,
};

export function uid(): string {
  return (crypto.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`);
}

/** Первый запуск: заполняем библиотеку и план; при обновлении приложения добавляем новые встроенные упражнения. */
export async function seed(d: GymDB = db, preset: PresetId = "ul4"): Promise<void> {
  const p = PRESETS[preset] ?? PRESETS.ul4;
  await d.transaction("rw", [d.exercises, d.templates, d.settings], async () => {
    const existing = new Set((await d.exercises.toCollection().primaryKeys()) as string[]);
    const missing = EXERCISES.filter((e) => !existing.has(e.id));
    if (missing.length) await d.exercises.bulkAdd(missing.map((e) => ({ ...e, updatedAt: 0 })));
    if ((await d.templates.count()) === 0) {
      await d.templates.bulkAdd(p.program.map((t) => ({ ...t, items: t.items.map((i) => ({ ...i, id: uid() })), updatedAt: 0 })));
    }
    if (!(await d.settings.get("settings"))) await d.settings.add({ ...DEFAULT_SETTINGS, programNote: p.note ?? "", programConfirmed: !p.note });
  });
}

export async function getSettings(d: GymDB = db): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...(await d.settings.get("settings")) };
}

export async function saveSettings(patch: Partial<Settings>, d: GymDB = db): Promise<void> {
  const cur = await getSettings(d);
  await d.settings.put({ ...cur, ...patch, id: "settings", updatedAt: Date.now() });
}

export async function getMeta<T>(key: string, d: GymDB = db): Promise<T | undefined> {
  return (await d.meta.get(key))?.value as T | undefined;
}
export async function setMeta(key: string, value: unknown, d: GymDB = db): Promise<void> {
  await d.meta.put({ key, value });
}

/** Просим браузер не вычищать базу при нехватке места (важно для Safari). */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true;
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
