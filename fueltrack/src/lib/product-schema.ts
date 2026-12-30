import { z } from "zod";
import type { ProductInput } from "./db";

/** Пустая строка → null (нет данных), иначе число. Запятая как десятичный разделитель допускается. */
const optNum = (max: number, label: string) =>
  z
    .string()
    .trim()
    .transform((s, ctx) => {
      if (s === "") return null;
      const n = Number(s.replace(",", "."));
      if (!Number.isFinite(n)) {
        ctx.addIssue({ code: "custom", message: `${label}: не число` });
        return z.NEVER;
      }
      if (n < 0 || n > max) {
        ctx.addIssue({ code: "custom", message: `${label}: от 0 до ${max}` });
        return z.NEVER;
      }
      return Math.round(n * 100) / 100;
    });

const optText = (max: number) => z.string().trim().max(max).transform((s) => (s === "" ? null : s));

export const productFormSchema = z
  .object({
    name_pl: z.string().trim().min(1, "Укажите название").max(120),
    brand: optText(80),
    store: optText(60),
    category: z.enum(["mieso", "ryby", "nabial", "zbozowe", "owoce", "warzywa", "tluszcze", "przekaski", "inne"]),
    kcal: optNum(900, "Kcal"),
    protein: optNum(100, "Białko"),
    fat: optNum(100, "Tłuszcz"),
    carbs: optNum(100, "Węglowodany"),
    sugars: optNum(100, "Cukry"),
    fiber: optNum(100, "Błonnik"),
    nutrition_basis: z.enum(["as_sold", "dry", "raw", "cooked"]),
    cooked_yield: optNum(10, "Привар"),
    price_pln: optNum(100000, "Цена"),
    package_g: optNum(100000, "Вес упаковки"),
    barcode: optText(32),
    source: z.enum(["verified", "manual", "estimated"]),
    source_note: optText(200),
    favorite: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.sugars != null && v.carbs != null && v.sugars > v.carbs) {
      ctx.addIssue({ code: "custom", path: ["sugars"], message: "Сахара не могут быть больше углеводов" });
    }
    if (v.cooked_yield != null && v.cooked_yield <= 0) {
      ctx.addIssue({ code: "custom", path: ["cooked_yield"], message: "Коэффициент больше 0" });
    }
    if (v.source === "verified" && [v.kcal, v.protein, v.fat, v.carbs].some((x) => x == null)) {
      ctx.addIssue({ code: "custom", path: ["source"], message: "Verified — только если с этикетки введены kcal и все БЖУ" });
    }
  });

export type ProductForm = z.input<typeof productFormSchema>;

export function parseProductForm(f: ProductForm): { ok: true; data: Omit<ProductInput, "photo_url"> } | { ok: false; errors: Record<string, string> } {
  const r = productFormSchema.safeParse(f);
  if (r.success) return { ok: true, data: r.data };
  const errors: Record<string, string> = {};
  for (const i of r.error.issues) {
    const k = String(i.path[0] ?? "form");
    errors[k] ??= i.message;
  }
  return { ok: false, errors };
}
