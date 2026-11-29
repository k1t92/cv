import { describe, expect, it } from "vitest";
import { buildCatalog, resolveItems, type CatalogProduct } from "./parse-meal";

const P = (id: string, name: string, basis: CatalogProduct["nutrition_basis"] = "as_sold"): CatalogProduct => ({ id, name_pl: name, brand: null, nutrition_basis: basis, cooked_yield: null });
const products = [P("rice", "Ryż biały", "dry"), P("chick", "Pierś z kurczaka", "raw"), P("ban", "Banan")];
// grams приходят из Postgres строкой — проверяем приведение
const dishes = [{ id: "d1", name: "Kurczak z ryżem", dish_items: [{ product_id: "chick", grams: "150" as unknown as number }, { product_id: "rice", grams: 80 }] }];
const cat = buildCatalog(products, dishes);
const it0 = { fragment: "x", ref: "", search_pl: "", grams: 0, grams_guessed: false, state: "basis", portions: 1 };

describe("parse-meal", () => {
  it("строит каталог с короткими ссылками", () => {
    expect(cat.text).toContain("P1 | Ryż biały | suchy");
    expect(cat.text).toContain("D1 | Kurczak z ryżem | P2 150 g, P1 80 g");
  });
  it("сопоставляет продукт, граммы и готовое состояние", () => {
    const r = resolveItems({ items: [{ ...it0, ref: "P1", grams: 200, state: "cooked" }, { ...it0, ref: "p3", grams: 120, grams_guessed: true, state: "cooked" }] }, cat);
    expect(r[0]).toMatchObject({ type: "product", product_id: "rice", grams: 200, state: "cooked", guessed: false });
    // банан продаётся как есть — «готовым» быть не может
    expect(r[1]).toMatchObject({ product_id: "ban", state: "basis", guessed: true });
  });
  it("неизвестная ссылка и нулевые граммы — «не найдено»", () => {
    const r = resolveItems({ items: [{ ...it0, ref: "P99", grams: 100, search_pl: "kasza gryczana" }, { ...it0, ref: "P1", grams: 0 }] }, cat);
    expect(r.map((x) => x.type)).toEqual(["missing", "missing"]);
    expect(r[0]).toMatchObject({ search: "kasza gryczana" });
  });
  it("раскрывает блюдо: по порциям и по общему весу", () => {
    const byPortions = resolveItems({ items: [{ ...it0, ref: "D1", portions: 2 }] }, cat);
    expect(byPortions.map((x) => x.type === "product" && x.grams)).toEqual([300, 160]);
    expect(byPortions.every((x) => x.type === "product" && x.guessed)).toBe(true);
    const byWeight = resolveItems({ items: [{ ...it0, ref: "D1", grams: 115 }] }, cat);
    expect(byWeight.map((x) => x.type === "product" && x.grams)).toEqual([75, 40]);
  });
  it("отклоняет ответ без items", () => {
    expect(() => resolveItems({}, cat)).toThrow();
  });
});
