import type { InputState, MealItem, NutritionBasis, Per100, Totals } from "./types";

/** Округление до 1 знака для отображения и хранения граммов. */
export const round1 = (n: number) => Math.round(n * 10) / 10;

/** Значение на заданный вес: per100 × граммы / 100. null остаётся null — данные не выдумываем. */
export function scale(per100: number | null, grams: number): number | null {
  if (per100 == null || !Number.isFinite(grams)) return null;
  return (per100 * grams) / 100;
}

/**
 * Пересчёт введённого веса в вес, к которому относятся КБЖУ продукта.
 *
 * КБЖУ продукта хранится на 100 г в одном состоянии (например, рис — сухой).
 * Если пользователь взвесил готовый рис, делим на коэффициент привара
 * (готовый вес / сухой вес). Так КБЖУ считается ровно один раз — от сухого
 * эквивалента, и двойного учёта не бывает.
 */
export function toBasisGrams(
  gramsInput: number,
  inputState: InputState,
  basis: NutritionBasis,
  cookedYield: number | null,
): number {
  if (!(gramsInput > 0)) throw new Error("Вес должен быть больше нуля");
  if (inputState === "basis") return gramsInput;
  if (inputState === "cooked") {
    if (basis === "cooked" || basis === "as_sold") return gramsInput;
    if (!(cookedYield && cookedYield > 0)) {
      throw new Error("Для готового веса нужен коэффициент привара (сколько граммов готового получается из 1 г сухого/сырого)");
    }
    return gramsInput / cookedYield;
  }
  // 'portion' — для готовых блюд из рецептов (этап 4); для продукта это то же, что готовый вес.
  return toBasisGrams(gramsInput, "cooked", basis, cookedYield);
}

/** Коэффициент привара по фактическому взвешиванию: готовый вес / сухой (сырой) вес. */
export function yieldFromWeights(rawGrams: number, cookedGrams: number): number {
  if (!(rawGrams > 0) || !(cookedGrams > 0)) throw new Error("Оба веса должны быть больше нуля");
  return cookedGrams / rawGrams;
}

export function itemNutrition(per100: Per100, gramsBasis: number) {
  return {
    kcal: scale(per100.kcal, gramsBasis),
    protein: scale(per100.protein, gramsBasis),
    fat: scale(per100.fat, gramsBasis),
    carbs: scale(per100.carbs, gramsBasis),
  };
}

export function mealItemPer100(it: Pick<MealItem, "kcal_100" | "protein_100" | "fat_100" | "carbs_100">): Per100 {
  return { kcal: it.kcal_100, protein: it.protein_100, fat: it.fat_100, carbs: it.carbs_100 };
}

export const EMPTY_TOTALS: Totals = { kcal: 0, protein: 0, fat: 0, carbs: 0, grams: 0, incomplete: false };

/** Сумма КБЖУ по продуктам. Пропущенные значения не превращаются в ноль молча — ставится флаг incomplete. */
export function sumItems(items: Pick<MealItem, "kcal_100" | "protein_100" | "fat_100" | "carbs_100" | "grams_basis" | "grams_input">[]): Totals {
  const t: Totals = { ...EMPTY_TOTALS };
  for (const it of items) {
    const n = itemNutrition(mealItemPer100(it), Number(it.grams_basis));
    t.grams += Number(it.grams_input);
    for (const k of ["kcal", "protein", "fat", "carbs"] as const) {
      const v = n[k];
      if (v == null) t.incomplete = true;
      else t[k] += v;
    }
  }
  return t;
}

export function addTotals(a: Totals, b: Totals): Totals {
  return {
    kcal: a.kcal + b.kcal,
    protein: a.protein + b.protein,
    fat: a.fat + b.fat,
    carbs: a.carbs + b.carbs,
    grams: a.grams + b.grams,
    incomplete: a.incomplete || b.incomplete,
  };
}

/**
 * Энергия из БЖУ по правилам ЕС (Регламент 1169/2011): белки и углеводы 4, жиры 9, клетчатка 2 ккал/г —
 * для проверки введённой этикетки на опечатки.
 */
export function kcalFromMacros(p: Per100 & { fiber?: number | null }): number | null {
  if (p.protein == null || p.fat == null || p.carbs == null) return null;
  return p.protein * 4 + p.fat * 9 + p.carbs * 4 + (p.fiber ?? 0) * 2;
}

/**
 * Предупреждение, если калорийность на этикетке сильно расходится с БЖУ.
 * Расхождение до ~15% нормально (клетчатка, полиолы, алкоголь, округление).
 */
export function labelWarning(p: Per100 & { fiber?: number | null }): string | null {
  const macro = kcalFromMacros(p);
  if (macro == null || p.kcal == null) return null;
  if (p.protein! + p.fat! + p.carbs! > 100.5) return "Сумма Б+Ж+У больше 100 г на 100 г — проверьте значения";
  const diff = Math.abs(macro - p.kcal);
  if (diff > 40 && diff / Math.max(p.kcal, 1) > 0.15) {
    return `По БЖУ выходит ≈${Math.round(macro)} kcal, а указано ${p.kcal}. Проверьте этикетку`;
  }
  return null;
}

/** Процент выполнения цели, ограничен 0..999. */
export function pct(value: number, goal: number): number {
  if (!(goal > 0)) return 0;
  return Math.max(0, Math.min(999, Math.round((value / goal) * 100)));
}
