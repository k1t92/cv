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

export const DEFAULT_PROGRAM: Omit<WorkoutTemplate, "updatedAt">[] = [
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
