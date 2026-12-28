import { describe, expect, it } from "vitest";
import { parseCsv, prepareImport } from "./import-products";

describe("import-products", () => {
  it("CSV: точка с запятой, кавычки, BOM, десятичная запятая", () => {
    const rows = parseCsv('﻿nazwa;kcal\n"Ser ""Gouda""; plastry";356,5\r\n\nMleko;64\n');
    expect(rows).toEqual([["nazwa", "kcal"], ['Ser "Gouda"; plastry', "356,5"], ["Mleko", "64"]]);
  });
  it("распознаёт колонки на польском/русском, проверяет и помечает дубли", () => {
    const csv = [
      "Nazwa;Marka;Białko (g);Tłuszcz;Węglowodany;kcal/100g;Cena;EAN;Цвет",
      "Skyr;Pilos;11;0,2;4;64;3,49 zł;5900000000001;белый",
      "Ryż;;7;1;78;360;;;",
      "Mleko;Łaciate;3;3,2;4,7;61;;;",
      "Zły;;20;;;;;;", // белок без калорий — допустимо (Manual), но
      ";;;;;100;;;", // без названия — ошибка
      "Cukier;;0;0;100;1000;;;", // kcal > 900 — ошибка
      "Skyr;Pilos;11;0,2;4;64;;;", // дубль внутри файла
    ].join("\n");
    const r = prepareImport(csv, "t.csv", [{ name_pl: "Mleko", brand: "Łaciate", barcode: null }]);
    expect(r.unknownColumns).toEqual(["Цвет"]);
    const [skyr, ryz, mleko, zly, noname, cukier, dupe] = r.rows;
    expect(skyr.data).toMatchObject({ name_pl: "Skyr", brand: "Pilos", protein: 11, fat: 0.2, carbs: 4, kcal: 64, price_pln: 3.49, barcode: "5900000000001", source: "manual", source_note: "Импорт из файла t.csv" });
    expect(ryz.data).toMatchObject({ brand: null, fiber: null });
    expect(mleko.duplicate).toBe(true);
    expect(zly.data).toMatchObject({ kcal: null, fat: null });
    expect(noname.data).toBeNull();
    expect(cukier.errors[0]).toMatch(/Kcal/);
    expect(dupe.duplicate).toBe(true);
  });
  it("JSON: массив или резервная копия FuelTrack", () => {
    const r = prepareImport(JSON.stringify({ products: [{ id: "x", name_pl: "Banan", kcal: 89, protein: 1.1, fat: 0.3, carbs: 20, nutrition_basis: "as_sold", source: "verified" }] }), "b.json", []);
    expect(r.rows[0].data).toMatchObject({ name_pl: "Banan", kcal: 89, source: "verified" });
    expect(r.unknownColumns).toEqual([]);
  });
});
