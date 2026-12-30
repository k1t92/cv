"use client";

import type { Settings, Totals } from "@/lib/types";
import { pct } from "@/lib/nutrition";
import { cx, fmt } from "./ui";

function Ring({ value, goal, color, size, stroke, children }: { value: number; goal: number; color: string; size: number; stroke: number; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const frac = goal > 0 ? Math.min(value / goal, 1) : 0;
  const over = goal > 0 && value > goal * 1.05;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--ring-track)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={over ? "var(--warn)" : color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - frac)} style={{ transition: "stroke-dashoffset .5s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

const MACROS = [
  { key: "protein", label: "Белки", goal: "protein_goal", color: "var(--protein)" },
  { key: "fat", label: "Жиры", goal: "fat_goal", color: "var(--fat)" },
  { key: "carbs", label: "Углеводы", goal: "carbs_goal", color: "var(--carbs)" },
] as const;

export function MacroSummary({ totals, settings }: { totals: Totals; settings: Settings }) {
  const left = settings.kcal_goal - totals.kcal;
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-8">
      <div className="flex items-center gap-5">
        <Ring value={totals.kcal} goal={settings.kcal_goal} color="var(--kcal)" size={148} stroke={14}>
          <span className="tabular text-3xl font-semibold leading-none">{fmt(totals.kcal)}</span>
          <span className="tabular mt-1 text-xs text-muted">из {fmt(settings.kcal_goal)} kcal</span>
        </Ring>
        <div className="sm:hidden">
          <Remaining left={left} />
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-4">
        <div className="hidden sm:block"><Remaining left={left} /></div>
        {MACROS.map((m) => {
          const v = totals[m.key];
          const g = settings[m.goal];
          const p = pct(v, g);
          return (
            <div key={m.key}>
              <div className="mb-1.5 flex items-baseline justify-between text-sm">
                <span className="font-medium">{m.label}</span>
                <span className="tabular text-muted">
                  <b className="font-semibold text-text">{fmt(v)}</b> / {g} g
                  <span className="ml-2 text-xs">{v <= g ? `осталось ${fmt(g - v)}` : `+${fmt(v - g)}`}</span>
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[var(--ring-track)]">
                <div className={cx("h-full rounded-full transition-[width] duration-500")} style={{ width: `${Math.min(p, 100)}%`, background: p > 105 ? "var(--warn)" : m.color }} />
              </div>
            </div>
          );
        })}
        {totals.incomplete && (
          <p className="text-xs text-warn">У части продуктов не хватает значений — реальные цифры могут быть выше.</p>
        )}
      </div>
    </div>
  );
}

function Remaining({ left }: { left: number }) {
  return left >= 0 ? (
    <div>
      <p className="text-xs text-muted">Осталось на сегодня</p>
      <p className="tabular text-2xl font-semibold">{fmt(left)} <span className="text-base font-normal text-muted">kcal</span></p>
    </div>
  ) : (
    <div>
      <p className="text-xs text-muted">Сверх цели</p>
      <p className="tabular text-2xl font-semibold text-warn">+{fmt(-left)} <span className="text-base font-normal text-muted">kcal</span></p>
    </div>
  );
}
