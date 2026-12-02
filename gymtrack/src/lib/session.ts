import { db, uid, type GymDB } from "./db";
import { exerciseHistory } from "./logic";
import type { ExerciseLog, PlanItem, Session, SetLog, WorkoutId, WorkoutTemplate } from "./types";

export function blankSet(weight: number | null = null): SetLog {
  return { id: uid(), weight, reps: null, rir: null, done: false };
}

export function logFromPlan(item: PlanItem, sessions: Session[], exerciseId = item.exerciseId): ExerciseLog {
  const last = exerciseHistory(sessions, exerciseId)[0];
  const sets: SetLog[] = Array.from({ length: item.sets }, (_, i) => blankSet(last ? (last.sets[i]?.weight ?? last.topWeight) : (item.startWeight ?? null)));
  return {
    id: uid(), exerciseId, planItemId: item.id,
    target: { sets: item.sets, repMin: item.repMin, repMax: item.repMax, rir: item.rir, restSec: item.restSec },
    sets,
  };
}

export async function startSession(workoutId: WorkoutId, template: WorkoutTemplate, d: GymDB = db): Promise<Session> {
  const active = await d.sessions.where("status").equals("active").first();
  if (active) return active;
  const sessions = await d.sessions.toArray();
  const now = Date.now();
  const s: Session = {
    id: uid(), workoutId, startedAt: now, status: "active", currentIndex: 0, notes: {}, updatedAt: now,
    exercises: template.items.map((it) => logFromPlan(it, sessions)),
  };
  await d.sessions.add(s);
  return s;
}

/** Атомарное изменение тренировки: читаем свежую версию из базы, меняем, сразу пишем. */
export async function mutate(id: string, fn: (s: Session) => void, d: GymDB = db): Promise<Session | undefined> {
  return d.transaction("rw", d.sessions, async () => {
    const s = await d.sessions.get(id);
    if (!s) return undefined;
    fn(s);
    s.updatedAt = Date.now();
    await d.sessions.put(s);
    return s;
  });
}

export async function finishSession(id: string, d: GymDB = db): Promise<void> {
  await mutate(id, (s) => {
    s.status = "done";
    s.endedAt = s.endedAt ?? Date.now();
    // в историю попадают только выполненные (DONE) подходы; пустые упражнения убираем
    for (const e of s.exercises) e.sets = e.sets.filter((x) => x.done);
    s.exercises = s.exercises.filter((e) => e.sets.length > 0);
  }, d);
}
