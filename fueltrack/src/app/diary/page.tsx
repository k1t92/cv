"use client";

import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { AddFoodSheet, kindByTime } from "@/components/add-food-sheet";
import { useApp } from "@/components/app-provider";
import { CopyYesterdayButton, DateSwitcher, groupMeals, MealCard, useDayMeals } from "@/components/day";
import { Button, Card, Empty, fmt } from "@/components/ui";
import { MEAL_KINDS } from "@/lib/labels";
import type { MealKind } from "@/lib/types";

export default function DiaryPage() {
  const { settings, date } = useApp();
  const { meals, totals, reload } = useDayMeals(date);
  const [adding, setAdding] = useState<MealKind | null>(null);
  const groups = useMemo(() => groupMeals(meals ?? []), [meals]);

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold md:text-2xl">Дневник питания</h1>
        <DateSwitcher />
      </header>

      <Card className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Stat label="Kcal" value={totals.kcal} goal={settings.kcal_goal} />
        <Stat label="Białko" value={totals.protein} goal={settings.protein_goal} unit="g" />
        <Stat label="Tłuszcz" value={totals.fat} goal={settings.fat_goal} unit="g" />
        <Stat label="Węglowodany" value={totals.carbs} goal={settings.carbs_goal} unit="g" />
        <div className="col-span-2 sm:col-span-1">
          <p className="text-xs text-muted">Общий вес</p>
          <p className="tabular text-lg font-semibold">{fmt(totals.grams)} g</p>
        </div>
      </Card>
      {totals.incomplete && <p className="-mt-2 text-xs text-warn">* У части продуктов нет некоторых значений — итог может быть занижен.</p>}

      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => setAdding(kindByTime())}><Plus size={18} /> Добавить еду</Button>
        <CopyYesterdayButton onDone={reload} hasMeals={(meals ?? []).some((m) => m.meal_items.length)} />
      </div>

      {meals == null ? (
        <div className="h-40 animate-pulse rounded-2xl bg-surface" />
      ) : meals.length === 0 ? (
        <Empty title="Записей за этот день нет">Добавьте еду из базы продуктов или вручную.</Empty>
      ) : (
        groups.map(({ kind, meals: ms }) =>
          ms.length ? (
            <section key={kind} className="flex flex-col gap-2">
              <h2 className="text-sm font-medium text-muted">{MEAL_KINDS[kind]}</h2>
              {ms.map((m) => <MealCard key={m.id} meal={m} onChanged={reload} />)}
            </section>
          ) : null,
        )
      )}

      <AddFoodSheet open={adding != null} onClose={() => setAdding(null)} date={date} defaultKind={adding ?? undefined} />
    </div>
  );
}

function Stat({ label, value, goal, unit = "" }: { label: string; value: number; goal: number; unit?: string }) {
  return (
    <div>
      <p className="text-xs text-muted">{label}</p>
      <p className="tabular text-lg font-semibold">
        {fmt(value)} <span className="text-sm font-normal text-muted">/ {goal}{unit && ` ${unit}`}</span>
      </p>
    </div>
  );
}
