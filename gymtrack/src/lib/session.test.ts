import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { GymDB, seed } from "./db";
import { finishSession, mutate, startSession } from "./session";
import { makeBackup, restoreBackup } from "./backup";
import { nextWorkoutId } from "./logic";

describe("session persistence", () => {
  it("seeds, logs a workout, prefills next time, survives backup/restore", async () => {
    const d = new GymDB("t1");
    await seed(d);
    const tA = (await d.templates.get("A"))!;
    expect(tA.items.length).toBeGreaterThan(0);
    const s = await startSession("A", tA, d);
    // повторный старт возвращает ту же активную тренировку
    expect((await startSession("A", tA, d)).id).toBe(s.id);
    await mutate(s.id, (x) => {
      x.exercises[0].sets.forEach((set) => Object.assign(set, { weight: 60, reps: 8, done: true }));
    }, d);
    await finishSession(s.id, d);
    const done = (await d.sessions.get(s.id))!;
    expect(done.status).toBe("done");
    expect(done.exercises).toHaveLength(1); // пустые упражнения убраны
    expect(nextWorkoutId(await d.sessions.toArray(), ["A", "B", "C", "D"])).toBe("B");

    const s2 = await startSession("A", tA, d);
    expect(s2.exercises[0].sets[0].weight).toBe(60);

    const b = await makeBackup(d, false);
    const d2 = new GymDB("t2");
    await restoreBackup(JSON.parse(JSON.stringify(b)), d2);
    expect(await d2.sessions.count()).toBe(2);
    expect(await d2.exercises.count()).toBe(await d.exercises.count());
  });
});
