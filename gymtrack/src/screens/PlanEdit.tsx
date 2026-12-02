import { ArrowDown, ArrowUp, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { ExercisePicker } from "@/components/ExercisePicker";
import { Button, Card, Field, NumInput, Page, confirmAction, inputCls, useToast } from "@/components/ui";
import { db, uid } from "@/lib/db";
import { useExerciseMap, useTemplates } from "@/lib/hooks";
import type { PlanItem, WorkoutTemplate } from "@/lib/types";

const REST_PRESETS = [60, 90, 120, 150, 180];

export default function PlanEdit() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const t = useTemplates().find((x) => x.id === id);
  const ex = useExerciseMap();
  const [picker, setPicker] = useState<null | { mode: "add" } | { mode: "replace" | "alt"; itemId: string }>(null);
  if (!t) return <Page back title="План" ><p className="text-muted">Загрузка…</p></Page>;

  const save = (fn: (t: WorkoutTemplate) => void) => {
    const copy: WorkoutTemplate = structuredClone(t);
    fn(copy);
    copy.updatedAt = Date.now();
    return db.templates.put(copy);
  };
  const upd = (itemId: string, patch: Partial<PlanItem>) => save((c) => { const i = c.items.find((x) => x.id === itemId); if (i) Object.assign(i, patch); });
  const move = (idx: number, d: -1 | 1) => save((c) => { const j = idx + d; if (j < 0 || j >= c.items.length) return; [c.items[idx], c.items[j]] = [c.items[j], c.items[idx]]; });

  return (
    <Page back="/plan" title={`Тренировка ${t.id}`} subtitle="Изменения сохраняются сразу">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Название"><input className={inputCls} defaultValue={t.title} onBlur={(e) => save((c) => { c.title = e.target.value.trim() || c.title; })} /></Field>
        <Field label="Фокус"><input className={inputCls} defaultValue={t.focus} onBlur={(e) => save((c) => { c.focus = e.target.value.trim(); })} /></Field>
      </div>

      <div className="mt-4 space-y-3">
        {t.items.map((it, idx) => (
          <Card key={it.id} className="space-y-3">
            <div className="flex items-start gap-2">
              <span className="pt-1 text-sm font-bold text-dim">{idx + 1}</span>
              <button onClick={() => setPicker({ mode: "replace", itemId: it.id })} className="min-w-0 flex-1 text-left">
                <div className="font-semibold leading-snug">{ex.get(it.exerciseId)?.name ?? it.exerciseId}</div>
                <div className="text-xs text-lime">Заменить упражнение</div>
              </button>
              <button aria-label="Выше" onClick={() => move(idx, -1)} disabled={idx === 0} className="grid size-8 place-items-center rounded-lg bg-surface-2 disabled:opacity-30"><ArrowUp size={14} /></button>
              <button aria-label="Ниже" onClick={() => move(idx, 1)} disabled={idx === t.items.length - 1} className="grid size-8 place-items-center rounded-lg bg-surface-2 disabled:opacity-30"><ArrowDown size={14} /></button>
              <button aria-label="Удалить" onClick={() => confirmAction("Удалить упражнение из плана?") && save((c) => { c.items = c.items.filter((x) => x.id !== it.id); })} className="grid size-8 place-items-center rounded-lg bg-danger/15 text-danger"><Trash2 size={14} /></button>
            </div>
            <div className="grid grid-cols-4 gap-2">
              <Field label="Подходы"><NumInput inputMode="numeric" value={it.sets} onChange={(v) => v && v > 0 && upd(it.id, { sets: Math.min(10, Math.round(v)) })} /></Field>
              <Field label="Повт. от"><NumInput inputMode="numeric" value={it.repMin} onChange={(v) => v && upd(it.id, { repMin: Math.round(v), repMax: Math.max(it.repMax, Math.round(v)) })} /></Field>
              <Field label="до"><NumInput inputMode="numeric" value={it.repMax} onChange={(v) => v && upd(it.id, { repMax: Math.round(v) })} /></Field>
              <Field label="RIR"><input className={inputCls} defaultValue={it.rir} onBlur={(e) => upd(it.id, { rir: e.target.value.trim() || "2" })} /></Field>
            </div>
            <div>
              <div className="mb-1 text-xs font-medium text-muted">Отдых, сек</div>
              <div className="flex gap-1.5">
                {REST_PRESETS.map((s) => (
                  <button key={s} onClick={() => upd(it.id, { restSec: s })} className={`h-9 flex-1 rounded-lg text-sm font-semibold ${it.restSec === s ? "bg-lime text-black" : "bg-surface-2 text-muted"}`}>{s}</button>
                ))}
                <NumInput inputMode="numeric" aria-label="Своё время отдыха" className="h-9 w-16 text-center" value={it.restSec} onChange={(v) => v && upd(it.id, { restSec: Math.round(v) })} />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-muted"><input type="checkbox" checked={!!it.perSide} onChange={(e) => upd(it.id, { perSide: e.target.checked })} className="size-4 accent-[var(--color-lime)]" />Повторения на каждую сторону</label>
            <div>
              <div className="mb-1 text-xs font-medium text-muted">Альтернативы</div>
              <div className="flex flex-wrap gap-1.5">
                {it.alternatives.map((a) => (
                  <span key={a} className="inline-flex items-center gap-1 rounded-full bg-surface-2 py-1 pl-3 pr-1 text-xs font-semibold">
                    {ex.get(a)?.name ?? a}
                    <button aria-label="Убрать" onClick={() => upd(it.id, { alternatives: it.alternatives.filter((x) => x !== a) })} className="grid size-5 place-items-center rounded-full bg-surface-3"><X size={10} /></button>
                  </span>
                ))}
                <button onClick={() => setPicker({ mode: "alt", itemId: it.id })} className="rounded-full bg-lime/10 px-3 py-1 text-xs font-semibold text-lime">+ альтернатива</button>
              </div>
            </div>
            <div className="grid grid-cols-[1fr_2fr] gap-2">
              <Field label="Старт. вес, кг"><NumInput value={it.startWeight ?? null} placeholder="—" onChange={(v) => upd(it.id, { startWeight: v ?? undefined })} /></Field>
              <Field label="Заметка"><input className={inputCls} defaultValue={it.note ?? ""} placeholder="Например: пауза 1 с внизу" onBlur={(e) => upd(it.id, { note: e.target.value.trim() || undefined })} /></Field>
            </div>
          </Card>
        ))}
      </div>
      <Button className="mt-4 w-full" onClick={() => setPicker({ mode: "add" })}><Plus size={18} />Добавить упражнение</Button>
      <Button variant="danger" className="mt-3 w-full" onClick={async () => {
        if (!confirmAction(`Удалить тренировку ${t.id} из плана? История прошлых тренировок сохранится.`)) return;
        await db.templates.delete(t.id);
        nav("/plan", { replace: true });
      }}><Trash2 size={16} />Удалить тренировку {t.id} из цикла</Button>

      <ExercisePicker
        open={!!picker}
        onClose={() => setPicker(null)}
        onPick={async (e) => {
          if (!picker) return;
          if (picker.mode === "add") {
            await save((c) => { c.items.push({ id: uid(), exerciseId: e.id, sets: 3, repMin: 8, repMax: 12, rir: "2", restSec: 90, alternatives: [] }); });
          } else if (picker.mode === "replace") {
            const cur = t.items.find((x) => x.id === picker.itemId);
            await upd(picker.itemId, { exerciseId: e.id, alternatives: (cur?.alternatives ?? []).filter((a) => a !== e.id).concat(cur && cur.exerciseId !== e.id ? [cur.exerciseId] : []) });
          } else {
            const cur = t.items.find((x) => x.id === picker.itemId);
            if (cur && !cur.alternatives.includes(e.id) && cur.exerciseId !== e.id) await upd(picker.itemId, { alternatives: [...cur.alternatives, e.id] });
          }
          toast("Сохранено");
          setPicker(null);
        }}
      />
    </Page>
  );
}
