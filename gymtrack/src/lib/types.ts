export type Muscle =
  | "chest" | "frontDelts" | "sideDelts" | "rearDelts" | "biceps" | "triceps" | "forearms"
  | "abs" | "obliques" | "traps" | "upperBack" | "lats" | "lowerBack"
  | "glutes" | "quads" | "hamstrings" | "adductors" | "abductors" | "calves";

export type Equipment = "barbell" | "dumbbell" | "machine" | "cable" | "smith" | "bodyweight" | "other";

/** Схема движения: по ней рисуется анимированная SVG-демонстрация. */
export type Pattern =
  | "benchFlat" | "benchIncline" | "machinePress" | "flyMachine" | "cableFly" | "rowOneArm" | "rowMachine" | "rowCable"
  | "pulldown" | "lateralRaise" | "lateralMachine" | "shoulderPress" | "curl" | "pushdown" | "overheadExt"
  | "squat" | "legPress" | "rdl" | "legExtension" | "legCurlSeated" | "legCurlLying" | "splitSquat" | "lunge"
  | "hipThrust" | "backExtension" | "calfStanding" | "calfSeated" | "facePull" | "none";

export interface Exercise {
  id: string;
  name: string;          // русское название
  nameEn: string;
  equipment: Equipment;
  pattern: Pattern;
  primary: Muscle[];
  secondary: Muscle[];
  /** Шаг увеличения веса, кг (для подсказки прогрессии). */
  increment: number;
  /** Вес считается на штангу с грифом (для калькулятора блинов). */
  barbell?: boolean;
  setup: string[];       // исходное положение
  steps: string[];       // выполнение
  rom: string;           // амплитуда
  breathing: string;
  mistakes: string[];
  safety: string[];
  custom?: boolean;
  favorite?: boolean;
  updatedAt?: number;
}

/** Буква тренировки (A, B, C…). Порядок цикла = порядок тренировок в плане профиля. */
export type WorkoutId = string;

export interface PlanItem {
  id: string;
  exerciseId: string;
  sets: number;
  repMin: number;
  repMax: number;
  rir: string;           // "2" или "1–2" — как в программе
  restSec: number;
  alternatives: string[]; // exerciseId
  note?: string;
  /** Подходы на каждую сторону (одностороннее упражнение). */
  perSide?: boolean;
  /** Стартовый вес из программы — подставляется, пока по упражнению нет истории. */
  startWeight?: number;
}

export interface WorkoutTemplate {
  id: WorkoutId;
  title: string;         // "Upper Body"
  focus: string;         // "Chest focus"
  items: PlanItem[];
  updatedAt: number;
}

export interface SetLog {
  id: string;
  weight: number | null;
  reps: number | null;
  rir: number | null;
  done: boolean;
  doneAt?: number;
  warmup?: boolean;
}

export interface ExerciseLog {
  id: string;
  exerciseId: string;
  planItemId?: string;   // откуда пришло (для целей подходов/повторений)
  target: { sets: number; repMin: number; repMax: number; rir: string; restSec: number };
  sets: SetLog[];
  note?: string;
}

export interface SessionNotes {
  wellbeing?: number;    // 1–5
  energy?: number;
  fatigue?: number;
  sleep?: number;
  text?: string;
}

export interface Session {
  id: string;
  workoutId: WorkoutId;
  startedAt: number;
  endedAt?: number;
  status: "active" | "done";
  exercises: ExerciseLog[];
  currentIndex: number;
  notes: SessionNotes;
  updatedAt: number;
}

export interface BodyEntry {
  id: string;
  date: string;          // YYYY-MM-DD
  weight?: number;
  chest?: number;
  waist?: number;
  arm?: number;
  thigh?: number;
  note?: string;
  updatedAt: number;
}

export interface Photo {
  id: string;
  date: string;
  blob: Blob;
  createdAt: number;
}

export interface Settings {
  id: "settings";
  name: string;
  heightCm?: number;
  barWeight: number;
  plates: number[];      // доступные блины, кг
  calibrationWeeks: number;
  programStart?: string; // YYYY-MM-DD (по умолчанию — дата первой тренировки)
  lastDeload?: string;   // YYYY-MM-DD
  deloadSnoozeUntil?: string;
  programConfirmed?: boolean;
  /** Что проверить в программе (показывается в PLAN, пока программа не подтверждена). */
  programNote?: string;
  /** Дублировать отдых в системный таймер iPhone через «Команды» (Dynamic Island, звук при блокировке). */
  systemTimer?: boolean;
  shortcutName?: string;
  sound: boolean;
  vibrate: boolean;
  updatedAt: number;
}

export interface TimerState {
  /** Время окончания (ms) когда идёт; null на паузе. */
  endsAt: number | null;
  /** Остаток на паузе, сек. */
  pausedLeft: number | null;
  total: number;
  label: string;
}
