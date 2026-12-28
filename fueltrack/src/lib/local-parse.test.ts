import { describe, expect, it } from "vitest";
import seed from "@/data/usda-seed.json";
import { SEED_DISHES } from "@/data/seed-dishes";
import { extractQty, parseLocal, splitText, type LPDish, type LPProduct } from "./local-parse";

const products: LPProduct[] = (seed as { seed_key: string; name_pl: string; category: LPProduct["category"]; nutrition_basis: LPProduct["nutrition_basis"] }[]).map((p) => ({
  id: p.seed_key.split(":")[1], name_pl: p.name_pl, brand: null, category: p.category, nutrition_basis: p.nutrition_basis,
}));
const dishes: LPDish[] = SEED_DISHES.map((d) => ({ id: d.key, name: d.name, dish_items: d.items.map(([ndb, g]) => ({ product_id: ndb, grams: g })) }));
const name = (id: string) => products.find((p) => p.id === id)!.name_pl;
const run = (t: string) => parseLocal(t, products, dishes).map((i) => (i.type === "product" ? `${name(i.product_id)} ${i.grams}${i.state === "cooked" ? " cooked" : ""}${i.guessed ? " ?" : ""}` : `MISSING ${i.fragment}`));

describe("local-parse", () => {
  it("делит текст", () => {
    expect(splitText("200 г риса, 2 яйца\nбанан и яблоко")).toEqual(["200 г риса", "2 яйца", "банан и яблоко"]);
    expect(run("банан и яблоко")).toEqual(["Banan 120 ?", "Jabłko ze skórką 180 ?"]);
  });
  it("количество", () => {
    expect(extractQty("200 г риса").qty).toEqual({ grams: 200, count: null });
    expect(extractQty("2 яйца").qty).toEqual({ grams: null, count: 2 });
    expect(extractQty("0,5 кг творога").qty).toEqual({ grams: 500, count: null });
    expect(extractQty("два банана").qty).toEqual({ grams: null, count: 2 });
    expect(extractQty("300 мл молока").qty.grams).toBe(300);
  });
  it("типичный день", () => {
    const r = run("200 г варёного риса, куриная грудка 150 г, 2 яйца, банан, тарелка гречки, ложка мёда, стакан молока, 30 г протеина, шаурма");
    expect(r).toEqual([
      "Ryż biały długoziarnisty, ugotowany 200",
      "Pierś z kurczaka, surowa 150",
      "Jajko całe, surowe 100 ?",
      "Banan 120 ?",
      "Kasza gryczana, ugotowana 300 ?",
      "Miód 10 ?",
      "Mleko 2% 250 ?",
      "Odżywka białkowa (serwatkowa) 30",
      "MISSING шаурма",
    ]);
  });
  it("польские названия и состояния", () => {
    expect(run("ryż 80g, pierś z kurczaka pieczona 150 g")).toEqual(["Ryż biały długoziarnisty, suchy 80", "Pierś z kurczaka, pieczona 150"]);
    expect(run("100 г сухой гречки")).toEqual(["Kasza gryczana prażona, sucha 100"]);
  });
  it("блюдо целиком и «курица с рисом» без блюда", () => {
    // все части блюда названы — берём блюдо с его граммовками
    expect(run("лосось с рисом и брокколи")).toEqual(["Łosoś atlantycki hodowlany, pieczony 150 ?", "Ryż biały długoziarnisty, ugotowany 200 ?", "Brokuł, surowy 150 ?"]);
    // названа только часть — не добавляем орехи и мёд, делим на продукты
    expect(run("греческий йогурт с малиной 250 г")).toEqual(["Jogurt grecki naturalny 0% 200 ?", "Maliny 250 ?"]);
    expect(run("курица")).toEqual(["Pierś z kurczaka, surowa 200 ?"]);
    expect(run("творог 200г")).toEqual(["Serek wiejski 1% tł. (cottage) 200"]);
    expect(run("оливковое масло 10 г")).toEqual(["Oliwa z oliwek 10"]);
    expect(run("арахисовая паста 20г")).toEqual(["Masło orzechowe bez soli 20"]);
  });
});
