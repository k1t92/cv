import { Plus, Search, Star } from "lucide-react";
import { useMemo, useState } from "react";
import { EQUIPMENT_RU, MUSCLE_RU } from "@/data/exercises";
import { useExercises } from "@/lib/hooks";
import type { Exercise } from "@/lib/types";
import { Sheet, inputCls, cx } from "./ui";
import { CustomExerciseSheet } from "./CustomExercise";

export function ExercisePicker({ open, onClose, onPick, title = "Выбери упражнение", highlight }: { open: boolean; onClose: () => void; onPick: (e: Exercise) => void; title?: string; highlight?: string[] }) {
  const all = useExercises();
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const hl = new Set(highlight ?? []);
    return all
      .filter((e) => !s || e.name.toLowerCase().includes(s) || e.nameEn.toLowerCase().includes(s) || e.primary.some((m) => MUSCLE_RU[m]?.toLowerCase().includes(s)))
      .sort((a, b) => Number(hl.has(b.id)) - Number(hl.has(a.id)) || Number(!!b.favorite) - Number(!!a.favorite) || a.name.localeCompare(b.name, "ru"));
  }, [all, q, highlight]);
  const hl = new Set(highlight ?? []);
  return (
    <>
      <Sheet open={open && !creating} onClose={onClose} title={title}>
        <div className="relative mb-3">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-dim" />
          <input autoFocus={false} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск: название или мышца" className={cx(inputCls, "pl-9")} />
        </div>
        <button onClick={() => setCreating(true)} className="mb-2 flex w-full items-center gap-3 rounded-xl bg-lime/10 p-3 text-left font-semibold text-lime"><Plus size={18} />Создать своё упражнение</button>
        <ul className="divide-y divide-line">
          {list.map((e) => (
            <li key={e.id}>
              <button onClick={() => onPick(e)} className="flex w-full items-center gap-3 py-3 text-left active:opacity-60">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 font-semibold">{e.favorite && <Star size={12} className="fill-lime text-lime" />}{e.name}{hl.has(e.id) && <span className="rounded bg-lime/15 px-1.5 text-[10px] font-bold text-lime">АЛЬТ.</span>}</div>
                  <div className="truncate text-xs text-muted">{EQUIPMENT_RU[e.equipment]} · {e.primary.map((m) => MUSCLE_RU[m]).join(", ")}</div>
                </div>
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
      <CustomExerciseSheet open={open && creating} onClose={() => setCreating(false)} onSaved={(e) => { setCreating(false); onPick(e); }} />
    </>
  );
}
