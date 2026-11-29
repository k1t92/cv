"use client";

import { ChevronLeft, ChevronRight, Clock, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { copyDay, deleteItem, deleteMeal, listMeals, updateItem, updateMeal } from "@/lib/db";
import { addDays, formatLongDate, relativeDayLabel, todayISO } from "@/lib/dates";
import { MEAL_KINDS, MEAL_ORDER } from "@/lib/labels";
import { addTotals, EMPTY_TOTALS, itemNutrition, mealItemPer100, round1, sumItems } from "@/lib/nutrition";
import type { Meal, MealItem, MealKind } from "@/lib/types";
import { AddFoodSheet } from "./add-food-sheet";
import { useApp } from "./app-provider";
import { Button, Card, Field, IconButton, Input, Select, Sheet, SourceBadge, cx, fmt } from "./ui";

export function useDayMeals(date: string) {
  const { diaryVersion, toast, bumpDiary } = useApp();
  // Данные помечены датой: пока грузится новый день, показываем скелетон, а не прошлый день.
  const [state, setState] = useState<{ date: string; meals: Meal[] } | null>(null);
  useEffect(() => {
    if (!date) return;
    let alive = true;
    listMeals(date)
      .then((m) => alive && setState({ date, meals: m }))
      .catch((e: Error) => {
        if (!alive) return;
        toast(e.message, "error");
        setState({ date, meals: [] });
      });
    return () => {
      alive = false;
    };
  }, [date, diaryVersion, toast]);
  const reload = bumpDiary;
  const meals = state?.date === date ? state.meals : null;
  const totals = useMemo(() => (meals ?? []).reduce((t, m) => addTotals(t, sumItems(m.meal_items)), EMPTY_TOTALS), [meals]);
  return { meals, totals, reload };
}

export function DateSwitcher() {
  const { date, setDate } = useApp();
  const rel = relativeDayLabel(date);
  return (
    <div className="flex items-center gap-1">
      <IconButton label="Предыдущий день" onClick={() => setDate(addDays(date, -1))}><ChevronLeft size={20} /></IconButton>
      <label className="relative cursor-pointer rounded-lg px-2 py-1 text-center hover:bg-surface-2">
        <span className="block text-sm font-medium first-letter:uppercase">{rel ?? formatLongDate(date)}</span>
        {rel && <span className="block text-xs text-muted">{formatLongDate(date)}</span>}
        <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="absolute inset-0 opacity-0" aria-label="Выбрать дату" />
      </label>
      <IconButton label="Следующий день" onClick={() => setDate(addDays(date, 1))}><ChevronRight size={20} /></IconButton>
      {date !== todayISO() && <Button size="sm" variant="ghost" onClick={() => setDate(todayISO())}>Сегодня</Button>}
    </div>
  );
}

export function CopyYesterdayButton({ onDone, hasMeals }: { onDone: () => void; hasMeals: boolean }) {
  const { date, toast, bumpDiary } = useApp();
  const [busy, setBusy] = useState(false);
  async function run() {
    if (hasMeals && !window.confirm("В этом дне уже есть записи. Добавить к ним всё из предыдущего дня?")) return;
    setBusy(true);
    try {
      const n = await copyDay(addDays(date, -1), date);
      toast(n ? `Скопировано продуктов: ${n}` : "В предыдущем дне нет записей");
      bumpDiary();
      onDone();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }
  return <Button size="sm" onClick={run} disabled={busy}>{busy ? "Копирую…" : "Скопировать вчерашний день"}</Button>;
}

/** Приёмы пищи дня, сгруппированные по типу, в порядке завтрак → перекус. */
export function groupMeals(meals: Meal[]) {
  return MEAL_ORDER.map((kind) => ({ kind, meals: meals.filter((m) => m.kind === kind) }));
}

export function MealCard({ meal, onChanged, compact }: { meal: Meal; onChanged: () => void; compact?: boolean }) {
  const { toast, bumpDiary } = useApp();
  const t = sumItems(meal.meal_items);
  const [editingItem, setEditingItem] = useState<MealItem | null>(null);
  const [editingMeal, setEditingMeal] = useState(false);
  const [adding, setAdding] = useState(false);

  async function remove() {
    if (!window.confirm(`Удалить «${meal.name || MEAL_KINDS[meal.kind]}» со всеми продуктами?`)) return;
    try {
      await deleteMeal(meal.id);
      bumpDiary();
      onChanged();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }

  return (
    <Card className="p-0">
      <div className="flex items-center gap-2 px-4 pt-3">
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-medium">{meal.name || MEAL_KINDS[meal.kind]}</h3>
          <p className="tabular text-xs text-muted">
            {meal.eaten_at && <><Clock size={11} className="mr-1 inline -translate-y-px" />{meal.eaten_at.slice(0, 5)} · </>}
            {fmt(t.grams)} г · Б {fmt(t.protein)} · Ж {fmt(t.fat)} · У {fmt(t.carbs)}
          </p>
        </div>
        <span className="tabular text-sm font-semibold">{fmt(t.kcal)} kcal{t.incomplete && <span className="text-warn" title="Неполные данные">*</span>}</span>
        {!compact && (
          <>
            <IconButton label="Изменить приём пищи" onClick={() => setEditingMeal(true)}><Pencil size={16} /></IconButton>
            <IconButton label="Удалить приём пищи" onClick={remove}><Trash2 size={16} /></IconButton>
          </>
        )}
      </div>
      <ul className="mt-2 divide-y divide-border border-t border-border">
        {meal.meal_items.map((it) => {
          const n = itemNutrition(mealItemPer100(it), it.grams_basis);
          return (
            <li key={it.id}>
              <button
                className={cx("flex w-full items-center gap-3 px-4 py-2.5 text-left", !compact && "hover:bg-surface-2")}
                onClick={() => !compact && setEditingItem(it)}
                disabled={compact}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm">{it.name}</span>
                  <span className="tabular block text-xs text-muted">
                    {fmt(it.grams_input, 1)} г{it.input_state === "cooked" && <> готового (= {fmt(it.grams_basis, 1)} г в пересчёте)</>}
                  </span>
                </span>
                {!compact && <SourceBadge source={it.source} />}
                <span className="tabular w-16 text-right text-sm text-muted">{fmt(n.kcal)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {!compact && (
        <button onClick={() => setAdding(true)} className="flex w-full items-center gap-2 border-t border-border px-4 py-2.5 text-sm text-accent hover:bg-surface-2">
          <Plus size={16} /> Добавить продукт
        </button>
      )}
      {editingItem && <EditItemSheet item={editingItem} onClose={() => setEditingItem(null)} onSaved={onChanged} />}
      {editingMeal && <EditMealSheet meal={meal} onClose={() => setEditingMeal(false)} onSaved={onChanged} />}
      <AddFoodSheet open={adding} onClose={() => setAdding(false)} date={meal.eaten_on} defaultKind={meal.kind} />
    </Card>
  );
}

function EditItemSheet({ item, onClose, onSaved }: { item: MealItem; onClose: () => void; onSaved: () => void }) {
  const { products, toast, bumpDiary } = useApp();
  const product = products.find((p) => p.id === item.product_id);
  const [grams, setGrams] = useState(String(item.grams_input));
  const [busy, setBusy] = useState(false);
  const g = Number(grams.replace(",", "."));
  // Коэффициент, с которым запись была сделана, сохраняется из исходных весов — пересчитываем пропорционально.
  const ratio = item.grams_basis / item.grams_input;
  const basis = g > 0 ? g * ratio : null;
  const n = basis ? itemNutrition(mealItemPer100(item), basis) : null;

  async function save() {
    if (!basis) return;
    setBusy(true);
    try {
      await updateItem(item.id, { grams_input: round1(g), grams_basis: round1(basis) });
      bumpDiary();
      onSaved();
      onClose();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    setBusy(true);
    try {
      await deleteItem(item.id);
      bumpDiary();
      onSaved();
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
      title={item.name}
      footer={
        <div className="flex gap-2">
          <Button variant="danger" onClick={remove} disabled={busy}><Trash2 size={16} /> Удалить</Button>
          <Button variant="primary" className="flex-1" onClick={save} disabled={busy || !basis}>Сохранить</Button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <Field label={item.input_state === "cooked" ? "Граммы (готовый вес)" : "Граммы"}>
          {(id) => <Input id={id} inputMode="decimal" autoFocus value={grams} onChange={(e) => setGrams(e.target.value)} />}
        </Field>
        {n && (
          <p className="tabular text-sm">
            <b>{fmt(n.kcal)} kcal</b> · Б {fmt(n.protein, 1)} · Ж {fmt(n.fat, 1)} · У {fmt(n.carbs, 1)}
          </p>
        )}
        <p className="text-xs text-muted">
          КБЖУ в записи сохранены на момент добавления
          {product ? " — если вы исправили продукт в базе, удалите запись и добавьте заново." : ". Продукт удалён из базы, запись осталась."}
        </p>
      </div>
    </Sheet>
  );
}

function EditMealSheet({ meal, onClose, onSaved }: { meal: Meal; onClose: () => void; onSaved: () => void }) {
  const { toast, bumpDiary } = useApp();
  const [kind, setKind] = useState<MealKind>(meal.kind);
  const [name, setName] = useState(meal.name ?? "");
  const [time, setTime] = useState(meal.eaten_at?.slice(0, 5) ?? "");
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      await updateMeal(meal.id, { kind, name: name.trim() || null, eaten_at: time || null });
      bumpDiary();
      onSaved();
      onClose();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Sheet open onClose={onClose} title="Приём пищи" footer={<Button variant="primary" className="w-full" onClick={save} disabled={busy}>Сохранить</Button>}>
      <div className="flex flex-col gap-3">
        <Field label="Тип">
          {(id) => (
            <Select id={id} value={kind} onChange={(e) => setKind(e.target.value as MealKind)}>
              {MEAL_ORDER.map((k) => <option key={k} value={k}>{MEAL_KINDS[k]}</option>)}
            </Select>
          )}
        </Field>
        <Field label="Название (необязательно)">{(id) => <Input id={id} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder={MEAL_KINDS[kind]} />}</Field>
        <Field label="Время">{(id) => <Input id={id} type="time" value={time} onChange={(e) => setTime(e.target.value)} />}</Field>
      </div>
    </Sheet>
  );
}
