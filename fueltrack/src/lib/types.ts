export type Source = "verified" | "manual" | "estimated";
export type Category =
  | "mieso" | "ryby" | "nabial" | "zbozowe" | "owoce" | "warzywa" | "tluszcze" | "przekaski" | "inne";
export type NutritionBasis = "as_sold" | "dry" | "raw" | "cooked";
export type MealKind = "breakfast" | "lunch" | "dinner" | "snack";
export type InputState = "basis" | "cooked" | "portion";

/** Пищевые значения на 100 г. null = данных нет (это не ноль). */
export interface Per100 {
  kcal: number | null;
  protein: number | null;
  fat: number | null;
  carbs: number | null;
}

export interface Settings {
  user_id: string;
  display_name: string;
  kcal_goal: number;
  protein_goal: number;
  fat_goal: number;
  carbs_goal: number;
  partner_name: string;
  partner_ratio: number;
  stores: string[];
}

export interface Product extends Per100 {
  id: string;
  user_id: string;
  name_pl: string;
  brand: string | null;
  store: string | null;
  category: Category;
  sugars: number | null;
  fiber: number | null;
  nutrition_basis: NutritionBasis;
  cooked_yield: number | null;
  price_pln: number | null;
  package_g: number | null;
  barcode: string | null;
  photo_url: string | null;
  source: Source;
  source_note: string | null;
  favorite: boolean;
  seed_key: string | null;
  created_at: string;
  updated_at: string;
}

export interface DishItem {
  id: string;
  dish_id: string;
  product_id: string;
  grams: number;
  position: number;
}

export interface Dish {
  id: string;
  name: string;
  kind: MealKind | null;
  note: string | null;
  favorite: boolean;
  seed_key: string | null;
  created_at: string;
  dish_items: DishItem[];
}

export interface MealItem {
  id: string;
  meal_id: string;
  product_id: string | null;
  name: string;
  input_state: InputState;
  grams_input: number;
  grams_basis: number;
  kcal_100: number | null;
  protein_100: number | null;
  fat_100: number | null;
  carbs_100: number | null;
  source: Source;
  position: number;
  created_at: string;
}

export interface Meal {
  id: string;
  eaten_on: string;
  kind: MealKind;
  name: string | null;
  eaten_at: string | null;
  created_at: string;
  meal_items: MealItem[];
}

export interface Totals {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  grams: number;
  /** true, если хотя бы у одного продукта не хватает какого-то значения */
  incomplete: boolean;
}
