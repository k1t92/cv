"use client";

import { Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { createDish, deleteDish, updateDish } from "@/lib/db";
import { dishTotals } from "@/lib/dishes";
import { BASIS, MEAL_KINDS, MEAL_ORDER } from "@/lib/labels";
import { round1 } from "@/lib/nutrition";
import type { Dish, MealKind } from "@/lib/types";
import { useApp } from "./app-provider";
import { Button, Field, IconButton, Input, Select, Sheet, fmt } from "./ui";

interface Row {
  key: string;
  product_id: string;
  grams: string;
}

export function DishSheet({ dish, initialItems, defaultKind, onClose }: {
  dish: Dish | null;
  initialItems?: { product_id: string; grams: number }[];
  defaultKind?: MealKind;
  onClose: () => void;
}) {
  const { products, reloadDishes, toast } = useApp();
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const [name, setName] = useState(dish?.name ?? "");
  const [kind, setKind] = useState<MealKind | "">(dish?.kind ?? defaultKind ?? "");
  const [rows, setRows] = useState<Row[]>(() =>
    (dish?.dish_items ?? initialItems ?? []).map((i) => ({ key: crypto.randomUUID(), product_id: i.product_id, grams: String(i.grams) })),
  );
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsed = rows.map((r) => ({ product_id: r.product_id, grams: Number(r.grams.replace(",", ".")) }));
  const valid = parsed.filter((r) => r.grams > 0 && byId.has(r.product_id));
  const totals = dishTotals({ dish_items: valid.map((v, i) => ({ ...v, id: String(i), dish_id: "", position: i })) } as Dish, byId);

  const matches = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    return products.filter((p) => `${p.name_pl} ${p.brand ?? ""}`.toLowerCase().includes(s)).slice(0, 12);
  }, [q, products]);

  async function save() {
    if (!name.trim()) return setError("Укажите название");
    if (!valid.length || valid.length !== rows.length) return setError("У каждого продукта должен быть вес больше 0");
    setError(null);
    setBusy(true);
    const input = { name: name.trim().slice(0, 80), kind: kind || null, favorite: dish?.favorite ?? false, items: valid.map((v) => ({ ...v, grams: round1(v.grams) })) };
    try {
      if (dish) await updateDish(dish.id, input);
      else await createDish(input);
      await reloadDishes();
      toast(dish ? "Блюдо сохранено" : "Блюдо создано");
      onClose();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!dish || !window.confirm(`Удалить блюдо «${dish.name}»? Продукты и записи в дневнике останутся.`)) return;
    setBusy(true);
    try {
      await deleteDish(dish.id);
      await reloadDishes();
      onClose();
    } catch (e) {
      toast((e as Error).message, "error");
      setBusy(false);
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={dish ? "Блюдо" : "Новое блюдо"}
      footer={
        <div className="flex items-center gap-2">
          {dish && <Button variant="danger" onClick={remove} disabled={busy} aria-label="Удалить блюдо"><Trash2 size={16} /></Button>}
          <p className="tabular min-w-0 flex-1 truncate text-sm">
            <b>{fmt(totals.kcal)} kcal</b> · Б {fmt(totals.protein)} · Ж {fmt(totals.fat)} · У {fmt(totals.carbs)}
          </p>
          <Button variant="primary" onClick={save} disabled={busy}>{busy ? "Сохраняю…" : "Сохранить"}</Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Название" error={error}>
          {(id) => <Input id={id} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="np. Kurczak z ryżem" autoFocus={!dish} />}
        </Field>
        <Field label="Обычно на" hint="Блюдо будет первым в списке для этого приёма пищи.">
          {(id) => (
            <Select id={id} value={kind} onChange={(e) => setKind(e.target.value as MealKind | "")}>
              <option value="">Любой приём пищи</option>
              {MEAL_ORDER.map((k) => <option key={k} value={k}>{MEAL_KINDS[k]}</option>)}
            </Select>
          )}
        </Field>

        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">Состав и граммовки по умолчанию</h3>
          {rows.length === 0 && <p className="text-sm text-muted">Добавьте продукты через поиск ниже.</p>}
          {rows.map((r) => {
            const p = byId.get(r.product_id);
            return (
              <div key={r.key} className="flex items-center gap-2 rounded-xl border border-border px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">{p?.name_pl ?? "Продукт удалён"}</p>
                  {p && <p className="text-xs text-muted">на 100 г {BASIS[p.nutrition_basis]} · {fmt(p.kcal)} kcal</p>}
                </div>
                <Input
                  aria-label={`Граммы: ${p?.name_pl ?? ""}`}
                  inputMode="decimal"
                  className="h-9 w-20 text-right"
                  value={r.grams}
                  onChange={(e) => setRows((rs) => rs.map((x) => (x.key === r.key ? { ...x, grams: e.target.value } : x)))}
                />
                <span className="text-xs text-muted">г</span>
                <IconButton label="Убрать" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}><Trash2 size={15} /></IconButton>
              </div>
            );
          })}
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <Input placeholder="Добавить продукт…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
          </div>
          {matches.length > 0 && (
            <ul className="flex flex-col">
              {matches.map((p) => (
                <li key={p.id}>
                  <button
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-surface-2"
                    onClick={() => {
                      setRows((rs) => [...rs, { key: crypto.randomUUID(), product_id: p.id, grams: "100" }]);
                      setQ("");
                    }}
                  >
                    <span className="truncate">{p.name_pl}</span>
                    <span className="tabular shrink-0 text-muted">{fmt(p.kcal)} kcal</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Sheet>
  );
}
