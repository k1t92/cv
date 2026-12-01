import { useState } from "react";
import { plates, fmtKg } from "@/lib/logic";
import { useSettings } from "@/lib/hooks";
import { NumInput, Sheet, Field, cx } from "./ui";

const COLORS: Record<string, string> = { "25": "#ff4d4d", "20": "#3d8bff", "15": "#ffd23d", "10": "#4ddc6b", "5": "#f5f5f7", "2.5": "#ff4d4d", "1.25": "#a0a0a8" };

export function PlateCalcSheet({ open, onClose, initial }: { open: boolean; onClose: () => void; initial?: number | null }) {
  const s = useSettings();
  const [target, setTarget] = useState<number | null>(initial ?? 60);
  const [bar, setBar] = useState<number | null>(s.barWeight);
  const r = plates(target ?? 0, bar ?? 0, s.plates);
  return (
    <Sheet open={open} onClose={onClose} title="Калькулятор блинов">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Вес штанги, кг"><NumInput value={target} onChange={setTarget} /></Field>
        <Field label="Гриф, кг"><NumInput value={bar} onChange={setBar} /></Field>
      </div>
      <div className="mt-5 flex h-36 items-center justify-center rounded-2xl bg-surface-2 px-3">
        <div className="h-3 w-10 rounded-l bg-zinc-500" />
        <div className="flex items-center gap-[3px]">
          {r.perSide.map((p, i) => {
            const h = 40 + Math.min(1, p / 25) * 80;
            return <div key={i} className="grid w-5 place-items-center rounded-[3px] text-[9px] font-bold text-black" style={{ height: h, background: COLORS[String(p)] ?? "#888" }}><span className="-rotate-90 whitespace-nowrap">{p}</span></div>;
          })}
        </div>
        <div className="h-5 w-3 rounded-r bg-zinc-500" />
      </div>
      <div className="mt-4 text-center">
        <div className="text-xs uppercase tracking-wider text-muted">На каждую сторону</div>
        <div className="mt-1 text-2xl font-bold">{r.perSide.length ? r.perSide.join(" + ") : "—"}</div>
        <div className={cx("mt-1 text-sm", r.remainder ? "text-warn" : "text-muted")}>
          {r.remainder ? `Точно не собрать: получится ${fmtKg(r.achieved)} (не хватает ${fmtKg(r.remainder)})` : `Итого ${fmtKg(r.achieved)}`}
        </div>
      </div>
      <p className="mt-4 text-center text-xs text-dim">Набор блинов и вес грифа меняются в настройках.</p>
    </Sheet>
  );
}
