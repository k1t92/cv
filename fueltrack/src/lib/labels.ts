import type { Category, MealKind, NutritionBasis, Source } from "./types";

export const CATEGORIES: Record<Category, string> = {
  mieso: "Mięso",
  ryby: "Ryby",
  nabial: "Nabiał",
  zbozowe: "Produkty zbożowe",
  owoce: "Owoce",
  warzywa: "Warzywa",
  tluszcze: "Tłuszcze",
  przekaski: "Przekąski",
  inne: "Inne",
};

export const MEAL_KINDS: Record<MealKind, string> = {
  breakfast: "Завтрак",
  lunch: "Обед",
  dinner: "Ужин",
  snack: "Перекус",
};
export const MEAL_ORDER: MealKind[] = ["breakfast", "lunch", "dinner", "snack"];

export const SOURCES: Record<Source, { label: string; hint: string }> = {
  verified: { label: "Verified", hint: "Данные с реальной этикетки" },
  manual: { label: "Manual", hint: "Введено вручную, не сверено с этикеткой" },
  estimated: { label: "Estimated", hint: "Приблизительные значения" },
};

export const BASIS: Record<NutritionBasis, string> = {
  as_sold: "как продаётся",
  dry: "сухой вес",
  raw: "сырой вес",
  cooked: "готовый вес",
};
