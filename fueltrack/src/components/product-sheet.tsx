"use client";

import { Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { createProduct, deleteProduct, updateProduct } from "@/lib/db";
import { BASIS, CATEGORIES, SOURCES } from "@/lib/labels";
import { labelWarning } from "@/lib/nutrition";
import { parseProductForm, type ProductForm } from "@/lib/product-schema";
import type { Product } from "@/lib/types";
import { useApp } from "./app-provider";
import { Button, Field, Input, Select, Sheet, fmt } from "./ui";

const s = (n: number | null | undefined) => (n == null ? "" : String(n));

function toForm(p: Product | null): ProductForm {
  return {
    name_pl: p?.name_pl ?? "",
    brand: p?.brand ?? "",
    store: p?.store ?? "",
    category: p?.category ?? "inne",
    kcal: s(p?.kcal), protein: s(p?.protein), fat: s(p?.fat), carbs: s(p?.carbs),
    sugars: s(p?.sugars), fiber: s(p?.fiber),
    nutrition_basis: p?.nutrition_basis ?? "as_sold",
    cooked_yield: s(p?.cooked_yield),
    price_pln: s(p?.price_pln), package_g: s(p?.package_g),
    barcode: p?.barcode ?? "",
    source: p?.source ?? "verified",
    source_note: p?.source_note ?? "",
    favorite: p?.favorite ?? false,
  };
}

export function ProductSheet({ product, onClose, prefill, onSaved }: {
  product: Product | null;
  onClose: () => void;
  prefill?: Partial<ProductForm>;
  /** вызывается с сохранённым продуктом (например, чтобы сразу добавить его в приём пищи) */
  onSaved?: (p: Product) => void;
}) {
  const { settings, reloadProducts, toast } = useApp();
  const [f, setF] = useState<ProductForm>(() => ({ ...toForm(product), ...(product ? {} : prefill) }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof ProductForm>(k: K, v: ProductForm[K]) => setF((x) => ({ ...x, [k]: v }));

  const n = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));
  const warning = useMemo(
    () => labelWarning({ kcal: n(f.kcal), protein: n(f.protein), fat: n(f.fat), carbs: n(f.carbs), fiber: n(f.fiber) }),
    [f.kcal, f.protein, f.fat, f.carbs, f.fiber],
  );
  const price = n(f.price_pln), pkg = n(f.package_g);
  const per100 = price != null && pkg && pkg > 0 ? (price / pkg) * 100 : null;
  const cookable = f.nutrition_basis === "dry" || f.nutrition_basis === "raw";

  async function save() {
    const r = parseProductForm(f);
    if (!r.ok) {
      setErrors(r.errors);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const data = { ...r.data, cooked_yield: cookable ? r.data.cooked_yield : null };
      const saved = product ? await updateProduct(product.id, data) : await createProduct({ ...data, photo_url: null });
      await reloadProducts();
      onSaved?.(saved);
      toast(product ? "Продукт сохранён" : "Продукт добавлен");
      onClose();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!product || !window.confirm(`Удалить «${product.name_pl}» из базы? Записи в дневнике останутся.`)) return;
    setBusy(true);
    try {
      await deleteProduct(product.id);
      await reloadProducts();
      onClose();
    } catch (e) {
      toast((e as Error).message, "error");
      setBusy(false);
    }
  }

  const num = (k: "kcal" | "protein" | "fat" | "carbs" | "sugars" | "fiber" | "cooked_yield" | "price_pln" | "package_g", label: string, hint?: string) => (
    <Field label={label} error={errors[k]} hint={hint}>
      {(id) => <Input id={id} inputMode="decimal" value={f[k]} onChange={(e) => set(k, e.target.value)} placeholder="—" />}
    </Field>
  );

  return (
    <Sheet
      open
      onClose={onClose}
      title={product ? "Продукт" : "Новый продукт"}
      footer={
        <div className="flex gap-2">
          {product && <Button variant="danger" onClick={remove} disabled={busy}><Trash2 size={16} /></Button>}
          <Button variant="primary" className="flex-1" onClick={save} disabled={busy}>{busy ? "Сохраняю…" : "Сохранить"}</Button>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <section className="flex flex-col gap-3">
          <Field label="Nazwa produktu (po polsku)" error={errors.name_pl}>
            {(id) => <Input id={id} value={f.name_pl} onChange={(e) => set("name_pl", e.target.value)} placeholder="np. Ryż basmati" autoFocus={!product} />}
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Marka" error={errors.brand}>{(id) => <Input id={id} value={f.brand} onChange={(e) => set("brand", e.target.value)} />}</Field>
            <Field label="Sklep" error={errors.store}>
              {(id) => (
                <>
                  <Input id={id} list="ft-stores" value={f.store} onChange={(e) => set("store", e.target.value)} />
                  <datalist id="ft-stores">{settings.stores.map((st) => <option key={st} value={st} />)}</datalist>
                </>
              )}
            </Field>
          </div>
          <Field label="Kategoria">
            {(id) => (
              <Select id={id} value={f.category} onChange={(e) => set("category", e.target.value as ProductForm["category"])}>
                {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
            )}
          </Field>
        </section>

        <section className="flex flex-col gap-3">
          <div>
            <h3 className="text-sm font-semibold">Wartość odżywcza w 100 g</h3>
            <p className="text-xs text-muted">Перепишите с этикетки. Нет значения — оставьте пустым, не ставьте 0.</p>
          </div>
          <Field label="Значения относятся к">
            {(id) => (
              <Select id={id} value={f.nutrition_basis} onChange={(e) => set("nutrition_basis", e.target.value as ProductForm["nutrition_basis"])}>
                {Object.entries(BASIS).map(([k, v]) => <option key={k} value={k}>100 g — {v}</option>)}
              </Select>
            )}
          </Field>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {num("kcal", "Wartość energetyczna, kcal")}
            {num("protein", "Białko, g")}
            {num("fat", "Tłuszcz, g")}
            {num("carbs", "Węglowodany, g")}
            {num("sugars", "w tym cukry, g")}
            {num("fiber", "Błonnik, g")}
          </div>
          {warning && <p className="rounded-xl bg-warn/12 px-3 py-2 text-xs text-warn">{warning}</p>}
          {cookable &&
            num(
              "cooked_yield",
              "Привар: готовый вес из 1 g " + (f.nutrition_basis === "dry" ? "сухого" : "сырого"),
              "Взвесьте один раз: готовый вес ÷ " + (f.nutrition_basis === "dry" ? "сухой" : "сырой") + ". Тогда можно записывать готовый вес без двойного учёта.",
            )}
        </section>

        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold">Цена и упаковка</h3>
          <div className="grid grid-cols-2 gap-3">
            {num("price_pln", "Cena, zł")}
            {num("package_g", "Waga opakowania, g")}
          </div>
          {per100 != null && <p className="tabular text-xs text-muted">≈ {fmt(per100, 2)} zł за 100 g</p>}
        </section>

        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold">Источник данных</h3>
          <Field label="Достоверность" error={errors.source} hint={SOURCES[f.source].hint}>
            {(id) => (
              <Select id={id} value={f.source} onChange={(e) => set("source", e.target.value as ProductForm["source"])}>
                {Object.entries(SOURCES).map(([k, v]) => <option key={k} value={k}>{v.label} — {v.hint}</option>)}
              </Select>
            )}
          </Field>
          <Field label="Комментарий к источнику" error={errors.source_note}>
            {(id) => <Input id={id} value={f.source_note} onChange={(e) => set("source_note", e.target.value)} placeholder="np. etykieta, opakowanie 1 kg" />}
          </Field>
          <Field label="Kod kreskowy (EAN)" error={errors.barcode}>
            {(id) => <Input id={id} inputMode="numeric" value={f.barcode} onChange={(e) => set("barcode", e.target.value)} />}
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={f.favorite} onChange={(e) => set("favorite", e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
            В избранное (показывать первым при добавлении еды)
          </label>
          {product && (
            <p className="text-xs text-muted">
              Добавлен {new Date(product.created_at).toLocaleDateString("ru-RU")}
              {product.updated_at !== product.created_at && <> · изменён {new Date(product.updated_at).toLocaleDateString("ru-RU")}</>}
            </p>
          )}
        </section>
      </div>
    </Sheet>
  );
}
