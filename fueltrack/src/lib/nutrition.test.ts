import { describe, expect, it } from "vitest";
import { labelWarning, pct, scale, sumItems, toBasisGrams, yieldFromWeights } from "./nutrition";

describe("scale", () => {
  it("считает от 100 г", () => {
    expect(scale(350, 100)).toBe(350);
    expect(scale(350, 150)).toBe(525);
    expect(scale(23.6, 200)).toBeCloseTo(47.2);
  });
  it("не выдумывает пропущенные данные", () => {
    expect(scale(null, 100)).toBeNull();
  });
});

describe("toBasisGrams — без двойного учёта", () => {
  it("сухой вес идёт как есть", () => {
    expect(toBasisGrams(80, "basis", "dry", 3)).toBe(80);
  });
  it("готовый вес делится на коэффициент привара", () => {
    // 80 г сухого риса дали 240 г готового → коэффициент 3; 240 г готового = 80 г сухого
    const y = yieldFromWeights(80, 240);
    expect(y).toBe(3);
    expect(toBasisGrams(240, "cooked", "dry", y)).toBe(80);
  });
  it("без коэффициента готовый вес для сухого продукта — ошибка, а не догадка", () => {
    expect(() => toBasisGrams(200, "cooked", "dry", null)).toThrow();
  });
  it("если КБЖУ уже на готовый вес — не пересчитываем", () => {
    expect(toBasisGrams(200, "cooked", "cooked", null)).toBe(200);
  });
  it("отрицательный и нулевой вес отклоняются", () => {
    expect(() => toBasisGrams(0, "basis", "dry", null)).toThrow();
  });
});

describe("sumItems", () => {
  const rice = { kcal_100: 350, protein_100: 7, fat_100: 1, carbs_100: 78, grams_basis: 100, grams_input: 300 };
  const chicken = { kcal_100: 113, protein_100: 23.6, fat_100: 1.9, carbs_100: 0.4, grams_basis: 150, grams_input: 150 };
  it("суммирует все продукты", () => {
    const t = sumItems([rice, chicken]);
    expect(t.kcal).toBeCloseTo(350 + 169.5);
    expect(t.protein).toBeCloseTo(7 + 35.4);
    expect(t.grams).toBe(450);
    expect(t.incomplete).toBe(false);
  });
  it("помечает неполные данные", () => {
    const t = sumItems([rice, { ...chicken, fat_100: null }]);
    expect(t.incomplete).toBe(true);
    expect(t.fat).toBe(1);
  });
  it("приводит строки numeric из Postgres к числам", () => {
    const t = sumItems([{ ...rice, grams_basis: "100" as unknown as number, grams_input: "300" as unknown as number }]);
    expect(t.grams).toBe(300);
    expect(t.kcal).toBe(350);
  });
});

describe("labelWarning", () => {
  it("молчит на правдоподобной этикетке", () => {
    expect(labelWarning({ kcal: 350, protein: 7, fat: 1, carbs: 78 })).toBeNull();
  });
  it("ловит опечатку", () => {
    expect(labelWarning({ kcal: 35, protein: 7, fat: 1, carbs: 78 })).not.toBeNull();
  });
});

describe("pct", () => {
  it("считает процент цели", () => {
    expect(pct(1450, 2900)).toBe(50);
    expect(pct(10, 0)).toBe(0);
  });
});
