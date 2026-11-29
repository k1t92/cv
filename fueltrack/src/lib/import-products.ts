// Импорт продуктов из файла: CSV (из Excel / Numbers / Google Sheets) или JSON.
// Каждая строка проходит ту же проверку, что и форма продукта. Цифры не придумываются:
// пустая ячейка = нет данных.

import type { ProductInput } from "./db";
import { parseProductForm, type ProductForm } from "./product-schema";
import type { Product } from "./types";

/** Разбор CSV с кавычками; разделитель определяется автоматически (; , или табуляция). */
export function parseCsv(text: string): string[][] {
  text = text.replace(/^\uFEFF/, "");
  const first = text.split(/\r?\n/, 1)[0] ?? "";
  const count = (ch: string) => first.split(ch).length - 1;
  const delim = [";", "\t", ","].sort((a, b) => count(b) - count(a))[0];
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"' && cell === "") q = true;
    else if (c === delim) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l").replace(/[^a-zа-яё0-9]/g, "");

/** Названия колонок на польском, русском и английском → поле продукта. */
const ALIASES: Record<keyof ProductForm | "ignore", string[]> = {
  name_pl: ["name_pl", "name", "nazwa", "nazwaproduktu", "produkt", "product", "название", "продукт", "наименование"],
  brand: ["brand", "marka", "producent", "бренд", "марка", "производитель"],
  store: ["store", "sklep", "shop", "магазин"],
  category: ["category", "kategoria", "категория"],
  kcal: ["kcal", "kalorie", "energia", "wartoscenergetyczna", "calories", "energy", "ккал", "калории", "энергия"],
  protein: ["protein", "bialko", "proteins", "белки", "белок", "б"],
  fat: ["fat", "tluszcz", "tluszcze", "fats", "жиры", "жир", "ж"],
  carbs: ["carbs", "carbohydrates", "weglowodany", "углеводы", "у"],
  sugars: ["sugars", "sugar", "cukry", "wtymcukry", "сахар", "сахара"],
  fiber: ["fiber", "fibre", "blonnik", "клетчатка"],
  nutrition_basis: ["nutrition_basis", "basis", "stan", "состояние"],
  cooked_yield: ["cooked_yield", "yield", "привар"],
  price_pln: ["price_pln", "price", "cena", "цена"],
  package_g: ["package_g", "package", "waga", "wagaopakowania", "opakowanie", "вес", "весупаковки", "упаковка"],
  barcode: ["barcode", "ean", "kodkreskowy", "kod", "штрихкод"],
  source: ["source", "zrodlo", "источник"],
  source_note: ["source_note", "note", "uwagi", "комментарий", "заметка"],
  favorite: ["favorite", "ulubiony", "избранное"],
  ignore: [],
};
const HEADER: Record<string, keyof ProductForm> = {};
for (const [k, list] of Object.entries(ALIASES)) for (const a of list) HEADER[norm(a)] = k as keyof ProductForm;

/** Колонка по заголовку: точное совпадение или заголовок вида «Białko (g)», «kcal/100g». */
function columnFor(h: string): keyof ProductForm | null {
  const n = norm(h.replace(/\(.*?\)|\/?\s*100\s*g|,?\s*g$|w100g/gi, ""));
  return HEADER[n] ?? null;
}

const CATEGORY_RU: Record<string, ProductForm["category"]> = {
  мясо: "mieso", рыба: "ryby", молочное: "nabial", крупы: "zbozowe", фрукты: "owoce", овощи: "warzywa", жиры: "tluszcze", снеки: "przekaski", другое: "inne",
};
const BASIS_ALIASES: Record<string, ProductForm["nutrition_basis"]> = {
  as_sold: "as_sold", jaksprzedawany: "as_sold", какпродаётся: "as_sold", какпродается: "as_sold",
  dry: "dry", suchy: "dry", сухой: "dry", raw: "raw", surowy: "raw", сырой: "raw", cooked: "cooked", gotowany: "cooked", готовый: "cooked", варёный: "cooked", вареный: "cooked",
};

export interface ImportRow {
  line: number;
  data: Omit<ProductInput, "photo_url"> | null;
  errors: string[];
  duplicate: boolean;
  raw: Record<string, string>;
}

function toForm(rec: Record<string, string>, fileName: string): ProductForm {
  const g = (k: keyof ProductForm) => (rec[k] ?? "").trim();
  const cat = g("category").toLowerCase();
  const categories = ["mieso", "ryby", "nabial", "zbozowe", "owoce", "warzywa", "tluszcze", "przekaski", "inne"];
  const basis = BASIS_ALIASES[norm(g("nutrition_basis"))] ?? "as_sold";
  const src = g("source").toLowerCase();
  return {
    name_pl: g("name_pl"),
    brand: g("brand"),
    store: g("store"),
    category: (categories.includes(cat) ? cat : CATEGORY_RU[cat] ?? "inne") as ProductForm["category"],
    kcal: g("kcal"), protein: g("protein"), fat: g("fat"), carbs: g("carbs"), sugars: g("sugars"), fiber: g("fiber"),
    nutrition_basis: basis,
    cooked_yield: basis === "dry" || basis === "raw" ? g("cooked_yield") : "",
    price_pln: g("price_pln").replace(/\s*(zł|zl|pln)$/i, ""),
    package_g: g("package_g").replace(/\s*g$/i, ""),
    barcode: g("barcode").replace(/\s/g, ""),
    // «Verified» ставит только сам пользователь в файле; иначе — Manual
    source: src === "verified" || src === "estimated" ? src : "manual",
    source_note: g("source_note") || `Импорт из файла ${fileName}`.slice(0, 200),
    favorite: /^(1|true|tak|да|yes|\+)$/i.test(g("favorite")),
  };
}

/** Прочитать файл в записи «поле → значение». */
export function readRecords(text: string): { records: Record<string, string>[]; unknownColumns: string[] } {
  const t = text.trim();
  if (t.startsWith("{") || t.startsWith("[")) {
    const j = JSON.parse(t);
    const arr: unknown[] = Array.isArray(j) ? j : Array.isArray(j?.products) ? j.products : [];
    const unknown = new Set<string>();
    const records = arr.map((o) => {
      const rec: Record<string, string> = {};
      for (const [k, v] of Object.entries((o ?? {}) as Record<string, unknown>)) {
        const col = columnFor(k);
        if (col) rec[col] = v == null ? "" : String(v);
        else if (!["id", "user_id", "created_at", "updated_at", "photo_url", "seed_key"].includes(k)) unknown.add(k);
      }
      return rec;
    });
    return { records, unknownColumns: [...unknown] };
  }
  const rows = parseCsv(text);
  if (rows.length < 2) return { records: [], unknownColumns: [] };
  const cols = rows[0].map(columnFor);
  const unknownColumns = rows[0].filter((h, i) => !cols[i] && h.trim());
  const records = rows.slice(1).map((r) => {
    const rec: Record<string, string> = {};
    cols.forEach((c, i) => { if (c && !rec[c]) rec[c] = r[i] ?? ""; });
    return rec;
  });
  return { records, unknownColumns };
}

const key = (name: string, brand: string | null) => `${name.trim().toLowerCase()}|${(brand ?? "").trim().toLowerCase()}`;

/** Разобрать файл и проверить каждую строку. Дубли (тот же штрихкод или название+бренд) помечаются и не импортируются. */
export function prepareImport(text: string, fileName: string, existing: Pick<Product, "name_pl" | "brand" | "barcode">[]) {
  const { records, unknownColumns } = readRecords(text);
  const seenKeys = new Set(existing.map((p) => key(p.name_pl, p.brand)));
  const seenCodes = new Set(existing.map((p) => p.barcode).filter(Boolean) as string[]);
  const rows: ImportRow[] = records.slice(0, 2000).map((rec, i) => {
    const r = parseProductForm(toForm(rec, fileName));
    if (!r.ok) return { line: i + 2, data: null, errors: Object.values(r.errors), duplicate: false, raw: rec };
    const k = key(r.data.name_pl, r.data.brand);
    const duplicate = seenKeys.has(k) || (!!r.data.barcode && seenCodes.has(r.data.barcode));
    seenKeys.add(k);
    if (r.data.barcode) seenCodes.add(r.data.barcode);
    return { line: i + 2, data: r.data, errors: [], duplicate, raw: rec };
  });
  return { rows, unknownColumns, tooMany: records.length > 2000 };
}

// Только заголовки: примеры с цифрами могли бы попасть в базу как настоящие данные.
export const TEMPLATE_CSV = "\uFEFFnazwa;marka;sklep;kategoria;kcal;białko;tłuszcz;węglowodany;cukry;błonnik;stan;cena;waga opakowania;EAN\n";
