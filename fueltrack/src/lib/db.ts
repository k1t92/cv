"use client";

import { supabase } from "./supabase";
import type { Dish, DishItem, Meal, MealItem, MealKind, Product, Settings } from "./types";

/** Ошибка, понятная пользователю. */
export class DbError extends Error {}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function check<T = any>(res: { data: unknown; error: { message: string; code?: string } | null }): T {
  if (res.error) {
    const m = res.error.message;
    if (/JWT|not authenticated|permission denied/i.test(m)) throw new DbError("Сессия истекла. Войдите заново.");
    if (/relation .* does not exist|Could not find the table/i.test(m)) {
      throw new DbError("Таблицы в Supabase не созданы. Выполните supabase/schema.sql в SQL Editor.");
    }
    if (/Failed to fetch|NetworkError/i.test(m)) throw new DbError("Нет связи с сервером. Изменение не сохранено.");
    throw new DbError(m);
  }
  return res.data as T;
}

const num = (v: unknown) => (v == null || v === "" ? null : Number(v));

function normProduct(p: Product): Product {
  return {
    ...p,
    kcal: num(p.kcal), protein: num(p.protein), fat: num(p.fat), carbs: num(p.carbs),
    sugars: num(p.sugars), fiber: num(p.fiber), cooked_yield: num(p.cooked_yield),
    price_pln: num(p.price_pln), package_g: num(p.package_g),
  };
}
function normItem(i: MealItem): MealItem {
  return {
    ...i,
    grams_input: Number(i.grams_input), grams_basis: Number(i.grams_basis),
    kcal_100: num(i.kcal_100), protein_100: num(i.protein_100), fat_100: num(i.fat_100), carbs_100: num(i.carbs_100),
  };
}
function normMeal(m: Meal): Meal {
  return { ...m, meal_items: (m.meal_items ?? []).map(normItem).sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at)) };
}

// ───────────── settings
export async function loadSettings(): Promise<Settings> {
  const db = supabase();
  const got = check(await db.from("settings").select("*").maybeSingle());
  if (got) return { ...got, partner_ratio: Number(got.partner_ratio) } as Settings;
  // первый вход: создаём строку настроек со значениями по умолчанию из схемы
  const created = check(await db.from("settings").insert({}).select("*").single());
  return { ...created, partner_ratio: Number(created.partner_ratio) } as Settings;
}

export async function saveSettings(patch: Partial<Omit<Settings, "user_id">>): Promise<Settings> {
  const db = supabase();
  const { data: u } = await db.auth.getUser();
  if (!u.user) throw new DbError("Сессия истекла. Войдите заново.");
  const row = check(await db.from("settings").update(patch).eq("user_id", u.user.id).select("*").single());
  return { ...row, partner_ratio: Number(row.partner_ratio) } as Settings;
}

// ───────────── products
export type ProductInput = Omit<Product, "id" | "user_id" | "created_at" | "updated_at" | "seed_key"> & { seed_key?: string | null };

export async function listProducts(): Promise<Product[]> {
  const rows = check(await supabase().from("products").select("*").order("name_pl"));
  return (rows as Product[]).map(normProduct);
}

export async function createProduct(p: ProductInput): Promise<Product> {
  return normProduct(check(await supabase().from("products").insert(p).select("*").single()));
}

export async function updateProduct(id: string, p: Partial<ProductInput>): Promise<Product> {
  return normProduct(check(await supabase().from("products").update(p).eq("id", id).select("*").single()));
}

export async function deleteProduct(id: string): Promise<void> {
  check(await supabase().from("products").delete().eq("id", id));
}

// ───────────── diary
const MEAL_SELECT = "*, meal_items(*)";

export async function listMeals(from: string, to = from): Promise<Meal[]> {
  const rows = check(
    await supabase().from("meals").select(MEAL_SELECT).gte("eaten_on", from).lte("eaten_on", to).order("eaten_on").order("created_at"),
  );
  return (rows as Meal[]).map(normMeal);
}

export async function createMeal(m: { eaten_on: string; kind: MealKind; name?: string | null; eaten_at?: string | null }): Promise<Meal> {
  const row = check(await supabase().from("meals").insert(m).select(MEAL_SELECT).single());
  return normMeal(row as Meal);
}

export async function updateMeal(id: string, patch: { kind?: MealKind; name?: string | null; eaten_at?: string | null; eaten_on?: string }) {
  check(await supabase().from("meals").update(patch).eq("id", id));
}

export async function deleteMeal(id: string): Promise<void> {
  check(await supabase().from("meals").delete().eq("id", id));
}

export type ItemInput = Omit<MealItem, "id" | "created_at">;

export async function addItems(items: ItemInput[]): Promise<void> {
  if (items.length) check(await supabase().from("meal_items").insert(items));
}

export async function updateItem(id: string, patch: Partial<ItemInput>): Promise<void> {
  check(await supabase().from("meal_items").update(patch).eq("id", id));
}

export async function deleteItem(id: string): Promise<void> {
  check(await supabase().from("meal_items").delete().eq("id", id));
}

/** Найти приём пищи нужного типа за день или создать его. */
export async function ensureMeal(date: string, kind: MealKind): Promise<Meal> {
  const existing = check(
    await supabase().from("meals").select(MEAL_SELECT).eq("eaten_on", date).eq("kind", kind).order("created_at").limit(1),
  ) as Meal[];
  if (existing.length) return normMeal(existing[0]);
  return createMeal({ eaten_on: date, kind });
}

/** Скопировать все приёмы пищи одного дня в другой день (продукты добавляются, ничего не удаляется). */
export async function copyDay(from: string, to: string): Promise<number> {
  const src = await listMeals(from);
  let count = 0;
  for (const m of src) {
    if (!m.meal_items.length) continue;
    const created = await createMeal({ eaten_on: to, kind: m.kind, name: m.name, eaten_at: m.eaten_at });
    await addItems(
      m.meal_items.map((i) => ({
        meal_id: created.id, product_id: i.product_id, name: i.name, input_state: i.input_state,
        grams_input: i.grams_input, grams_basis: i.grams_basis, kcal_100: i.kcal_100, protein_100: i.protein_100,
        fat_100: i.fat_100, carbs_100: i.carbs_100, source: i.source, position: i.position,
      })),
    );
    count += m.meal_items.length;
  }
  return count;
}

/** Последние уникальные продукты из дневника — для быстрого добавления. */
export async function recentProductIds(limit = 8): Promise<string[]> {
  const rows = check(
    await supabase().from("meal_items").select("product_id, created_at").not("product_id", "is", null).order("created_at", { ascending: false }).limit(60),
  ) as { product_id: string }[];
  return [...new Set(rows.map((r) => r.product_id))].slice(0, limit);
}

// ───────────── dishes (шаблоны блюд)
function normDish(d: Dish): Dish {
  return {
    ...d,
    dish_items: (d.dish_items ?? []).map((i) => ({ ...i, grams: Number(i.grams) })).sort((a, b) => a.position - b.position),
  };
}

export async function listDishes(): Promise<Dish[]> {
  const rows = check(await supabase().from("dishes").select("*, dish_items(*)").order("name"));
  return (rows as Dish[]).map(normDish);
}

export interface DishInput {
  name: string;
  kind: MealKind | null;
  note?: string | null;
  favorite?: boolean;
  items: { product_id: string; grams: number }[];
}

async function writeDishItems(dishId: string, items: DishInput["items"]) {
  await addDishItems(items.map((it, i) => ({ dish_id: dishId, product_id: it.product_id, grams: it.grams, position: i })));
}
async function addDishItems(rows: Omit<DishItem, "id">[]) {
  if (rows.length) check(await supabase().from("dish_items").insert(rows));
}

export async function createDish(d: DishInput): Promise<void> {
  const row = check(await supabase().from("dishes").insert({ name: d.name, kind: d.kind, note: d.note ?? null, favorite: d.favorite ?? false }).select("id").single());
  await writeDishItems(row.id, d.items);
}

/** Сохранить блюдо: шапка обновляется, состав заменяется целиком. */
export async function updateDish(id: string, d: DishInput): Promise<void> {
  const db = supabase();
  check(await db.from("dishes").update({ name: d.name, kind: d.kind, note: d.note ?? null, favorite: d.favorite ?? false }).eq("id", id));
  check(await db.from("dish_items").delete().eq("dish_id", id));
  await writeDishItems(id, d.items);
}

export async function setDishFavorite(id: string, favorite: boolean): Promise<void> {
  check(await supabase().from("dishes").update({ favorite }).eq("id", id));
}

export async function deleteDish(id: string): Promise<void> {
  check(await supabase().from("dishes").delete().eq("id", id));
}

// ───────────── справочник (USDA + блюда-шаблоны)
export interface SeedProduct {
  seed_key: string;
  name_pl: string;
  category: Product["category"];
  nutrition_basis: Product["nutrition_basis"];
  kcal: number | null; protein: number | null; fat: number | null; carbs: number | null;
  sugars: number | null; fiber: number | null;
  source_note: string;
}
export interface SeedDishDef { key: string; name: string; kind: MealKind; items: [string, number][] }

/**
 * Загружает справочник в аккаунт. Повторный запуск ничего не дублирует (уникальный seed_key)
 * и не трогает уже отредактированные продукты.
 */
export async function loadLibrary(products: SeedProduct[], dishes: SeedDishDef[]): Promise<{ products: number; dishes: number }> {
  const db = supabase();
  const before = check(await db.from("products").select("seed_key").not("seed_key", "is", null)) as { seed_key: string }[];
  const have = new Set(before.map((r) => r.seed_key));
  const newProducts = products.filter((p) => !have.has(p.seed_key)).map((p) => ({ ...p, source: "estimated" as const }));
  if (newProducts.length) check(await db.from("products").upsert(newProducts, { onConflict: "user_id,seed_key", ignoreDuplicates: true }));

  const all = check(await db.from("products").select("id, seed_key").not("seed_key", "is", null)) as { id: string; seed_key: string }[];
  const idByKey = new Map(all.map((r) => [r.seed_key, r.id]));
  const existingDishes = check(await db.from("dishes").select("seed_key").not("seed_key", "is", null)) as { seed_key: string }[];
  const haveDish = new Set(existingDishes.map((r) => r.seed_key));
  let dishCount = 0;
  for (const d of dishes) {
    const seed_key = `fueltrack:${d.key}`;
    if (haveDish.has(seed_key)) continue;
    const items = d.items.map(([ndb, grams]) => ({ product_id: idByKey.get(`usda-sr28:${ndb}`), grams }));
    if (items.some((i) => !i.product_id)) continue; // продукт из справочника удалён пользователем — блюдо пропускаем
    const row = check(await db.from("dishes").insert({ name: d.name, kind: d.kind, seed_key }).select("id").single());
    await writeDishItems(row.id, items as DishInput["items"]);
    dishCount++;
  }
  return { products: newProducts.length, dishes: dishCount };
}

/** Удалить все продукты справочника USDA (и блюда, где они используются). Записи в дневнике остаются. */
export async function removeLibrary(): Promise<void> {
  const db = supabase();
  check(await db.from("dishes").delete().like("seed_key", "fueltrack:%"));
  check(await db.from("products").delete().like("seed_key", "usda-sr28:%"));
}

// ───────────── export / import
export interface Backup {
  app: "FuelTrack";
  version: 1;
  exported_at: string;
  settings: Settings | null;
  products: Product[];
  meals: Omit<Meal, "meal_items">[];
  meal_items: MealItem[];
  dishes?: Omit<Dish, "dish_items">[];
  dish_items?: DishItem[];
}

export async function exportAll(): Promise<Backup> {
  const db = supabase();
  const [settings, products, meals, items, dishes, dishItems] = await Promise.all([
    db.from("settings").select("*").maybeSingle(),
    db.from("products").select("*").order("created_at"),
    db.from("meals").select("*").order("eaten_on"),
    db.from("meal_items").select("*").order("created_at"),
    db.from("dishes").select("*").order("created_at"),
    db.from("dish_items").select("*").order("created_at"),
  ]);
  return {
    app: "FuelTrack", version: 1, exported_at: new Date().toISOString(),
    settings: check(settings) as Settings | null,
    products: check(products) as Product[],
    meals: check(meals) as Meal[],
    meal_items: check(items) as MealItem[],
    dishes: check(dishes) as Dish[],
    dish_items: check(dishItems) as DishItem[],
  };
}

/**
 * Восстановление из резервной копии: записи с тем же id перезаписываются, остальные добавляются.
 * Ничего не удаляет. user_id из файла игнорируется — всё пишется в текущий аккаунт.
 */
export async function importAll(b: Backup): Promise<{ products: number; meals: number; items: number }> {
  if (b?.app !== "FuelTrack" || b.version !== 1) throw new DbError("Это не файл резервной копии FuelTrack");
  const db = supabase();
  const strip = <T extends object>(rows: T[]) => rows.map((r) => {
    const { user_id: _u, ...rest } = r as T & { user_id?: string };
    void _u;
    return rest;
  });
  if (b.settings) {
    const { user_id: _u, created_at: _c, ...s } = b.settings as Settings & { created_at?: string };
    void _u; void _c;
    await saveSettings(s);
  }
  if (b.products.length) check(await db.from("products").upsert(strip(b.products)));
  if (b.meals.length) check(await db.from("meals").upsert(strip(b.meals)));
  if (b.meal_items.length) check(await db.from("meal_items").upsert(strip(b.meal_items)));
  if (b.dishes?.length) check(await db.from("dishes").upsert(strip(b.dishes)));
  if (b.dish_items?.length) check(await db.from("dish_items").upsert(strip(b.dish_items)));
  return { products: b.products.length, meals: b.meals.length, items: b.meal_items.length };
}

// ───────────── ввод текстом
export type { ParsedItem } from "./parse-meal";

/** Отправить текст на серверный разбор. Токен сессии подтверждает, что это вы. */
export async function parseMealText(text: string, signal?: AbortSignal): Promise<import("./parse-meal").ParsedItem[]> {
  const { data } = await supabase().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new DbError("Сессия истекла. Войдите заново.");
  let res: Response;
  try {
    res = await fetch("/api/parse-meal", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ text }),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new DbError("Нет связи с сервером.");
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new DbError(body?.error ?? `Ошибка сервера (${res.status})`);
  return body.items;
}

/** Массовое добавление продуктов (импорт из файла), пачками по 200. */
export async function createProducts(list: ProductInput[]): Promise<number> {
  let n = 0;
  for (let i = 0; i < list.length; i += 200) {
    const chunk = list.slice(i, i + 200);
    check(await supabase().from("products").insert(chunk));
    n += chunk.length;
  }
  return n;
}
