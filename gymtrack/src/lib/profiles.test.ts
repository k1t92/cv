import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { GymDB, seed } from "./db";
import { createProfile, currentProfile, deleteProfile, initProfiles, listProfiles, setCurrentProfile, useProfilesDbForTests } from "./profiles";
import { startSession } from "./session";
import { EXERCISES } from "@/data/exercises";
import { PRESETS } from "@/data/program";

describe("profiles", () => {
  it("keeps the old database as the first profile and isolates new ones", async () => {
    useProfilesDbForTests("p-test-1");
    const main = await initProfiles();
    expect(main).toMatchObject({ id: "main", dbName: "gymtrack" });

    const fb = await createProfile("Full Body", "fb3");
    expect(fb.dbName).not.toBe(main.dbName);
    expect((await listProfiles()).map((p) => p.name)).toEqual(["Профиль 1", "Full Body"]);

    await setCurrentProfile(fb.id, false);
    expect((await initProfiles()).id).toBe(fb.id);
    expect(currentProfile().id).toBe(fb.id);

    // данные профилей не пересекаются
    const d1 = new GymDB(main.dbName), d2 = new GymDB(fb.dbName);
    await seed(d1, main.preset);
    await seed(d2, fb.preset);
    expect((await d1.templates.toArray()).map((t) => t.id)).toEqual(["A", "B", "C", "D"]);
    expect((await d2.templates.toArray()).map((t) => t.id)).toEqual(["A", "B", "C"]);
    const s = await startSession("A", (await d2.templates.get("A"))!, d2);
    expect(await d1.sessions.count()).toBe(0);
    // стартовые веса из программы подставляются без истории: жим ногами 60 кг
    expect(s.exercises[0].sets.map((x) => x.weight)).toEqual([60, 60, 60]);
    expect((await d2.settings.get("settings"))?.programConfirmed).toBe(false);

    await expect(deleteProfile(fb.id)).rejects.toThrow(); // открытый профиль удалить нельзя
    await setCurrentProfile(main.id, false);
    await initProfiles();
    await deleteProfile(fb.id);
    expect((await listProfiles()).length).toBe(1);
  });

  it("seeds the glutes 3-day plan for a new profile", async () => {
    useProfilesDbForTests("p-test-2");
    await initProfiles();
    const g = await createProfile("Она", "gl3");
    const d = new GymDB(g.dbName);
    await seed(d, g.preset);
    const ts = await d.templates.toArray();
    expect(ts.map((t) => [t.id, t.items.length])).toEqual([["A", 5], ["B", 6], ["C", 6]]);
    expect(ts[0].items[0]).toMatchObject({ exerciseId: "smith-hip-thrust", sets: 3, repMin: 6, repMax: 10, rir: "2", restSec: 120 });
    expect(await d.exercises.get("cable-kickback")).toBeTruthy();
  });

  it("every preset only references exercises that exist", () => {
    const ids = new Set(EXERCISES.map((e) => e.id));
    for (const p of Object.values(PRESETS)) for (const t of p.program) for (const i of t.items) {
      expect(ids.has(i.exerciseId), i.exerciseId).toBe(true);
      for (const a of i.alternatives) expect(ids.has(a), a).toBe(true);
    }
  });
});
