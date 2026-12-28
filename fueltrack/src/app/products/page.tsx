"use client";

import { FileUp, Globe, Plus, Search, Star } from "lucide-react";
import { useMemo, useState } from "react";
import { useApp } from "@/components/app-provider";
import { DishSheet } from "@/components/dish-sheet";
import { ImportSheet } from "@/components/import-sheet";
import { LoadLibraryButton } from "@/components/library";
import { OffSearchSheet, offToForm } from "@/components/off-search-sheet";
import { ProductSheet } from "@/components/product-sheet";
import type { ProductForm } from "@/lib/product-schema";
import { dishTotals } from "@/lib/dishes";
import { Button, Empty, Input, Select, SourceBadge, cx, fmt } from "@/components/ui";
import { setDishFavorite, updateProduct } from "@/lib/db";
import { BASIS, CATEGORIES, MEAL_KINDS, SOURCES } from "@/lib/labels";
import type { Category, Dish, Product, Source } from "@/lib/types";

export default function ProductsPage() {
  const { products, reloadProducts, toast } = useApp();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<Category | "">("");
  const [brand, setBrand] = useState("");
  const [store, setStore] = useState("");
  const [source, setSource] = useState<Source | "">("");
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const [prefill, setPrefill] = useState<Partial<ProductForm> | undefined>();
  const [offOpen, setOffOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [tab, setTab] = useState<"products" | "dishes">("products");

  const brands = useMemo(() => [...new Set(products.map((p) => p.brand).filter(Boolean) as string[])].sort(), [products]);
  const stores = useMemo(() => [...new Set(products.map((p) => p.store).filter(Boolean) as string[])].sort(), [products]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return products.filter(
      (p) =>
        (!s || `${p.name_pl} ${p.brand ?? ""} ${p.barcode ?? ""}`.toLowerCase().includes(s)) &&
        (!cat || p.category === cat) &&
        (!brand || p.brand === brand) &&
        (!store || p.store === store) &&
        (!source || p.source === source),
    );
  }, [products, q, cat, brand, store, source]);

  async function toggleFav(p: Product) {
    try {
      await updateProduct(p.id, { favorite: !p.favorite });
      await reloadProducts();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }

  const filtered = cat || brand || store || source;

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold md:text-2xl">Продукты и блюда</h1>
          <p className="text-sm text-muted">{products.length} продуктов · значения на 100 g</p>
        </div>
        {tab === "products" && (
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setImportOpen(true)}><FileUp size={16} /> Из файла</Button>
            <Button onClick={() => setOffOpen(true)}><Globe size={16} /> Open Food Facts</Button>
            <Button variant="primary" onClick={() => { setPrefill(undefined); setEditing("new"); }}><Plus size={18} /> Новый продукт</Button>
          </div>
        )}
      </header>

      <div className="flex gap-1 self-start rounded-xl bg-surface-2 p-1 text-sm" role="tablist">
        {(["products", "dishes"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cx("h-9 rounded-lg px-4", tab === t ? "bg-surface font-medium shadow-sm" : "text-muted")}>
            {t === "products" ? "Продукты" : "Блюда"}
          </button>
        ))}
      </div>

      {tab === "dishes" ? <DishesTab /> : (<>

      <div className="flex flex-col gap-2 md:flex-row">
        <div className="relative md:flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <Input placeholder="Поиск по названию, бренду, штрихкоду" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
        </div>
        <div className="grid grid-cols-2 gap-2 md:flex">
          <Select value={cat} onChange={(e) => setCat(e.target.value as Category | "")} aria-label="Категория" className="md:w-40">
            <option value="">Все категории</option>
            {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <Select value={source} onChange={(e) => setSource(e.target.value as Source | "")} aria-label="Достоверность" className="md:w-36">
            <option value="">Любой источник</option>
            {Object.entries(SOURCES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </Select>
          <Select value={brand} onChange={(e) => setBrand(e.target.value)} aria-label="Бренд" className="md:w-36" disabled={!brands.length}>
            <option value="">Все бренды</option>
            {brands.map((b) => <option key={b}>{b}</option>)}
          </Select>
          <Select value={store} onChange={(e) => setStore(e.target.value)} aria-label="Магазин" className="md:w-36" disabled={!stores.length}>
            <option value="">Все магазины</option>
            {stores.map((s) => <option key={s}>{s}</option>)}
          </Select>
        </div>
      </div>

      {products.length === 0 ? (
        <Empty title="База продуктов пуста">
          <div className="flex flex-col items-center gap-3">
            <p>
              Загрузите справочник: базовые продукты из открытой таблицы USDA (статус Estimated, у каждого указан номер записи)
              и блюда-шаблоны. Брендовые продукты ищите в Open Food Facts или переписывайте с этикетки.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <LoadLibraryButton />
              <Button onClick={() => setImportOpen(true)}><FileUp size={16} /> Импорт из файла</Button>
            </div>
          </div>
        </Empty>
      ) : list.length === 0 ? (
        <Empty title="Ничего не найдено">
          {filtered && <button className="text-accent underline" onClick={() => { setCat(""); setBrand(""); setStore(""); setSource(""); }}>Сбросить фильтры</button>}
        </Empty>
      ) : (
        <>
          {/* телефон: карточки */}
          <ul className="flex flex-col gap-2 md:hidden">
            {list.map((p) => (
              <li key={p.id} className="flex items-center gap-2 rounded-2xl border border-border bg-surface p-3">
                <FavButton p={p} onClick={() => toggleFav(p)} />
                <button className="min-w-0 flex-1 text-left" onClick={() => setEditing(p)}>
                  <span className="flex items-center gap-2">
                    <span className="truncate font-medium">{p.name_pl}</span>
                    <SourceBadge source={p.source} />
                  </span>
                  <span className="block truncate text-xs text-muted">{[p.brand, p.store, CATEGORIES[p.category]].filter(Boolean).join(" · ")}</span>
                  <span className="tabular mt-1 block text-xs">
                    <b>{fmt(p.kcal)} kcal</b> · Б {fmt(p.protein, 1)} · Ж {fmt(p.fat, 1)} · У {fmt(p.carbs, 1)}
                    {p.nutrition_basis !== "as_sold" && <span className="text-muted"> ({BASIS[p.nutrition_basis]})</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {/* компьютер: таблица */}
          <div className="hidden overflow-x-auto rounded-2xl border border-border bg-surface md:block">
            <table className="tabular w-full text-sm">
              <thead className="sticky top-0 bg-surface text-left text-xs text-muted">
                <tr className="border-b border-border">
                  <th className="w-10 px-3 py-2.5" />
                  <th className="px-3 py-2.5 font-medium">Produkt</th>
                  <th className="px-3 py-2.5 font-medium">Marka / sklep</th>
                  <th className="px-3 py-2.5 font-medium">Kategoria</th>
                  <th className="px-3 py-2.5 text-right font-medium">Kcal</th>
                  <th className="px-3 py-2.5 text-right font-medium">B</th>
                  <th className="px-3 py-2.5 text-right font-medium">T</th>
                  <th className="px-3 py-2.5 text-right font-medium">W</th>
                  <th className="px-3 py-2.5 text-right font-medium">Cukry</th>
                  <th className="px-3 py-2.5 text-right font-medium">Błonnik</th>
                  <th className="px-3 py-2.5 text-right font-medium">Cena</th>
                  <th className="px-3 py-2.5 font-medium">Źródło</th>
                </tr>
              </thead>
              <tbody>
                {list.map((p) => (
                  <tr key={p.id} onClick={() => setEditing(p)} className="cursor-pointer border-b border-border last:border-0 hover:bg-surface-2">
                    <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}><FavButton p={p} onClick={() => toggleFav(p)} /></td>
                    <td className="px-3 py-2">
                      <span className="font-medium">{p.name_pl}</span>
                      {p.nutrition_basis !== "as_sold" && <span className="ml-1 text-xs text-muted">({BASIS[p.nutrition_basis]})</span>}
                    </td>
                    <td className="px-3 py-2 text-muted">{[p.brand, p.store].filter(Boolean).join(" · ") || "—"}</td>
                    <td className="px-3 py-2 text-muted">{CATEGORIES[p.category]}</td>
                    <td className="px-3 py-2 text-right font-medium">{fmt(p.kcal)}</td>
                    <td className="px-3 py-2 text-right">{fmt(p.protein, 1)}</td>
                    <td className="px-3 py-2 text-right">{fmt(p.fat, 1)}</td>
                    <td className="px-3 py-2 text-right">{fmt(p.carbs, 1)}</td>
                    <td className="px-3 py-2 text-right text-muted">{fmt(p.sugars, 1)}</td>
                    <td className="px-3 py-2 text-right text-muted">{fmt(p.fiber, 1)}</td>
                    <td className="px-3 py-2 text-right text-muted">{p.price_pln != null ? `${fmt(p.price_pln, 2)} zł` : "—"}</td>
                    <td className="px-3 py-2"><SourceBadge source={p.source} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      </>)}

      {editing && <ProductSheet product={editing === "new" ? null : editing} prefill={prefill} onClose={() => setEditing(null)} />}
      {importOpen && <ImportSheet onClose={() => setImportOpen(false)} />}
      {offOpen && (
        <OffSearchSheet
          onClose={() => setOffOpen(false)}
          onPick={(p) => {
            const dup = products.find((x) => x.barcode && x.barcode === p.code);
            setOffOpen(false);
            if (dup) {
              toast("Этот продукт уже есть в базе");
              setEditing(dup);
              return;
            }
            setPrefill(offToForm(p));
            setEditing("new");
          }}
        />
      )}
    </div>
  );
}

function DishesTab() {
  const { dishes, products, reloadDishes, toast } = useApp();
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const [editing, setEditing] = useState<Dish | "new" | null>(null);
  const sorted = useMemo(() => [...dishes].sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.name.localeCompare(b.name)), [dishes]);

  async function fav(d: Dish) {
    try {
      await setDishFavorite(d.id, !d.favorite);
      await reloadDishes();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }

  return (
    <>
      <div className="flex justify-end">
        <Button variant="primary" onClick={() => setEditing("new")} disabled={!products.length}><Plus size={18} /> Новое блюдо</Button>
      </div>
      {dishes.length === 0 ? (
        <Empty title="Блюд пока нет">
          <div className="flex flex-col items-center gap-3">
            <p>Блюдо — это набор продуктов с граммовками по умолчанию. При записи еды выбираете блюдо и при необходимости правите граммы.</p>
            <LoadLibraryButton />
          </div>
        </Empty>
      ) : (
        <ul className="grid gap-2 md:grid-cols-2">
          {sorted.map((d) => {
            const t = dishTotals(d, byId);
            return (
              <li key={d.id} className="flex items-start gap-2 rounded-2xl border border-border bg-surface p-3">
                <button onClick={() => fav(d)} aria-label={d.favorite ? "Убрать из избранного" : "В избранное"} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-surface-2">
                  <Star size={16} className={cx(d.favorite ? "fill-warn text-warn" : "text-muted")} />
                </button>
                <button className="min-w-0 flex-1 text-left" onClick={() => setEditing(d)}>
                  <span className="block font-medium">{d.name}</span>
                  <span className="block truncate text-xs text-muted">
                    {d.kind ? `${MEAL_KINDS[d.kind]} · ` : ""}
                    {d.dish_items.map((i) => byId.get(i.product_id)?.name_pl.split(",")[0]).filter(Boolean).join(", ")}
                  </span>
                  <span className="tabular mt-1 block text-xs">
                    <b>{fmt(t.kcal)} kcal</b> · Б {fmt(t.protein)} · Ж {fmt(t.fat)} · У {fmt(t.carbs)} · {fmt(t.grams)} g
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {editing && <DishSheet dish={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function FavButton({ p, onClick }: { p: Product; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-label={p.favorite ? "Убрать из избранного" : "В избранное"} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-surface-2">
      <Star size={16} className={cx(p.favorite ? "fill-warn text-warn" : "text-muted")} />
    </button>
  );
}
