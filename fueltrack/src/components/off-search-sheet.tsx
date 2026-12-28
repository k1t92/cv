"use client";

import { Search } from "lucide-react";
import { useRef, useState } from "react";
import { CATEGORIES } from "@/lib/labels";
import { isBarcode, searchOff, type OffProduct } from "@/lib/off";
import type { ProductForm } from "@/lib/product-schema";
import { Button, Input, Sheet, Spinner, fmt } from "./ui";

const s = (n: number | null) => (n == null ? "" : String(n));

/** Готовые значения для формы продукта. Источник — Manual: сверить с этикеткой и при совпадении отметить Verified. */
export function offToForm(p: OffProduct): Partial<ProductForm> {
  return {
    name_pl: p.name,
    brand: p.brand ?? "",
    store: p.store ?? "",
    category: p.category,
    kcal: s(p.kcal), protein: s(p.protein), fat: s(p.fat), carbs: s(p.carbs), sugars: s(p.sugars), fiber: s(p.fiber),
    package_g: s(p.package_g),
    barcode: p.code,
    nutrition_basis: "as_sold",
    source: "manual",
    source_note: `Open Food Facts ${p.code} — сверьте с этикеткой`,
  };
}

export function OffSearchSheet({ onClose, onPick }: { onClose: () => void; onPick: (p: OffProduct) => void }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<OffProduct[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ctrl = useRef<AbortController | null>(null);

  async function run(e?: React.FormEvent) {
    e?.preventDefault();
    if (!q.trim()) return;
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    setBusy(true);
    setError(null);
    try {
      setResults(await searchOff(q, c.signal));
    } catch (err) {
      if ((err as Error).name !== "AbortError") setError((err as Error).message);
    } finally {
      if (ctrl.current === c) setBusy(false);
    }
  }

  return (
    <Sheet open onClose={onClose} title="Найти в Open Food Facts">
      <form onSubmit={run} className="flex gap-2">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Название или штрихкод (EAN)" className="pl-9" enterKeyHint="search" />
        </div>
        <Button variant="primary" disabled={busy || !q.trim()}>{busy ? <Spinner /> : "Найти"}</Button>
      </form>
      <p className="mt-2 text-xs text-muted">
        Открытая база этикеток. Ищем товары, продающиеся в Польше. Цифры вносят волонтёры — после выбора сверьте их с упаковкой.
      </p>
      {error && <p className="mt-3 rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
      {results && results.length === 0 && !busy && (
        <p className="mt-4 text-sm text-muted">{isBarcode(q) ? "Товар с таким кодом не найден." : "Ничего не найдено. Попробуйте другое название или штрихкод."}</p>
      )}
      {results && results.length > 0 && (
        <ul className="mt-3 flex flex-col">
          {results.map((p) => (
            <li key={p.code}>
              <button onClick={() => onPick(p)} className="flex w-full flex-col rounded-xl px-2 py-2.5 text-left hover:bg-surface-2">
                <span className="text-sm font-medium">{p.name}</span>
                <span className="text-xs text-muted">{[p.brand, p.package_g ? `${fmt(p.package_g)} g` : null, CATEGORIES[p.category]].filter(Boolean).join(" · ")}</span>
                <span className="tabular mt-0.5 text-xs">
                  {p.kcal == null ? <span className="text-warn">Нет данных о калорийности</span> : <><b>{fmt(p.kcal)} kcal</b> · Б {fmt(p.protein, 1)} · Ж {fmt(p.fat, 1)} · У {fmt(p.carbs, 1)}</>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
