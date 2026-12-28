import { EMPTY_TOTALS, itemNutrition } from "./nutrition";
import type { Dish, Product, Totals } from "./types";

/** КБЖУ блюда-шаблона из текущих значений продуктов. */
export function dishTotals(dish: Dish, byId: Map<string, Product>): Totals {
  const t: Totals = { ...EMPTY_TOTALS };
  for (const it of dish.dish_items) {
    const p = byId.get(it.product_id);
    t.grams += it.grams;
    if (!p) {
      t.incomplete = true;
      continue;
    }
    const n = itemNutrition(p, it.grams);
    for (const k of ["kcal", "protein", "fat", "carbs"] as const) {
      const v = n[k];
      if (v == null) t.incomplete = true;
      else t[k] += v;
    }
  }
  return t;
}
