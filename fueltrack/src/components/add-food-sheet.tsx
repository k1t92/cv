"use client";

import { ChefHat, Search, Sparkles, Star, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { addItems, ensureMeal, parseMealText, recentProductIds, type ItemInput } from "@/lib/db";
import { BASIS, CATEGORIES, MEAL_KINDS, MEAL_ORDER } from "@/lib/labels";
import { itemNutrition, round1, toBasisGrams, yieldFromWeights } from "@/lib/nutrition";
import type { Dish, InputState, MealKind, Product } from "@/lib/types";
import { dishTotals } from "@/lib/dishes";
import { DishSheet } from "./dish-sheet";
import { useApp } from "./app-provider";
import { ProductSheet } from "./product-sheet";
import { Button, Field, IconButton, Input, Sheet, SourceBadge, Textarea, cx, fmt } from "./ui";

/** Тип приёма пищи по умолчанию — по времени суток. */
export function kindByTime(h = new Date().getHours()): MealKind {
  if (h < 11) return "breakfast";
  if (h < 16) return "lunch";
  if (h < 21) return "dinner";
  return "snack";
}

interface Row {
  key: string;
  product: Product;
  grams: string;
  state: InputState;
  /** коэффициент привара для этого раза (если у продукта не задан) */
  yieldStr: string;
  /** из разбора текста: исходный кусок текста и признак «граммы угаданы» */
  fragment?: string;
  guessed?: boolean;
}

interface Missing { key: string; fragment: string; search: string }

type Tab = "text" | "base" | "manual";
const TAB_KEY = "ft-add-tab";
function initialTab(): Tab {
  try {
    const v = localStorage.getItem(TAB_KEY);
    return v === "base" || v === "manual" ? v : "text";
  } catch {
    return "text";
  }
}

export function canWeighCooked(p: Product) {
  return p.nutrition_basis === "dry" || p.nutrition_basis === "raw";
}

/** Вычислить вес в базовом состоянии и КБЖУ для строки. Возвращает ошибку текстом вместо исключения. */
export function computeRow(p: Product, grams: number, state: InputState, yieldOverride: number | null) {
  try {
    const basis = toBasisGrams(grams, state, p.nutrition_basis, yieldOverride ?? p.cooked_yield);
    return { basis, n: itemNutrition(p, basis), error: null as string | null };
  } catch (e) {
    return { basis: null, n: null, error: (e as Error).message };
  }
}

export function AddFoodSheet(props: { open: boolean; onClose: () => void; date: string; defaultKind?: MealKind }) {
  // Содержимое монтируется заново при каждом открытии — форма всегда начинается с чистого листа.
  return props.open ? <AddFood {...props} /> : null;
}

function AddFood({ open, onClose, date, defaultKind }: { open: boolean; onClose: () => void; date: string; defaultKind?: MealKind }) {
  const { products, dishes, toast, bumpDiary } = useApp();
  const [savingDish, setSavingDish] = useState(false);
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const [kind, setKind] = useState<MealKind>(() => defaultKind ?? kindByTime());
  const [tab, setTabState] = useState<Tab>(initialTab);
  const setTab = (t: Tab) => {
    setTabState(t);
    try { localStorage.setItem(TAB_KEY, t); } catch {}
  };
  const [text, setText] = useState("");
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [missing, setMissing] = useState<Missing[]>([]);
  const [creating, setCreating] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [manual, setManual] = useState({ name: "", grams: "", kcal: "", protein: "", fat: "", carbs: "" });

  useEffect(() => {
    recentProductIds().then(setRecent).catch(() => setRecent([]));
  }, []);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s) {
      return products.filter((p) => `${p.name_pl} ${p.brand ?? ""}`.toLowerCase().includes(s)).slice(0, 30);
    }
    const byId = new Map(products.map((p) => [p.id, p]));
    const rec = recent.map((id) => byId.get(id)).filter(Boolean) as Product[];
    const fav = products.filter((p) => p.favorite && !recent.includes(p.id));
    const rest = products.filter((p) => !p.favorite && !recent.includes(p.id));
    return [...fav, ...rec, ...rest].slice(0, 30);
  }, [q, products, recent]);

  // Блюда: при поиске — совпадения по названию; без поиска — сначала избранные и подходящие к выбранному приёму пищи.
  const dishList = useMemo(() => {
    const s = q.trim().toLowerCase();
    const usable = dishes.filter((d) => d.dish_items.length && d.dish_items.every((i) => byId.has(i.product_id)));
    if (s) return usable.filter((d) => d.name.toLowerCase().includes(s)).slice(0, 5);
    const score = (d: Dish) => (d.favorite ? 2 : 0) + (d.kind === kind ? 1 : 0);
    return [...usable].sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name)).slice(0, 6);
  }, [q, dishes, byId, kind]);

  function pickDish(d: Dish) {
    setRows((r) => [
      ...r,
      ...d.dish_items.map((i) => ({ key: crypto.randomUUID(), product: byId.get(i.product_id)!, grams: String(i.grams), state: "basis" as const, yieldStr: "" })),
    ]);
    setQ("");
  }

  async function parse() {
    if (!text.trim() || parsing) return;
    setParsing(true);
    setParseError(null);
    try {
      const items = await parseMealText(text);
      const found: Row[] = [];
      const miss: Missing[] = [];
      for (const it of items) {
        const p = it.type === "product" ? byId.get(it.product_id) : undefined;
        if (it.type === "product" && p) {
          found.push({ key: crypto.randomUUID(), product: p, grams: String(it.grams), state: it.state, yieldStr: "", fragment: it.dish ? `${it.fragment} → ${it.dish}` : it.fragment, guessed: it.guessed });
        } else {
          miss.push({ key: crypto.randomUUID(), fragment: it.fragment, search: it.type === "missing" ? it.search : it.fragment });
        }
      }
      if (!found.length && !miss.length) {
        setParseError("Не нашёл в тексте еды. Напишите, например: «200 г курицы, 80 г риса, банан».");
        return;
      }
      setRows((r) => [...r, ...found]);
      setMissing((m) => [...m, ...miss]);
      setText("");
      setTabState("base");
    } catch (e) {
      setParseError((e as Error).message);
    } finally {
      setParsing(false);
    }
  }

  function pick(p: Product) {
    setRows((r) => [...r, { key: crypto.randomUUID(), product: p, grams: "", state: "basis", yieldStr: "" }]);
    setQ("");
  }

  const computed = rows.map((r) => {
    const g = Number(r.grams.replace(",", "."));
    const y = r.yieldStr ? Number(r.yieldStr.replace(",", ".")) : null;
    if (!(g > 0)) return { basis: null, n: null, error: null as string | null };
    return computeRow(r.product, g, r.state, y && y > 0 ? y : null);
  });
  const total = computed.reduce(
    (t, c) => ({ kcal: t.kcal + (c.n?.kcal ?? 0), protein: t.protein + (c.n?.protein ?? 0), fat: t.fat + (c.n?.fat ?? 0), carbs: t.carbs + (c.n?.carbs ?? 0) }),
    { kcal: 0, protein: 0, fat: 0, carbs: 0 },
  );
  const rowsValid = rows.length > 0 && computed.every((c) => c.basis != null);

  const mNum = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));
  const manualGrams = mNum(manual.grams);
  const manualValid = manual.name.trim().length > 0 && manualGrams != null && manualGrams > 0 &&
    [manual.kcal, manual.protein, manual.fat, manual.carbs].every((v) => v.trim() === "" || Number(v.replace(",", ".")) >= 0);

  async function save() {
    setBusy(true);
    try {
      const meal = await ensureMeal(date, kind);
      const base = meal.meal_items.length;
      let items: ItemInput[];
      if (tab === "base") {
        items = rows.map((r, i) => {
          const c = computed[i];
          return {
            meal_id: meal.id, product_id: r.product.id, name: r.product.name_pl, input_state: r.state,
            grams_input: round1(Number(r.grams.replace(",", "."))), grams_basis: round1(c.basis!),
            kcal_100: r.product.kcal, protein_100: r.product.protein, fat_100: r.product.fat, carbs_100: r.product.carbs,
            source: r.product.source, position: base + i,
          };
        });
      } else {
        // Ручной ввод: значения вводятся на 100 г; пустое поле = нет данных.
        items = [{
          meal_id: meal.id, product_id: null, name: manual.name.trim(), input_state: "basis",
          grams_input: round1(manualGrams!), grams_basis: round1(manualGrams!),
          kcal_100: mNum(manual.kcal), protein_100: mNum(manual.protein), fat_100: mNum(manual.fat), carbs_100: mNum(manual.carbs),
          source: "manual", position: base,
        }];
      }
      await addItems(items);
      bumpDiary();
      toast(`Добавлено в «${MEAL_KINDS[kind]}»`);
      onClose();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  const canSave = tab === "base" ? rowsValid : tab === "manual" ? manualValid : false;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Добавить еду"
      footer={
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1 text-sm">
            {tab === "base" && rows.length > 0 && (
              <p className="tabular truncate">
                <b>{fmt(total.kcal)} kcal</b> · Б {fmt(total.protein, 1)} · Ж {fmt(total.fat, 1)} · У {fmt(total.carbs, 1)}
              </p>
            )}
          </div>
          {tab === "base" && rowsValid && (
            <Button variant="ghost" onClick={() => setSavingDish(true)} title="Сохранить этот набор как блюдо">
              <ChefHat size={16} /> <span className="hidden sm:inline">Как блюдо</span>
            </Button>
          )}
          {tab === "text" ? (
            rows.length > 0 && <Button size="lg" onClick={() => setTab("base")}>К разобранному ({rows.length})</Button>
          ) : (
            <Button variant="primary" size="lg" disabled={!canSave || busy} onClick={save}>
              {busy ? "Сохраняю…" : "Сохранить"}
            </Button>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-4 gap-1 rounded-xl bg-surface-2 p-1" role="radiogroup" aria-label="Приём пищи">
          {MEAL_ORDER.map((k) => (
            <button
              key={k}
              role="radio"
              aria-checked={kind === k}
              onClick={() => setKind(k)}
              className={cx("h-9 rounded-lg text-sm", kind === k ? "bg-surface font-medium shadow-sm" : "text-muted")}
            >
              {MEAL_KINDS[k]}
            </button>
          ))}
        </div>

        <div className="flex gap-4 border-b border-border text-sm">
          {(["text", "base", "manual"] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={cx("-mb-px border-b-2 pb-2", tab === t ? "border-accent font-medium" : "border-transparent text-muted")}>
              {{ text: "Текстом", base: rows.length ? `Из базы (${rows.length})` : "Из базы", manual: "Вручную" }[t]}
            </button>
          ))}
        </div>

        {tab === "text" ? (
          <div className="flex flex-col gap-3">
            <Field label="Что вы съели" error={parseError} hint="Можно с граммами или без. Если вес не указан, подставлю обычную порцию и помечу её. КБЖУ считается по вашей базе продуктов, перед сохранением всё можно поправить.">
              {(id) => (
                <Textarea
                  id={id}
                  rows={6}
                  autoFocus
                  value={text}
                  maxLength={2000}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) parse(); }}
                  placeholder="np. 200 г варёного риса, куриная грудка 150 г, 2 яйца, банан"
                />
              )}
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" size="lg" disabled={!text.trim() || parsing} onClick={parse}>
                <Sparkles size={16} /> {parsing ? "Разбираю…" : "Разобрать"}
              </Button>
              <Button size="lg" onClick={() => setTab("base")}>Добавить вручную</Button>
            </div>
            {rows.length > 0 && <p className="text-xs text-muted">Уже разобрано: {rows.length}. Новые позиции добавятся к ним.</p>}
          </div>
        ) : tab === "base" ? (
          <>
            {missing.length > 0 && (
              <div className="flex flex-col gap-2 rounded-2xl border border-danger/40 bg-danger/5 p-3">
                <p className="text-xs font-medium text-danger">Нет в базе, в дневник не попадёт:</p>
                {missing.map((m) => (
                  <div key={m.key} className="flex items-center gap-2">
                    <p className="min-w-0 flex-1 truncate text-sm">«{m.fragment}»</p>
                    <Button size="sm" variant="ghost" onClick={() => setQ(m.search)}>Найти</Button>
                    <Button size="sm" variant="ghost" onClick={() => setCreating(m.key)}>Создать</Button>
                    <IconButton label="Убрать" onClick={() => setMissing((ms) => ms.filter((x) => x.key !== m.key))}><Trash2 size={15} /></IconButton>
                  </div>
                ))}
              </div>
            )}
            {rows.map((r, i) => (
              <RowEditor
                key={r.key}
                row={r}
                result={computed[i]}
                onChange={(patch) => setRows((rs) => rs.map((x) => (x.key === r.key ? { ...x, ...patch } : x)))}
                onRemove={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
                autoFocus={i === rows.length - 1}
              />
            ))}

            <div className="relative">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <Input placeholder={rows.length ? "Добавить ещё продукт…" : "Найти продукт…"} value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
            </div>

            {dishList.length > 0 && (
              <div>
                <p className="px-1 pb-1 text-xs text-muted">Блюда — граммы можно поправить после выбора</p>
                <div className="flex flex-col gap-1.5">
                  {dishList.map((d) => {
                    const t = dishTotals(d, byId);
                    return (
                      <button key={d.id} onClick={() => pickDish(d)} className="flex items-center gap-3 rounded-xl border border-border px-3 py-2 text-left hover:bg-surface-2">
                        <ChefHat size={16} className="shrink-0 text-accent" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{d.name}</span>
                          <span className="tabular block text-xs text-muted">Б {fmt(t.protein)} · Ж {fmt(t.fat)} · У {fmt(t.carbs)} · {fmt(t.grams)} г</span>
                        </span>
                        <span className="tabular shrink-0 text-sm font-medium">{fmt(t.kcal)} kcal</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {products.length === 0 ? (
              <p className="text-sm text-muted">
                База продуктов пуста. Загрузите справочник в разделе «Продукты», найдите товар в Open Food Facts или запишите еду во вкладке «Вручную».
              </p>
            ) : (
              <ul className="-mx-1 flex flex-col">
                {!q && <li className="px-1 pb-1 text-xs text-muted">{recent.length ? "Продукты: избранное и недавние" : "Продукты"}</li>}
                {list.map((p) => (
                  <li key={p.id}>
                    <button onClick={() => pick(p)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-surface-2">
                      {p.favorite && <Star size={14} className="shrink-0 fill-warn text-warn" />}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{p.name_pl}</span>
                        <span className="block truncate text-xs text-muted">
                          {[p.brand, CATEGORIES[p.category], `на 100 г (${BASIS[p.nutrition_basis]})`].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <span className="tabular shrink-0 text-sm text-muted">{fmt(p.kcal)} kcal</span>
                    </button>
                  </li>
                ))}
                {q && list.length === 0 && <li className="px-2 py-3 text-sm text-muted">Ничего не найдено.</li>}
              </ul>
            )}
          </>
        ) : (
          <div className="flex flex-col gap-3">
            <Field label="Название">{(id) => <Input id={id} value={manual.name} onChange={(e) => setManual({ ...manual, name: e.target.value })} placeholder="np. Kanapka z serem" />}</Field>
            <Field label="Съедено, г">{(id) => <Input id={id} inputMode="decimal" value={manual.grams} onChange={(e) => setManual({ ...manual, grams: e.target.value })} />}</Field>
            <p className="text-xs text-muted">Значения на 100 г. Если чего-то не знаете — оставьте пустым: в итогах это будет помечено как неполные данные, а не ноль.</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(["kcal", "protein", "fat", "carbs"] as const).map((k) => (
                <Field key={k} label={{ kcal: "Kcal", protein: "Białko, г", fat: "Tłuszcz, г", carbs: "Węglowodany, г" }[k]}>
                  {(id) => <Input id={id} inputMode="decimal" value={manual[k]} onChange={(e) => setManual({ ...manual, [k]: e.target.value })} />}
                </Field>
              ))}
            </div>
          </div>
        )}
      </div>
      {creating && (
        <ProductSheet
          product={null}
          prefill={{ name_pl: missing.find((m) => m.key === creating)?.search ?? "" }}
          onClose={() => setCreating(null)}
          onSaved={(p) => {
            const m = missing.find((x) => x.key === creating);
            setMissing((ms) => ms.filter((x) => x.key !== creating));
            setRows((r) => [...r, { key: crypto.randomUUID(), product: p, grams: "", state: "basis", yieldStr: "", fragment: m?.fragment }]);
          }}
        />
      )}
      {savingDish && (
        <DishSheet
          dish={null}
          defaultKind={kind}
          initialItems={rows.map((r, i) => ({ product_id: r.product.id, grams: round1(computed[i].basis ?? Number(r.grams.replace(",", "."))) }))}
          onClose={() => setSavingDish(false)}
        />
      )}
    </Sheet>
  );
}

function RowEditor({ row, result, onChange, onRemove, autoFocus }: {
  row: Row;
  result: ReturnType<typeof computeRow> | { basis: null; n: null; error: string | null };
  onChange: (p: Partial<Row>) => void;
  onRemove: () => void;
  autoFocus: boolean;
}) {
  const p = row.product;
  const cookable = canWeighCooked(p);
  const needYield = row.state === "cooked" && !p.cooked_yield;
  const [rawG, setRawG] = useState("");
  const [cookedG, setCookedG] = useState("");

  function applyWeights(r: string, c: string) {
    setRawG(r);
    setCookedG(c);
    const rn = Number(r.replace(",", ".")), cn = Number(c.replace(",", "."));
    if (rn > 0 && cn > 0) onChange({ yieldStr: String(Math.round(yieldFromWeights(rn, cn) * 100) / 100) });
  }

  return (
    <div className="rounded-2xl border border-border p-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{p.name_pl}</p>
          {row.fragment && <p className="truncate text-xs text-muted">из текста: «{row.fragment}»</p>}
          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
            <SourceBadge source={p.source} /> КБЖУ на 100 г, {BASIS[p.nutrition_basis]}
          </div>
        </div>
        <IconButton label="Убрать" onClick={onRemove}><Trash2 size={16} /></IconButton>
      </div>
      <div className="mt-3 flex items-end gap-2">
        <div className="w-28">
          <Field label="Граммы">
            {(id) => (
              <Input
                id={id}
                inputMode="decimal"
                autoFocus={autoFocus && !row.fragment}
                value={row.grams}
                onChange={(e) => onChange({ grams: e.target.value, guessed: false })}
                placeholder="0"
                className={row.guessed ? "border-warn ring-2 ring-warn/20" : undefined}
              />
            )}
          </Field>
        </div>
        {cookable && (
          <div className="flex h-11 flex-1 rounded-xl bg-surface-2 p-1 text-sm">
            {(["basis", "cooked"] as const).map((s) => (
              <button key={s} onClick={() => onChange({ state: s })} className={cx("flex-1 rounded-lg", row.state === s ? "bg-surface font-medium shadow-sm" : "text-muted")}>
                {s === "basis" ? (p.nutrition_basis === "dry" ? "Сухой" : "Сырой") : "Готовый"}
              </button>
            ))}
          </div>
        )}
      </div>
      {row.guessed && <p className="mt-2 text-xs text-warn">Граммы угаданы, проверьте вес.</p>}
      {needYield && (
        <div className="mt-3 rounded-xl bg-surface-2 p-3 text-xs">
          <p className="mb-2 text-muted">
            Чтобы не посчитать КБЖУ дважды, нужен привар: сколько было {p.nutrition_basis === "dry" ? "сухого" : "сырого"} и сколько получилось готового. Можно один раз указать коэффициент в карточке продукта.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Input inputMode="decimal" placeholder={p.nutrition_basis === "dry" ? "Сухой, г" : "Сырой, г"} value={rawG} onChange={(e) => applyWeights(e.target.value, cookedG)} />
            <Input inputMode="decimal" placeholder="Готовый, г" value={cookedG} onChange={(e) => applyWeights(rawG, e.target.value)} />
          </div>
        </div>
      )}
      {result.error && row.grams && !needYield && <p className="mt-2 text-xs text-danger">{result.error}</p>}
      {result.n && (
        <p className="tabular mt-2 text-xs text-muted">
          {row.state === "cooked" && result.basis != null && <>= {fmt(result.basis)} г {p.nutrition_basis === "dry" ? "сухого" : "сырого"} · </>}
          <b className="text-text">{fmt(result.n.kcal)} kcal</b> · Б {fmt(result.n.protein, 1)} · Ж {fmt(result.n.fat, 1)} · У {fmt(result.n.carbs, 1)}
        </p>
      )}
    </div>
  );
}
