import type { PlanItem, WorkoutTemplate } from "@/lib/types";

/**
 * ВНИМАНИЕ: в исходном задании были только названия тренировок и альтернативы,
 * без таблиц подходов/повторений/RIR/отдыха. Поэтому упражнения, у которых
 * есть альтернативы из задания, стоят на месте, а остальное — ЧЕРНОВИК.
 * Приложение показывает баннер «Сверь программу», пока план не подтверждён
 * в PLAN → «Программа сверена». Правится всё в редакторе плана.
 */
let n = 0;
const it = (
  exerciseId: string, sets: number, repMin: number, repMax: number, rir: string, restSec: number,
  alternatives: string[] = [], extra: Partial<PlanItem> = {},
): PlanItem => ({ id: `p${++n}`, exerciseId, sets, repMin, repMax, rir, restSec, alternatives, ...extra });

const UPPER_LOWER_4: Omit<WorkoutTemplate, "updatedAt">[] = [
  {
    id: "A", title: "Upper Body", focus: "Chest focus",
    items: [
      it("bench-press", 3, 6, 8, "2", 180, ["smith-bench"]),
      it("incline-db-press", 3, 8, 10, "2", 120, ["machine-chest-press"]),
      it("lat-pulldown", 3, 8, 10, "2", 120),
      it("db-row", 3, 8, 10, "2", 90, ["machine-row"], { perSide: true }),
      it("db-lateral-raise", 3, 12, 15, "1", 60, ["machine-lateral-raise"]),
      it("triceps-pushdown", 2, 10, 12, "1", 60),
    ],
  },
  {
    id: "B", title: "Lower Body", focus: "Quad focus",
    items: [
      it("back-squat", 3, 6, 8, "2", 180, ["smith-squat"]),
      it("rdl", 3, 8, 10, "2", 150),
      it("leg-press", 3, 10, 12, "2", 120),
      it("leg-extension", 3, 12, 15, "1", 90),
      it("seated-leg-curl", 3, 10, 12, "1", 90),
      it("standing-calf-raise", 3, 10, 15, "1", 60),
    ],
  },
  {
    id: "C", title: "Upper Body", focus: "Chest & Arms",
    items: [
      it("incline-smith-press", 3, 8, 10, "2", 150, ["incline-db-press"]),
      it("machine-row", 3, 8, 10, "2", 120, ["seated-cable-row"]),
      it("pec-deck", 3, 10, 12, "1", 90, ["cable-crossover"]),
      it("lat-pulldown", 3, 10, 12, "2", 90),
      it("db-lateral-raise", 3, 12, 15, "1", 60, ["machine-lateral-raise"]),
      it("ez-curl", 3, 8, 12, "1", 75, ["db-hammer-curl"]),
      it("overhead-ext", 3, 10, 12, "1", 75, ["triceps-pushdown"]),
    ],
  },
  {
    id: "D", title: "Lower Body", focus: "Unilateral & Hamstrings",
    items: [
      it("bulgarian-split-squat", 3, 8, 10, "2", 120, ["reverse-lunge"], { perSide: true }),
      it("rdl", 3, 6, 8, "2", 180),
      it("lying-leg-curl", 3, 10, 12, "1", 90, ["seated-leg-curl"]),
      it("hip-thrust", 3, 8, 10, "2", 120),
      it("back-extension", 2, 10, 15, "2", 90),
      it("seated-calf-raise", 3, 12, 15, "1", 60, ["standing-calf-raise"]),
    ],
  },
];

/**
 * Фулбоди на 3 дня — программа второго профиля, перенесена как есть (упражнения, подходы,
 * повторения, стартовые веса). В исходнике не было RIR и отдыха: стоят значения по умолчанию
 * (база — RIR 2 и 2 мин, изоляция — RIR 1 и 60–90 с).
 */
const sw = (startWeight: number): Partial<PlanItem> => ({ startWeight });
const FULL_BODY_3: Omit<WorkoutTemplate, "updatedAt">[] = [
  {
    id: "A", title: "День 1", focus: "Full Body",
    items: [
      it("leg-press", 3, 10, 10, "2", 120, [], sw(60)),
      it("leg-extension", 2, 12, 12, "1", 90, [], sw(40)),
      it("bench-press", 3, 10, 10, "2", 120, ["smith-bench"], sw(40)),
      it("seated-cable-row", 3, 12, 12, "2", 90, ["machine-row"], sw(35)),
      it("lat-pulldown", 2, 12, 12, "2", 90, [], sw(30)),
      it("db-lateral-raise", 2, 15, 15, "1", 60, ["machine-lateral-raise"], sw(6)),
      it("db-curl", 2, 12, 12, "1", 60, ["db-hammer-curl"], sw(12)),
    ],
  },
  {
    id: "B", title: "День 2", focus: "Full Body",
    items: [
      it("back-squat", 3, 12, 12, "2", 120, ["smith-squat"], sw(40)),
      it("seated-leg-curl", 3, 12, 12, "1", 90, ["lying-leg-curl"], { startWeight: 30, note: "Вес подбери по себе, ориентир ~30 кг" }),
      it("hip-adduction", 2, 12, 12, "1", 60, [], sw(30)),
      it("incline-db-press", 3, 12, 12, "2", 120, ["machine-chest-press"], sw(12)),
      it("triceps-pushdown", 3, 12, 12, "1", 60, [], { startWeight: 25, note: "25–30 кг" }),
      it("db-overhead-ext", 2, 10, 10, "1", 60, ["overhead-ext"], sw(12)),
      it("db-row", 3, 8, 12, "2", 90, ["machine-row"], { startWeight: 12, perSide: true }),
    ],
  },
  {
    id: "C", title: "День 3", focus: "Full Body",
    items: [
      it("db-shoulder-press", 3, 12, 12, "2", 120, [], sw(10)),
      it("machine-chest-press", 3, 12, 12, "2", 90, ["incline-db-press"], sw(30)),
      it("seated-cable-row", 3, 12, 12, "2", 90, ["machine-row"], sw(35)),
      it("db-shrug", 2, 15, 15, "1", 60, [], sw(15)),
      it("seated-leg-curl", 2, 15, 15, "1", 60, ["lying-leg-curl"], sw(40)),
      it("db-lateral-raise", 2, 15, 15, "1", 60, ["machine-lateral-raise"], sw(6)),
      it("barbell-curl", 2, 12, 12, "1", 60, ["ez-curl"], sw(30)),
    ],
  },
];

/** План третьего профиля (акцент на ягодицы и ноги), перенесён как есть. */
const GLUTES_3: Omit<WorkoutTemplate, "updatedAt">[] = [
  {
    id: "A", title: "День A", focus: "Ягодицы · Ноги · Спина",
    items: [
      it("smith-hip-thrust", 3, 6, 10, "2", 120, ["hip-thrust"]),
      it("smith-squat", 3, 8, 12, "2", 120, ["goblet-squat"]),
      it("db-rdl", 3, 10, 12, "2", 120, ["rdl"]),
      it("lat-pulldown", 3, 10, 12, "2", 90),
      it("incline-db-press", 2, 10, 12, "2", 90, ["machine-chest-press"]),
    ],
  },
  {
    id: "B", title: "День B", focus: "Ноги · Ягодицы · Спина",
    items: [
      it("bulgarian-split-squat", 3, 8, 12, "2", 120, ["reverse-lunge"], { perSide: true }),
      it("leg-press", 3, 10, 15, "2", 120, [], { note: "Стопы высоко и широко на платформе" }),
      it("seated-leg-curl", 3, 10, 15, "1–2", 90, ["lying-leg-curl"]),
      it("machine-row", 3, 10, 12, "2", 90, ["seated-cable-row"]),
      it("hip-abduction", 2, 15, 20, "1", 60),
      it("machine-crunch", 2, 12, 15, "2", 60, [], { note: "RIR в плане не указан — стоит 2" }),
    ],
  },
  {
    id: "C", title: "День C", focus: "Ягодицы · Плечи · Спина",
    items: [
      it("smith-hip-thrust", 3, 12, 15, "1–2", 90, ["hip-thrust"]),
      it("reverse-lunge", 3, 10, 10, "2", 90, [], { perSide: true }),
      it("cable-kickback", 3, 12, 15, "1", 60, [], { perSide: true }),
      it("db-shoulder-press", 2, 10, 12, "2", 90),
      it("seated-cable-row", 2, 10, 12, "2", 90, ["machine-row"]),
      it("hip-abduction", 2, 15, 20, "1", 60),
    ],
  },
];

export type PresetId = "ul4" | "fb3" | "gl3" | "empty";

export const PRESETS: Record<PresetId, { label: string; hint: string; note?: string; program: Omit<WorkoutTemplate, "updatedAt">[] }> = {
  ul4: {
    label: "Upper / Lower · 4 дня", hint: "A — верх, B — низ, C — верх, D — низ",
    note: "Таблицы подходов, повторений, RIR и отдыха не были переданы — здесь черновик. Упражнения с альтернативами из задания на месте; остальное проверь и поправь (✎), затем подтверди.",
    program: UPPER_LOWER_4,
  },
  fb3: {
    label: "Full Body · 3 дня", hint: "День 1 → День 2 → День 3, всё тело каждый раз",
    note: "Упражнения, подходы, повторения и стартовые веса перенесены из твоего плана. RIR и отдых в нём не были указаны — стоят значения по умолчанию (база RIR 2 / 2 мин, изоляция RIR 1 / 60–90 с). Поправь при необходимости и подтверди.",
    program: FULL_BODY_3,
  },
  gl3: {
    label: "Ягодицы + ноги · 3 дня", hint: "A → B → C, акцент на ягодицы, верх поддерживающе",
    note: "Упражнения, подходы, повторения, RIR и отдых перенесены из плана как есть. Стартовых весов в нём нет — первую тренировку начни с комфортного веса на RIR 3. У скручиваний RIR не был указан — стоит 2.",
    program: GLUTES_3,
  },
  empty: {
    label: "Пустой план", hint: "Одна тренировка A — добавишь упражнения сам",
    program: [{ id: "A", title: "Тренировка A", focus: "", items: [] }],
  },
};

/** План первого профиля (совместимость со старым кодом). */
export const DEFAULT_PROGRAM = UPPER_LOWER_4;
