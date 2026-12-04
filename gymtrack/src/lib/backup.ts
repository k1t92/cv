import { db, setMeta, type GymDB } from "./db";
import { currentProfile } from "./profiles";
import type { BodyEntry, Exercise, Session, Settings, WorkoutTemplate } from "./types";

export interface Backup {
  app: "gymtrack";
  version: 1;
  exportedAt: string;
  profileName?: string;
  exercises: Exercise[];
  templates: WorkoutTemplate[];
  sessions: Session[];
  body: BodyEntry[];
  settings: Settings[];
  photos: { id: string; date: string; createdAt: number; dataUrl: string }[];
}

function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });
}

async function dataUrlToBlob(u: string): Promise<Blob> {
  return (await fetch(u)).blob();
}

export async function makeBackup(d: GymDB = db, withPhotos = true): Promise<Backup> {
  const photos = withPhotos ? await d.photos.toArray() : [];
  return {
    app: "gymtrack", version: 1, exportedAt: new Date().toISOString(),
    exercises: await d.exercises.toArray(),
    templates: await d.templates.toArray(),
    sessions: await d.sessions.toArray(),
    body: await d.body.toArray(),
    settings: await d.settings.toArray(),
    photos: await Promise.all(photos.map(async (p) => ({ id: p.id, date: p.date, createdAt: p.createdAt, dataUrl: await blobToDataUrl(p.blob) }))),
  };
}

export function validateBackup(x: unknown): x is Backup {
  const b = x as Backup;
  return !!b && b.app === "gymtrack" && Array.isArray(b.sessions) && Array.isArray(b.templates) && Array.isArray(b.exercises);
}

/** Полная замена данных из копии (в одной транзакции — либо всё, либо ничего). */
export async function restoreBackup(b: Backup, d: GymDB = db): Promise<void> {
  if (!validateBackup(b)) throw new Error("Это не файл резервной копии GymTrack");
  const photos = await Promise.all((b.photos ?? []).map(async (p) => ({ id: p.id, date: p.date, createdAt: p.createdAt, blob: await dataUrlToBlob(p.dataUrl) })));
  await d.transaction("rw", [d.exercises, d.templates, d.sessions, d.body, d.settings, d.photos], async () => {
    await Promise.all([d.exercises.clear(), d.templates.clear(), d.sessions.clear(), d.body.clear(), d.settings.clear(), d.photos.clear()]);
    await d.exercises.bulkPut(b.exercises);
    await d.templates.bulkPut(b.templates);
    await d.sessions.bulkPut(b.sessions);
    await d.body.bulkPut(b.body ?? []);
    await d.settings.bulkPut(b.settings ?? []);
    await d.photos.bulkPut(photos);
  });
}

export async function downloadBackup(withPhotos: boolean): Promise<void> {
  const b = await makeBackup(db, withPhotos);
  const prof = currentProfile();
  b.profileName = prof.name;
  const slug = prof.id === "main" ? "" : `-${prof.name.replace(/[^\p{L}\p{N}]+/gu, "_").slice(0, 24)}`;
  const name = `gymtrack${slug}-${b.exportedAt.slice(0, 10)}.json`;
  const file = new File([JSON.stringify(b)], name, { type: "application/json" });
  // На iPhone — системное меню «Поделиться» (Сохранить в Файлы / iCloud), иначе обычная загрузка.
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: name });
      await setMeta("lastBackup", Date.now());
      return;
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  await setMeta("lastBackup", Date.now());
}

export function sessionsToCsv(sessions: Session[], names: Map<string, string>): string {
  const rows = [["date", "workout", "exercise", "set", "weight_kg", "reps", "rir", "warmup"]];
  for (const s of [...sessions].filter((x) => x.status === "done").sort((a, b) => a.startedAt - b.startedAt)) {
    const date = new Date(s.startedAt).toISOString();
    for (const e of s.exercises) {
      e.sets.filter((x) => x.done).forEach((x, i) => rows.push([date, s.workoutId, names.get(e.exerciseId) ?? e.exerciseId, String(i + 1), String(x.weight ?? ""), String(x.reps ?? ""), String(x.rir ?? ""), x.warmup ? "1" : ""]));
    }
  }
  return rows.map((r) => r.map((c) => (/[",\n;]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(",")).join("\n");
}
