"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { AddFoodSheet, kindByTime } from "@/components/add-food-sheet";
import { useApp } from "@/components/app-provider";
import { CopyYesterdayButton, DateSwitcher, groupMeals, MealCard, useDayMeals } from "@/components/day";
import { MacroSummary } from "@/components/macro-rings";
import { Button, Card, fmt } from "@/components/ui";
import { greeting } from "@/lib/dates";
import { MEAL_KINDS } from "@/lib/labels";
import { pct, sumItems } from "@/lib/nutrition";
import type { MealKind } from "@/lib/types";

export default function Dashboard() {
  const { settings, date } = useApp();
  const { meals, totals, reload } = useDayMeals(date);
  const [adding, setAdding] = useState<MealKind | null>(null);
  const groups = useMemo(() => groupMeals(meals ?? []), [meals]);
  const done = pct(totals.kcal, settings.kcal_goal);
  const recent = useMemo(
    () => (meals ?? []).flatMap((m) => m.meal_items).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5),
    [meals],
  );

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold md:text-2xl">{greeting(settings.display_name)}</h1>
          <p className="text-sm text-muted">Цель — набор массы · {settings.kcal_goal} kcal</p>
        </div>
        <div className="flex items-center gap-2">
          <DateSwitcher />
          <div className="hidden md:block">
            <Button variant="primary" onClick={() => setAdding(kindByTime())}><Plus size={18} /> Добавить</Button>
          </div>
        </div>
      </header>

      <Card className="p-5">
        {meals == null ? <div className="h-40 animate-pulse rounded-xl bg-surface-2" /> : <MacroSummary totals={totals} settings={settings} />}
        <div className="mt-5 flex items-center gap-3 border-t border-border pt-4">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--ring-track)]">
            <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${Math.min(done, 100)}%` }} />
          </div>
          <span className="tabular text-sm text-muted">Дневная норма: {done}%</span>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Приёмы пищи</h2>
            <CopyYesterdayButton onDone={reload} hasMeals={(meals ?? []).some((m) => m.meal_items.length)} />
          </div>
          {meals != null &&
            groups.map(({ kind, meals: ms }) =>
              ms.length ? (
                ms.map((m) => <MealCard key={m.id} meal={m} onChanged={reload} compact />)
              ) : (
                <button
                  key={kind}
                  onClick={() => setAdding(kind)}
                  className="flex items-center justify-between rounded-2xl border border-dashed border-border px-4 py-3.5 text-left text-sm hover:bg-surface"
                >
                  <span className="font-medium">{MEAL_KINDS[kind]}</span>
                  <span className="flex items-center gap-1 text-accent"><Plus size={16} /> Добавить</span>
                </button>
              ),
            )}
          <Link href="/diary" className="text-center text-sm text-accent hover:underline">Редактировать в дневнике →</Link>
        </section>

        <aside className="flex flex-col gap-4">
          <Card>
            <h2 className="mb-2 font-semibold">Последние добавленные</h2>
            {recent.length ? (
              <ul className="flex flex-col gap-2">
                {recent.map((it) => {
                  const t = sumItems([it]);
                  return (
                    <li key={it.id} className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate">{it.name}</span>
                      <span className="tabular shrink-0 text-muted">{fmt(it.grams_input)} г · {fmt(t.kcal)} kcal</span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-muted">За этот день записей пока нет.</p>
            )}
          </Card>
        </aside>
      </div>

      <AddFoodSheet open={adding != null} onClose={() => setAdding(null)} date={date} defaultKind={adding ?? undefined} />
    </div>
  );
}
