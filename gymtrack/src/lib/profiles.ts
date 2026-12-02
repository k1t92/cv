import Dexie, { type EntityTable } from "dexie";
import type { PresetId } from "@/data/program";
import { uid } from "./db";

/**
 * Профили: у каждого своя база (план, тренировки, история, замеры, фото, настройки).
 * Реестр профилей — отдельная маленькая база, текущий профиль дублируется в localStorage.
 * Первый профиль использует старую базу «gymtrack», поэтому существующие данные не трогаются.
 */
export interface Profile {
  id: string;
  name: string;
  dbName: string;
  preset: PresetId;
  createdAt: number;
}

class ProfilesDB extends Dexie {
  profiles!: EntityTable<Profile, "id">;
  kv!: EntityTable<{ key: string; value: string }, "key">;
  constructor(name: string) {
    super(name);
    this.version(1).stores({ profiles: "id, createdAt", kv: "key" });
  }
}

export let pdb = new ProfilesDB("gymtrack-profiles");
/** Только для тестов. */
export function useProfilesDbForTests(name: string) {
  pdb = new ProfilesDB(name);
}

const LS_KEY = "gymtrack.profile";
let current: Profile | null = null;

export function currentProfile(): Profile {
  if (!current) throw new Error("profiles not initialised");
  return current;
}

function lsGet(): string | null {
  try { return localStorage.getItem(LS_KEY); } catch { return null; }
}
function lsSet(id: string) {
  try { localStorage.setItem(LS_KEY, id); } catch { /* нет доступа — останется в IndexedDB */ }
}

export async function initProfiles(): Promise<Profile> {
  if ((await pdb.profiles.count()) === 0) {
    await pdb.profiles.add({ id: "main", name: "Профиль 1", dbName: "gymtrack", preset: "ul4", createdAt: Date.now() });
  }
  const id = lsGet() ?? (await pdb.kv.get("current"))?.value;
  let p = id ? await pdb.profiles.get(id) : undefined;
  if (!p) p = (await pdb.profiles.orderBy("createdAt").first())!;
  current = p;
  return p;
}

export async function listProfiles(): Promise<Profile[]> {
  return pdb.profiles.orderBy("createdAt").toArray();
}

export async function createProfile(name: string, preset: PresetId): Promise<Profile> {
  const id = uid().replace(/-/g, "").slice(0, 12);
  const p: Profile = { id, name: name.trim() || "Новый профиль", dbName: `gymtrack-${id}`, preset, createdAt: Date.now() };
  await pdb.profiles.add(p);
  return p;
}

export async function renameProfile(id: string, name: string): Promise<void> {
  await pdb.profiles.update(id, { name: name.trim() || "Профиль" });
  if (current?.id === id) current = { ...current, name: name.trim() || "Профиль" };
}

/** Запоминает выбор; применяет перезагрузка (reload = false — для тестов). */
export async function setCurrentProfile(id: string, reload = true): Promise<void> {
  lsSet(id);
  await pdb.kv.put({ key: "current", value: id });
  if (reload) location.reload();
}

/** Удаляет профиль и всю его базу. Текущий и последний оставшийся профиль удалить нельзя. */
export async function deleteProfile(id: string): Promise<void> {
  const p = await pdb.profiles.get(id);
  if (!p) return;
  if (current?.id === id) throw new Error("Нельзя удалить профиль, который сейчас открыт");
  if ((await pdb.profiles.count()) <= 1) throw new Error("Нельзя удалить единственный профиль");
  await Dexie.delete(p.dbName);
  await pdb.profiles.delete(id);
}

export function timerKey(p: Profile): string {
  return p.id === "main" ? "gymtrack.timer" : `gymtrack.timer.${p.id}`;
}
