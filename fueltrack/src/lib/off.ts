/**
 * Open Food Facts — открытая база этикеток (ODbL). Запросы идут прямо из браузера пользователя.
 * Данные вводят волонтёры с упаковок, поэтому продукт сохраняется как Manual с пометкой источника:
 * сверьте с этикеткой и при совпадении переключите на Verified.
 */
import type { Category } from "./types";

const BASE = "https://world.openfoodfacts.org";
const FIELDS = "code,product_name,product_name_pl,brands,quantity,nutriments,categories_tags,stores";

export interface OffProduct {
  code: string;
  name: string;
  brand: string | null;
  store: string | null;
  package_g: number | null;
  category: Category;
  kcal: number | null;
  protein: number | null;
  fat: number | null;
  carbs: number | null;
  sugars: number | null;
  fiber: number | null;
}

interface RawOff {
  code?: string;
  product_name?: string;
  product_name_pl?: string;
  brands?: string;
  quantity?: string;
  stores?: string;
  categories_tags?: string[];
  nutriments?: Record<string, number | string | undefined>;
}

const n = (v: unknown): number | null => {
  if (v === undefined || v === null || v === "") return null;
  const x = typeof v === "number" ? v : Number(String(v).replace(",", "."));
  return Number.isFinite(x) && x >= 0 ? Math.round(x * 10) / 10 : null;
};

/** «1 kg», «500 g», «0,5 kg», «4 x 125 g» → граммы. Литры/мл не переводим (нужна плотность). */
export function parseQuantity(q: string | undefined): number | null {
  if (!q) return null;
  const s = q.toLowerCase().replace(",", ".");
  const multi = s.match(/(\d+)\s*[x×]\s*(\d+(?:\.\d+)?)\s*(kg|g)\b/);
  if (multi) return Number(multi[1]) * Number(multi[2]) * (multi[3] === "kg" ? 1000 : 1);
  const m = s.match(/(\d+(?:\.\d+)?)\s*(kg|g)\b/);
  if (!m) return null;
  return Number(m[1]) * (m[2] === "kg" ? 1000 : 1);
}

function guessCategory(tags: string[] = []): Category {
  const t = tags.join(" ");
  if (/fishes|seafood|tuna|salmon/.test(t)) return "ryby";
  if (/meats|poultry|chicken|sausages|hams/.test(t)) return "mieso";
  if (/dairies|cheeses|yogurts|milks|eggs/.test(t)) return "nabial";
  if (/cereals|rices|pastas|breads|flours|groats/.test(t)) return "zbozowe";
  if (/fruits/.test(t)) return "owoce";
  if (/vegetables|legumes/.test(t)) return "warzywa";
  if (/fats|oils|nuts|butters/.test(t)) return "tluszcze";
  if (/snacks|sweets|chocolates|biscuits|chips/.test(t)) return "przekaski";
  return "inne";
}

export function mapOff(p: RawOff): OffProduct | null {
  const name = (p.product_name_pl || p.product_name || "").trim();
  if (!p.code || !name) return null;
  const nu = p.nutriments ?? {};
  return {
    code: p.code,
    name: name.slice(0, 120),
    brand: p.brands?.split(",")[0]?.trim().slice(0, 80) || null,
    store: p.stores?.split(",")[0]?.trim().slice(0, 60) || null,
    package_g: parseQuantity(p.quantity),
    category: guessCategory(p.categories_tags),
    kcal: n(nu["energy-kcal_100g"]),
    protein: n(nu["proteins_100g"]),
    fat: n(nu["fat_100g"]),
    carbs: n(nu["carbohydrates_100g"]),
    sugars: n(nu["sugars_100g"]),
    fiber: n(nu["fiber_100g"]),
  };
}

async function get(url: string, signal?: AbortSignal): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, { signal, headers: { Accept: "application/json" } });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new Error("Open Food Facts недоступен. Проверьте интернет или введите данные вручную.");
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Open Food Facts ответил ошибкой ${res.status}. Попробуйте позже.`);
  return res.json();
}

export const isBarcode = (q: string) => /^\d{8,14}$/.test(q.trim());

/** Поиск по названию (только продукты, продающиеся в Польше) или по штрихкоду. */
export async function searchOff(query: string, signal?: AbortSignal): Promise<OffProduct[]> {
  const q = query.trim();
  if (!q) return [];
  if (isBarcode(q)) {
    const data = (await get(`${BASE}/api/v2/product/${q}.json?fields=${FIELDS}`, signal)) as { status?: number; product?: RawOff } | null;
    const p = data?.status === 1 && data.product ? mapOff({ ...data.product, code: data.product.code ?? q }) : null;
    return p ? [p] : [];
  }
  const params = new URLSearchParams({
    search_terms: q, search_simple: "1", action: "process", json: "1", page_size: "20", fields: FIELDS,
    tagtype_0: "countries", tag_contains_0: "contains", tag_0: "poland",
  });
  const data = (await get(`${BASE}/cgi/search.pl?${params}`, signal)) as { products?: RawOff[] } | null;
  return (data?.products ?? []).map(mapOff).filter((p): p is OffProduct => p !== null);
}
