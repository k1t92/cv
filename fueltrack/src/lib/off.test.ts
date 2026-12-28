import { describe, expect, it } from "vitest";
import { mapOff, parseQuantity } from "./off";

describe("parseQuantity", () => {
  it("разбирает граммы и килограммы", () => {
    expect(parseQuantity("1 kg")).toBe(1000);
    expect(parseQuantity("500 g")).toBe(500);
    expect(parseQuantity("0,5 kg")).toBe(500);
    expect(parseQuantity("4 x 125 g")).toBe(500);
  });
  it("не угадывает объём", () => {
    expect(parseQuantity("1 l")).toBeNull();
    expect(parseQuantity(undefined)).toBeNull();
  });
});

describe("mapOff", () => {
  it("берёт значения на 100 г как есть, пропуски оставляет пустыми", () => {
    const p = mapOff({
      code: "590000000001", product_name: "Ryż basmati", brands: "Marka, Inna", quantity: "1 kg",
      categories_tags: ["en:cereals-and-potatoes", "en:rices"],
      nutriments: { "energy-kcal_100g": 351, proteins_100g: 8.1, fat_100g: "0,9", carbohydrates_100g: 77 },
    })!;
    expect(p).toMatchObject({ name: "Ryż basmati", brand: "Marka", package_g: 1000, category: "zbozowe", kcal: 351, protein: 8.1, fat: 0.9, carbs: 77 });
    expect(p.sugars).toBeNull();
    expect(p.fiber).toBeNull();
  });
  it("предпочитает польское название и отбрасывает товар без имени", () => {
    expect(mapOff({ code: "1", product_name: "Rice", product_name_pl: "Ryż" })!.name).toBe("Ryż");
    expect(mapOff({ code: "1" })).toBeNull();
  });
});
