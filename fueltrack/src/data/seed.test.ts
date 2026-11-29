import { describe, expect, it } from "vitest";
import seed from "./usda-seed.json";
import { SEED_DISHES } from "./seed-dishes";
import { labelWarning } from "@/lib/nutrition";

describe("справочник USDA", () => {
  it("у каждого продукта есть источник и все КБЖУ", () => {
    for (const p of seed) {
      expect(p.source_note).toMatch(/^USDA SR28 #\d{5}/);
      for (const k of ["kcal", "protein", "fat", "carbs"] as const) expect(p[k], `${p.name_pl}.${k}`).not.toBeNull();
    }
  });
  it("ключи уникальны", () => {
    expect(new Set(seed.map((p) => p.seed_key)).size).toBe(seed.length);
  });
  it("значения правдоподобны (kcal сходится с БЖУ)", () => {
    const bad = seed.filter((p) => labelWarning(p)).map((p) => p.name_pl);
    expect(bad).toEqual([]);
  });
});

describe("блюда-шаблоны", () => {
  const keys = new Set(seed.map((p) => p.seed_key));
  it("ссылаются только на продукты справочника", () => {
    for (const d of SEED_DISHES) for (const [ndb] of d.items) expect(keys.has(`usda-sr28:${ndb}`), `${d.name}: ${ndb}`).toBe(true);
  });
  it("ключи блюд уникальны", () => {
    expect(new Set(SEED_DISHES.map((d) => d.key)).size).toBe(SEED_DISHES.length);
  });
});
