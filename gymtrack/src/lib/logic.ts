import { type ExerciseLog, type Session, type SetLog, type Settings, type WorkoutId } from "./types";

const DAY = 86_400_000;

// ───────── цикл A → B → C… по порядку тренировок в плане (без привязки к дням недели)
export function nextWorkoutId(sessions: Session[], cycle: WorkoutId[]): WorkoutId | undefined {
  if (!cycle.length) return undefined;
  const last = lastDone(sessions);
  const i = last ? cycle.indexOf(last.workoutId) : -1;
  return cycle[(i + 1) % cycle.length]; // последняя тренировка удалена из плана → начинаем с первой
}

/** Следующая свободная буква для новой тренировки. */
export function nextTemplateId(ids: string[]): string {
  for (let c = 65; c <= 90; c++) if (!ids.includes(String.fromCharCode(c))) return String.fromCharCode(c);
  return `W${ids.length + 1}`;
}

export function lastDone(sessions: Session[]): Session | undefined {
  let best: Session | undefined;
  for (const s of sessions) if (s.status === "done" && (!best || s.startedAt > best.startedAt)) best = s;
  return best;
}

export function doneSessions(sessions: Session[]): Session[] {
  return sessions.filter((s) => s.status === "done").sort((a, b) => b.startedAt - a.startedAt);
}

// ───────── неделя / серия
export function startOfWeek(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  const dow = (d.getDay() + 6) % 7; // понедельник = 0
  d.setDate(d.getDate() - dow);
  return d.getTime();
}

export function workoutsThisWeek(sessions: Session[], now = Date.now()): number {
  const from = startOfWeek(now);
  return sessions.filter((s) => s.status === "done" && s.startedAt >= from).length;
}

/** Серия: сколько недель подряд (включая текущую, если в ней уже была тренировка) с хотя бы одной тренировкой. */
export function weekStreak(sessions: Session[], now = Date.now()): number {
  const weeks = new Set(sessions.filter((s) => s.status === "done").map((s) => startOfWeek(s.startedAt)));
  let w = startOfWeek(now);
  if (!weeks.has(w)) w = startOfWeek(w - DAY); // текущая неделя ещё не закончилась — серия не прервана
  let n = 0;
  while (weeks.has(w)) {
    n++;
    w = startOfWeek(w - DAY);
  }
  return n;
}

// ───────── объём и сила
export function isWorking(s: SetLog): s is SetLog & { weight: number; reps: number } {
  return s.done && !s.warmup && s.weight != null && s.reps != null && s.reps > 0;
}

export function e1rm(weight: number, reps: number): number {
  if (reps <= 0) return 0;
  if (reps === 1) return weight;
  return weight * (1 + Math.min(reps, 15) / 30); // Эпли
}

export function exerciseVolume(ex: ExerciseLog): number {
  return ex.sets.filter(isWorking).reduce((a, s) => a + s.weight * s.reps, 0);
}

export function sessionVolume(s: Session): number {
  return s.exercises.reduce((a, e) => a + exerciseVolume(e), 0);
}

export function sessionSetCount(s: Session): number {
  return s.exercises.reduce((a, e) => a + e.sets.filter(isWorking).length, 0);
}

export function durationMin(s: Session): number {
  return Math.max(0, Math.round(((s.endedAt ?? Date.now()) - s.startedAt) / 60_000));
}

// ───────── история упражнения
export interface ExerciseEntry {
  sessionId: string;
  date: number;
  log: ExerciseLog;
  sets: (SetLog & { weight: number; reps: number })[];
  topWeight: number;
  bestE1rm: number;
  volume: number;
  totalReps: number;
}

/** Все завершённые выполнения упражнения, новые первыми. `beforeTs` — исключить текущую тренировку. */
export function exerciseHistory(sessions: Session[], exerciseId: string, beforeTs = Infinity): ExerciseEntry[] {
  const out: ExerciseEntry[] = [];
  for (const s of sessions) {
    if (s.status !== "done" || s.startedAt >= beforeTs) continue;
    for (const log of s.exercises) {
      if (log.exerciseId !== exerciseId) continue;
      const sets = log.sets.filter(isWorking);
      if (!sets.length) continue;
      out.push({
        sessionId: s.id, date: s.startedAt, log, sets,
        topWeight: Math.max(...sets.map((x) => x.weight)),
        bestE1rm: Math.max(...sets.map((x) => e1rm(x.weight, x.reps))),
        volume: sets.reduce((a, x) => a + x.weight * x.reps, 0),
        totalReps: sets.reduce((a, x) => a + x.reps, 0),
      });
    }
  }
  return out.sort((a, b) => b.date - a.date);
}

export interface Records {
  maxWeight?: { weight: number; reps: number; date: number };
  bestE1rm?: { value: number; weight: number; reps: number; date: number };
  maxReps?: { weight: number; reps: number; date: number };
  bestVolume?: { value: number; date: number };
}

export function records(history: ExerciseEntry[]): Records {
  const r: Records = {};
  for (const h of history) {
    for (const s of h.sets) {
      if (!r.maxWeight || s.weight > r.maxWeight.weight || (s.weight === r.maxWeight.weight && s.reps > r.maxWeight.reps)) r.maxWeight = { weight: s.weight, reps: s.reps, date: h.date };
      const e = e1rm(s.weight, s.reps);
      if (!r.bestE1rm || e > r.bestE1rm.value) r.bestE1rm = { value: e, weight: s.weight, reps: s.reps, date: h.date };
      if (!r.maxReps || s.reps > r.maxReps.reps || (s.reps === r.maxReps.reps && s.weight > r.maxReps.weight)) r.maxReps = { weight: s.weight, reps: s.reps, date: h.date };
    }
    if (!r.bestVolume || h.volume > r.bestVolume.value) r.bestVolume = { value: h.volume, date: h.date };
  }
  return r;
}

/** Какие рекорды побил подход по сравнению с прошлой историей. */
export function prsForSet(prev: Records, weight: number, reps: number): string[] {
  const out: string[] = [];
  if (!prev.maxWeight) return out; // первая тренировка — не «рекорд»
  if (weight > prev.maxWeight.weight) out.push("вес");
  if (prev.bestE1rm && e1rm(weight, reps) > prev.bestE1rm.value + 0.01) out.push("1ПМ");
  if (prev.maxReps && reps > prev.maxReps.reps && weight >= prev.maxReps.weight) out.push("повторения");
  return out;
}

// ───────── прогрессия
export type RecKind = "start" | "calibrate" | "increase" | "reps" | "keep" | "recovery";

export interface Recommendation {
  kind: RecKind;
  title: string;
  detail: string;
  /** Предложенный вес — применяется только по нажатию пользователя. */
  suggestedWeight?: number;
  lastWeight?: number;
}

export const REC_LABEL: Record<RecKind, string> = {
  start: "First Session",
  calibrate: "Calibration · RIR 3",
  increase: "Increase Weight",
  reps: "Improve Repetitions",
  keep: "Keep Current Weight",
  recovery: "Consider Recovery",
};

/** "1–2" → 1, "2" → 2, "" → null */
export function rirMin(rir: string): number | null {
  const m = rir.match(/\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}

export function programStartTs(settings: Pick<Settings, "programStart">, sessions: Session[]): number | null {
  if (settings.programStart) return new Date(settings.programStart + "T00:00:00").getTime();
  const done = sessions.filter((s) => s.status === "done");
  return done.length ? Math.min(...done.map((s) => s.startedAt)) : null;
}

export function inCalibration(settings: Pick<Settings, "programStart" | "calibrationWeeks">, sessions: Session[], now = Date.now()): boolean {
  const start = programStartTs(settings, sessions);
  if (start == null) return true;
  return now - start < settings.calibrationWeeks * 7 * DAY;
}

const round = (x: number, step: number) => Math.round(x / step) * step;

export function recommend(
  history: ExerciseEntry[],
  target: { sets: number; repMin: number; repMax: number; rir: string },
  increment: number,
  calibrating: boolean,
): Recommendation {
  const last = history[0];
  if (!last) {
    return { kind: calibrating ? "calibrate" : "start", title: REC_LABEL[calibrating ? "calibrate" : "start"], detail: "Истории нет. Подбери рабочий вес так, чтобы в запасе оставалось ~3 повторения (RIR 3)." };
  }
  const w = last.topWeight;
  const atTop = last.sets.filter((s) => s.weight === w);
  if (calibrating) {
    return { kind: "calibrate", title: REC_LABEL.calibrate, lastWeight: w, detail: `Период подбора весов. Работай с RIR 3; прошлый раз ${fmtKg(w)} × ${atTop.map((s) => s.reps).join("/")}.` };
  }
  const minRir = rirMin(target.rir);
  const enoughSets = atTop.length >= target.sets;
  const allTop = atTop.every((s) => s.reps >= target.repMax);
  const rirOk = atTop.every((s) => s.rir == null || minRir == null || s.rir >= minRir);
  if (enoughSets && allTop && rirOk) {
    const next = round(w + increment, 0.25);
    return { kind: "increase", title: REC_LABEL.increase, suggestedWeight: next, lastWeight: w, detail: `Во всех ${atTop.length} подходах ${target.repMax}+ повторений с нужным RIR. Предлагаю ${fmtKg(next)} (+${fmtKg(increment)}) — подтверди, если техника была чистой.` };
  }

  // застой: 3 последних выполнения не улучшили лучший 1ПМ и сумма повторений на том же весе не растёт
  const recent = history.slice(0, 3);
  if (recent.length === 3) {
    const before = history.slice(3);
    const bestBefore = before.length ? Math.max(...before.map((h) => h.bestE1rm)) : 0;
    const bestRecent = Math.max(...recent.map((h) => h.bestE1rm));
    const sameWeight = recent.every((h) => h.topWeight === w);
    const repsFlat = sameWeight && recent[0].totalReps <= recent[2].totalReps;
    if ((before.length && bestRecent <= bestBefore) || repsFlat) {
      return { kind: "recovery", title: REC_LABEL.recovery, lastWeight: w, detail: "Прогресс стоит 3 тренировки подряд. Проверь сон, питание и усталость; вариант — снизить вес на 5–10% и снова набрать повторения." };
    }
  }

  const below = atTop.filter((s) => s.reps < target.repMin).length;
  if (below > 0) {
    const prev = history[1];
    if (prev && prev.topWeight === w && prev.sets.some((s) => s.weight === w && s.reps < target.repMin)) {
      return { kind: "recovery", title: REC_LABEL.recovery, lastWeight: w, detail: `Второй раз подряд ниже ${target.repMin} повторений на ${fmtKg(w)}. Возможна усталость — оцени восстановление или снизь вес.` };
    }
    return { kind: "keep", title: REC_LABEL.keep, lastWeight: w, detail: `Оставь ${fmtKg(w)} и добери минимум ${target.repMin} повторений во всех подходах.` };
  }
  const missing = atTop.filter((s) => s.reps < target.repMax).length + Math.max(0, target.sets - atTop.length);
  return { kind: "reps", title: REC_LABEL.reps, lastWeight: w, detail: `Оставь ${fmtKg(w)}. До повышения: ${target.repMax} повторений во всех ${target.sets} подходах (не хватает в ${missing}).` };
}

// ───────── лёгкая неделя
export interface DeloadState { due: boolean; weeks: number; strong: boolean }

export function deloadState(settings: Pick<Settings, "programStart" | "lastDeload" | "deloadSnoozeUntil">, sessions: Session[], now = Date.now()): DeloadState {
  const ref = settings.lastDeload ? new Date(settings.lastDeload + "T00:00:00").getTime() : programStartTs(settings, sessions);
  if (ref == null) return { due: false, weeks: 0, strong: false };
  const weeks = Math.floor((now - ref) / (7 * DAY));
  const snoozed = settings.deloadSnoozeUntil && now < new Date(settings.deloadSnoozeUntil + "T00:00:00").getTime();
  return { due: weeks >= 6 && !snoozed, weeks, strong: weeks >= 8 };
}

// ───────── калькулятор блинов
export interface PlateResult { perSide: number[]; remainder: number; achieved: number }

export function plates(target: number, bar: number, available: number[]): PlateResult {
  let side = (target - bar) / 2;
  const perSide: number[] = [];
  if (side <= 0) return { perSide, remainder: Math.max(0, target - bar) === 0 ? 0 : target - bar, achieved: bar };
  for (const p of [...available].sort((a, b) => b - a)) {
    while (side >= p - 1e-9) {
      perSide.push(p);
      side = Math.round((side - p) * 1000) / 1000;
    }
  }
  const achieved = bar + perSide.reduce((a, b) => a + b, 0) * 2;
  return { perSide, remainder: Math.round((target - achieved) * 1000) / 1000, achieved };
}

// ───────── формат
export function fmtKg(x: number | null | undefined): string {
  if (x == null || Number.isNaN(x)) return "—";
  return `${Number.isInteger(x) ? x : Number(x.toFixed(2))} кг`;
}

export function fmtNum(x: number): string {
  return Math.round(x).toLocaleString("ru-RU");
}

export function fmtDuration(min: number): string {
  if (min < 60) return `${min} мин`;
  return `${Math.floor(min / 60)} ч ${min % 60} мин`;
}

export function isoDate(ts = Date.now()): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function fmtDate(ts: number, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }): string {
  return new Date(ts).toLocaleDateString("ru-RU", opts);
}

export function fmtTime(ts: number): string {
  return new Date(ts).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
}

export function daysAgo(ts: number, now = Date.now()): string {
  const d = Math.floor((startOfDay(now) - startOfDay(ts)) / DAY);
  if (d <= 0) return "сегодня";
  if (d === 1) return "вчера";
  return `${d} ${plural(d, "день", "дня", "дней")} назад`;
}

function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function plural(n: number, one: string, few: string, many: string): string {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}
