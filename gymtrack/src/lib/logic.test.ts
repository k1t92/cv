import { describe, expect, it } from "vitest";
import { deloadState, e1rm, exerciseHistory, nextTemplateId, nextWorkoutId, plates, prsForSet, records, recommend, weekStreak, workoutsThisWeek } from "./logic";
import type { Session, WorkoutId } from "./types";

const DAY = 86_400_000;
let k = 0;
function sess(workoutId: WorkoutId, startedAt: number, sets: [number, number, number?][] = [], exerciseId = "bench-press"): Session {
  return {
    id: `s${++k}`, workoutId, startedAt, endedAt: startedAt + 3600_000, status: "done", currentIndex: 0, notes: {}, updatedAt: startedAt,
    exercises: [{ id: `e${k}`, exerciseId, target: { sets: 3, repMin: 6, repMax: 8, rir: "2", restSec: 120 },
      sets: sets.map(([weight, reps, rir], i) => ({ id: `x${k}${i}`, weight, reps, rir: rir ?? null, done: true })) }],
  };
}
const T = { sets: 3, repMin: 6, repMax: 8, rir: "2" };

describe("cycle", () => {
  it("starts at A and follows A→B→C→D→A regardless of dates", () => {
    const C4 = ["A", "B", "C", "D"];
    expect(nextWorkoutId([], C4)).toBe("A");
    expect(nextWorkoutId([sess("A", 1), sess("B", 2)], C4)).toBe("C");
    expect(nextWorkoutId([sess("D", 5), sess("C", 3)], C4)).toBe("A");
  });
  it("supports a 3-day cycle and deleted days", () => {
    const C3 = ["A", "B", "C"];
    expect(nextWorkoutId([sess("C", 5)], C3)).toBe("A");
    expect(nextWorkoutId([sess("D", 5)], C3)).toBe("A");
    expect(nextWorkoutId([], [])).toBeUndefined();
    expect(nextTemplateId(["A", "B", "D"])).toBe("C");
  });
  it("ignores active sessions", () => {
    const a = { ...sess("B", 10), status: "active" as const };
    expect(nextWorkoutId([sess("A", 1), a], ["A", "B", "C", "D"])).toBe("B");
  });
});

describe("week stats", () => {
  const now = new Date("2026-12-03T12:00:00").getTime(); // четверг
  it("counts this week from Monday", () => {
    expect(workoutsThisWeek([sess("A", now - DAY), sess("B", now - 5 * DAY)], now)).toBe(1);
  });
  it("streak does not break during the current week", () => {
    expect(weekStreak([sess("A", now - 7 * DAY), sess("B", now - 14 * DAY)], now)).toBe(2);
    expect(weekStreak([sess("A", now), sess("B", now - 21 * DAY)], now)).toBe(1);
  });
});

describe("progression", () => {
  it("suggests increase only when all sets hit the top with enough RIR", () => {
    const h = exerciseHistory([sess("A", 1, [[60, 8, 2], [60, 8, 2], [60, 8, 2]])], "bench-press");
    const r = recommend(h, T, 2.5, false);
    expect(r.kind).toBe("increase");
    expect(r.suggestedWeight).toBe(62.5);
  });
  it("does not increase when RIR was lower than target", () => {
    const h = exerciseHistory([sess("A", 1, [[60, 8, 0], [60, 8, 2], [60, 8, 2]])], "bench-press");
    expect(recommend(h, T, 2.5, false).kind).toBe("reps");
  });
  it("asks for reps when within range", () => {
    const h = exerciseHistory([sess("A", 1, [[60, 8], [60, 7], [60, 6]])], "bench-press");
    expect(recommend(h, T, 2.5, false).kind).toBe("reps");
  });
  it("keeps weight when below minimum, recovery when it repeats", () => {
    const one = exerciseHistory([sess("A", 1, [[60, 7], [60, 5], [60, 5]])], "bench-press");
    expect(recommend(one, T, 2.5, false).kind).toBe("keep");
    const two = exerciseHistory([sess("A", 1, [[60, 7], [60, 5]]), sess("C", 2, [[60, 6], [60, 5]])], "bench-press");
    expect(recommend(two, T, 2.5, false).kind).toBe("recovery");
  });
  it("detects a stall over three sessions", () => {
    const h = exerciseHistory([1, 2, 3].map((t) => sess("A", t, [[60, 7], [60, 6], [60, 6]])), "bench-press");
    expect(recommend(h, T, 2.5, false).kind).toBe("recovery");
  });
  it("calibration period overrides", () => {
    const h = exerciseHistory([sess("A", 1, [[60, 8], [60, 8], [60, 8]])], "bench-press");
    expect(recommend(h, T, 2.5, true).kind).toBe("calibrate");
  });
});

describe("records", () => {
  it("tracks max weight, e1rm and PR detection", () => {
    const h = exerciseHistory([sess("A", 1, [[60, 8], [70, 2]])], "bench-press");
    const r = records(h);
    expect(r.maxWeight?.weight).toBe(70);
    expect(r.bestE1rm?.value).toBeCloseTo(e1rm(60, 8));
    expect(prsForSet(r, 72.5, 1)).toContain("вес");
    expect(prsForSet(r, 60, 6)).toEqual([]);
    expect(prsForSet({}, 100, 10)).toEqual([]);
  });
});

describe("plates", () => {
  it("loads greedily per side", () => {
    expect(plates(100, 20, [25, 20, 15, 10, 5, 2.5, 1.25]).perSide).toEqual([25, 15]);
    expect(plates(62.5, 20, [20, 10, 5, 2.5, 1.25]).perSide).toEqual([20, 1.25]);
    const r = plates(61, 20, [20, 10, 5, 2.5, 1.25]);
    expect(r.remainder).toBeCloseTo(1);
  });
});

describe("deload", () => {
  it("is due after 6 weeks and can be snoozed", () => {
    const now = new Date("2026-12-01T12:00:00").getTime();
    expect(deloadState({ programStart: "2026-10-10" }, [], now).due).toBe(true);
    expect(deloadState({ programStart: "2026-11-10" }, [], now).due).toBe(false);
    expect(deloadState({ programStart: "2026-10-10", deloadSnoozeUntil: "2026-12-05" }, [], now).due).toBe(false);
    expect(deloadState({ programStart: "2026-09-01" }, [], now).strong).toBe(true);
  });
});

import { shortcutUrl } from "./timer";
describe("system timer shortcut", () => {
  it("builds a Shortcuts URL with seconds as text input", () => {
    expect(shortcutUrl(180)).toBe("shortcuts://run-shortcut?name=GymTimer&input=text&text=180");
    expect(shortcutUrl(90.4, "Мой таймер")).toBe("shortcuts://run-shortcut?name=%D0%9C%D0%BE%D0%B9%20%D1%82%D0%B0%D0%B9%D0%BC%D0%B5%D1%80&input=text&text=90");
  });
});
