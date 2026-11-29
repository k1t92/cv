// Разбор свободного текста «что я съел». Модель только сопоставляет текст с продуктами/блюдами
// из базы пользователя и называет граммы. КБЖУ всегда берётся из базы, а не от модели.
// Модуль без зависимостей от браузера и сервера, чтобы его можно было тестировать.

import type { NutritionBasis } from "./types";

export interface CatalogProduct {
  id: string;
  name_pl: string;
  brand: string | null;
  nutrition_basis: NutritionBasis;
  cooked_yield: number | null;
}
export interface CatalogDish {
  id: string;
  name: string;
  dish_items: { product_id: string; grams: number }[];
}

/** Короткие ссылки P1, D1 вместо UUID: дешевле по токенам и модель не может «придумать» id. */
export function buildCatalog(products: CatalogProduct[], dishes: CatalogDish[]) {
  const pRef = new Map<string, CatalogProduct>();
  const dRef = new Map<string, CatalogDish>();
  const refById = new Map<string, string>();
  const lines: string[] = ["PRODUKTY (wartości na 100 g w podanym stanie):"];
  products.forEach((p, i) => {
    const ref = `P${i + 1}`;
    pRef.set(ref, p);
    refById.set(p.id, ref);
    const state = { as_sold: "jak sprzedawany", dry: "suchy", raw: "surowy", cooked: "gotowany" }[p.nutrition_basis];
    lines.push(`${ref} | ${p.name_pl}${p.brand ? ` (${p.brand})` : ""} | ${state}`);
  });
  // numeric из Postgres приходит строкой — приводим к числу
  dishes = dishes.map((d) => ({ ...d, dish_items: (d.dish_items ?? []).map((it) => ({ product_id: it.product_id, grams: Number(it.grams) })) }));
  const usable = dishes.filter((d) => d.dish_items.length && d.dish_items.every((it) => refById.has(it.product_id) && it.grams > 0));
  if (usable.length) lines.push("", "DANIA (gotowe zestawy, gramatura domyślna jednej porcji):");
  usable.forEach((d, i) => {
    const ref = `D${i + 1}`;
    dRef.set(ref, d);
    lines.push(`${ref} | ${d.name} | ${d.dish_items.map((it) => `${refById.get(it.product_id)} ${it.grams} g`).join(", ")}`);
  });
  return { text: lines.join("\n"), pRef, dRef };
}

export const SYSTEM_PROMPT = `Jesteś parserem dziennika żywieniowego. Użytkownik pisze po rosyjsku, polsku lub mieszanie, co zjadł. Twoje jedyne zadanie: rozbić tekst na pozycje i każdą dopasować do katalogu użytkownika, podając gramaturę. Nie liczysz kalorii.

Zasady:
- Każdy osobny produkt lub danie z tekstu to jedna pozycja. "fragment" to dokładny kawałek tekstu użytkownika, którego dotyczy pozycja.
- "ref": identyfikator z katalogu (P… albo D…). Wybierz danie D…, gdy tekst opisuje cały zestaw (np. "курица с рисом"), a produkt P…, gdy wymieniony jest pojedynczy składnik. Jeśli w katalogu nie ma nic, co rzeczywiście odpowiada temu jedzeniu, zwróć pusty string "" — nie wybieraj czegoś tylko podobnego (np. nie zamieniaj kaszy gryczanej na ryż).
- "search_pl": krótka polska nazwa produktu do wyszukania (np. "kasza gryczana"), także gdy ref jest pusty.
- "grams": ile gramów zjedzono, w stanie opisanym przez "state". Jeśli użytkownik podał wagę, przepisz ją dokładnie i ustaw "grams_guessed": false. Jeśli wagi nie ma ("тарелка", "2 яйца", "банан"), oszacuj typową porcję lub wagę sztuk (np. jajko ~55 g bez skorupki, banan ~120 g bez skórki) i ustaw "grams_guessed": true.
- Dla dania D…: jeśli podano łączną wagę, wpisz ją w "grams" i "portions": 1; jeśli nie, "grams": 0 i "portions" = liczba porcji (zwykle 1), "grams_guessed": true.
- Gdy waga dotyczy jedzenia ugotowanego/upieczonego (np. "200 г варёного риса") i w katalogu jest wersja "gotowany" tego produktu, wybierz ją ze "state": "basis".
- "state": "cooked" tylko wtedy, gdy waga dotyczy produktu ugotowanego, a w katalogu jest wyłącznie wersja sucha lub surowa. W każdym innym przypadku "basis".
- Ignoruj tekst, który nie jest jedzeniem. Napoje bez kalorii (woda, czarna kawa, herbata bez cukru) pomiń.`;

export const OUTPUT_SCHEMA = {
  type: "object",
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          fragment: { type: "string" },
          ref: { type: "string" },
          search_pl: { type: "string" },
          grams: { type: "number" },
          grams_guessed: { type: "boolean" },
          state: { type: "string", enum: ["basis", "cooked"] },
          portions: { type: "number" },
        },
        required: ["fragment", "ref", "search_pl", "grams", "grams_guessed", "state", "portions"],
        additionalProperties: false,
      },
    },
  },
  required: ["items"],
  additionalProperties: false,
} as const;

export interface ModelItem {
  fragment: string;
  ref: string;
  search_pl: string;
  grams: number;
  grams_guessed: boolean;
  state: "basis" | "cooked";
  portions: number;
}

export type ParsedItem =
  | { type: "product"; fragment: string; product_id: string; grams: number; state: "basis" | "cooked"; guessed: boolean; dish?: string }
  | { type: "missing"; fragment: string; search: string };

const clampGrams = (g: number) => Math.min(5000, Math.max(1, Math.round(g * 10) / 10));

/** Превратить ответ модели в строки для экрана подтверждения. Всё, что не прошло проверку, становится «не найдено». */
export function resolveItems(raw: unknown, catalog: ReturnType<typeof buildCatalog>): ParsedItem[] {
  const items = (raw as { items?: unknown })?.items;
  if (!Array.isArray(items)) throw new Error("Модель вернула ответ в неожиданном формате");
  const out: ParsedItem[] = [];
  for (const m of items.slice(0, 40) as ModelItem[]) {
    const fragment = String(m?.fragment ?? "").slice(0, 200);
    const search = String(m?.search_pl ?? "").slice(0, 80) || fragment.slice(0, 80);
    const ref = String(m?.ref ?? "").trim().toUpperCase();
    const grams = Number(m?.grams);
    const state = m?.state === "cooked" ? "cooked" : "basis";
    const p = catalog.pRef.get(ref);
    if (p) {
      if (!(grams > 0)) {
        out.push({ type: "missing", fragment, search });
        continue;
      }
      const cookable = p.nutrition_basis === "dry" || p.nutrition_basis === "raw";
      out.push({ type: "product", fragment, product_id: p.id, grams: clampGrams(grams), state: cookable ? state : "basis", guessed: Boolean(m.grams_guessed) });
      continue;
    }
    const d = catalog.dRef.get(ref);
    if (d) {
      const def = d.dish_items.reduce((s, it) => s + it.grams, 0);
      const portions = Number(m.portions) > 0 ? Math.min(Number(m.portions), 10) : 1;
      const factor = grams > 0 && def > 0 ? grams / def : portions;
      for (const it of d.dish_items) {
        out.push({ type: "product", fragment, product_id: it.product_id, grams: clampGrams(it.grams * factor), state: "basis", guessed: Boolean(m.grams_guessed) || !(grams > 0), dish: d.name });
      }
      continue;
    }
    out.push({ type: "missing", fragment, search });
  }
  return out;
}
