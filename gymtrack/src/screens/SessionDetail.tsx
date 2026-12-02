import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useLiveQuery } from "dexie-react-hooks";
import { ExercisePicker } from "@/components/ExercisePicker";
import { Button, Card, NumInput, Page, SectionTitle, Stat, confirmAction, cx, inputCls, useToast } from "@/components/ui";
import { db } from "@/lib/db";
import { useExerciseMap, useTemplates } from "@/lib/hooks";
import { durationMin, e1rm, exerciseVolume, fmtDuration, fmtNum, fmtTime, isWorking, sessionSetCount, sessionVolume } from "@/lib/logic";
import { blankSet, mutate } from "@/lib/session";
import { uid } from "@/lib/db";
import type { Session } from "@/lib/types";
import { NotesEditor } from "./Workout";

const toLocalInput = (ts: number) => { const d = new Date(ts); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

export default function SessionDetail() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const s = useLiveQuery(() => db.sessions.get(id), [id]);
  const ex = useExerciseMap();
  const templates = useTemplates();
  const [edit, setEdit] = useState(false);
  const [picker, setPicker] = useState(false);
  if (s === undefined) return null;
  if (!s) return <Page back title="Тренировка"><p className="text-muted">Не найдена.</p></Page>;
  const m = (fn: (x: Session) => void) => mutate(s.id, fn);
  const scale = (v?: number) => (v ? "●".repeat(v) + "○".repeat(5 - v) : "—");

  return (
    <Page back title={`Workout ${s.workoutId} · ${templates.find((t) => t.id === s.workoutId)?.title ?? ""}`}
      subtitle={new Date(s.startedAt).toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
      right={<button onClick={() => setEdit(!edit)} className={cx("flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold", edit ? "bg-lime text-black" : "bg-surface-2")}>{edit ? <><Check size={15} />Готово</> : <><Pencil size={14} />Изменить</>}</button>}>

      {edit ? (
        <Card className="grid grid-cols-2 gap-3">
          <label className="text-xs text-muted">Начало<input type="datetime-local" className={cx(inputCls, "mt-1")} defaultValue={toLocalInput(s.startedAt)} onBlur={(e) => { const t = new Date(e.target.value).getTime(); if (t) m((x) => { const dur = (x.endedAt ?? t) - x.startedAt; x.startedAt = t; x.endedAt = t + Math.max(0, dur); }); }} /></label>
          <label className="text-xs text-muted">Конец<input type="datetime-local" className={cx(inputCls, "mt-1")} defaultValue={toLocalInput(s.endedAt ?? s.startedAt)} onBlur={(e) => { const t = new Date(e.target.value).getTime(); if (t && t >= s.startedAt) m((x) => { x.endedAt = t; }); }} /></label>
          <label className="col-span-2 text-xs text-muted">Тип тренировки
            <select className={cx(inputCls, "mt-1")} value={s.workoutId} onChange={(e) => m((x) => { x.workoutId = e.target.value as Session["workoutId"]; })}>
              {[...new Set([...templates.map((t) => t.id), s.workoutId])].sort().map((w) => <option key={w} value={w}>{w} · {templates.find((t) => t.id === w)?.title ?? "удалена из плана"}</option>)}
            </select>
          </label>
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          <Stat label="Время" value={`${fmtTime(s.startedAt)}–${s.endedAt ? fmtTime(s.endedAt) : "…"}`} hint={fmtDuration(durationMin(s))} />
          <Stat label="Объём" value={`${fmtNum(sessionVolume(s))}`} hint="кг (вес × повт.)" accent />
          <Stat label="Подходы" value={sessionSetCount(s)} hint={`${s.exercises.length} упражнений`} />
          <Stat label="Самочувствие" value={<span className="text-base">{scale(s.notes.wellbeing)}</span>} hint={`энергия ${s.notes.energy ?? "—"} · сон ${s.notes.sleep ?? "—"} · устал. ${s.notes.fatigue ?? "—"}`} />
        </div>
      )}

      {s.exercises.map((l, li) => {
        const e = ex.get(l.exerciseId);
        return (
          <div key={l.id}>
            <SectionTitle right={!edit && <span className="text-xs text-dim tabular">{fmtNum(exerciseVolume(l))} кг</span>}>
              <button onClick={() => nav(`/exercises/${l.exerciseId}`)} className="text-left normal-case tracking-normal text-sm font-bold text-ink">{li + 1}. {e?.name ?? l.exerciseId}</button>
            </SectionTitle>
            <Card className="p-2">
              <div className="grid grid-cols-[28px_1fr_1fr_1fr_40px] gap-1.5 px-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-dim">
                <span className="text-center">#</span><span className="text-center">кг</span><span className="text-center">Повт</span><span className="text-center">{edit ? "RIR" : "RIR / 1ПМ"}</span><span />
              </div>
              {l.sets.map((x, i) => (
                <div key={x.id} className="grid grid-cols-[28px_1fr_1fr_1fr_40px] items-center gap-1.5 px-1 py-0.5">
                  <span className={cx("text-center text-sm font-bold", x.warmup ? "text-warn" : "text-muted")}>{x.warmup ? "W" : i + 1}</span>
                  {edit ? (
                    <>
                      <NumInput aria-label="Вес" value={x.weight} onChange={(v) => m((y) => { y.exercises[li].sets[i].weight = v; })} className="h-10 text-center" />
                      <NumInput aria-label="Повторения" inputMode="numeric" value={x.reps} onChange={(v) => m((y) => { y.exercises[li].sets[i].reps = v == null ? null : Math.round(v); })} className="h-10 text-center" />
                      <NumInput aria-label="RIR" inputMode="numeric" value={x.rir} onChange={(v) => m((y) => { y.exercises[li].sets[i].rir = v == null ? null : Math.round(v); })} className="h-10 text-center" />
                      <button aria-label="Удалить подход" onClick={() => m((y) => { y.exercises[li].sets.splice(i, 1); })} className="grid h-10 place-items-center rounded-lg text-danger"><X size={16} /></button>
                    </>
                  ) : (
                    <>
                      <span className="text-center font-semibold tabular">{x.weight ?? "—"}</span>
                      <span className="text-center font-semibold tabular">{x.reps ?? "—"}</span>
                      <span className="text-center text-sm text-muted tabular">{x.rir ?? "—"} / {isWorking(x) ? Math.round(e1rm(x.weight, x.reps)) : "—"}</span>
                      <span />
                    </>
                  )}
                </div>
              ))}
              {edit && (
                <div className="flex gap-2 p-1">
                  <Button size="sm" className="flex-1" onClick={() => m((y) => { const last = y.exercises[li].sets.at(-1); y.exercises[li].sets.push({ ...blankSet(last?.weight ?? null), reps: last?.reps ?? null, done: true, doneAt: Date.now() }); })}><Plus size={14} />Подход</Button>
                  <Button size="sm" variant="danger" onClick={() => confirmAction("Удалить упражнение из этой тренировки?") && m((y) => { y.exercises.splice(li, 1); })}><Trash2 size={14} /></Button>
                </div>
              )}
              {l.note && <p className="px-2 pb-1 pt-2 text-sm italic text-muted">{l.note}</p>}
            </Card>
          </div>
        );
      })}

      {edit && <Button className="mt-4 w-full" onClick={() => setPicker(true)}><Plus size={16} />Добавить упражнение</Button>}

      <SectionTitle>Самочувствие и заметки</SectionTitle>
      {edit ? <Card><NotesEditor notes={s.notes} onChange={(n) => m((x) => { x.notes = n; })} /></Card> : <Card><p className="whitespace-pre-wrap text-sm text-muted">{s.notes.text || "Заметок нет"}</p></Card>}

      {edit && (
        <Button variant="danger" className="mt-6 w-full" onClick={async () => { if (!confirmAction("Удалить тренировку навсегда?")) return; await db.sessions.delete(s.id); toast("Тренировка удалена"); nav("/history", { replace: true }); }}>
          <Trash2 size={16} />Удалить тренировку
        </Button>
      )}

      <ExercisePicker open={picker} onClose={() => setPicker(false)} onPick={async (e) => {
        await m((x) => { x.exercises.push({ id: uid(), exerciseId: e.id, target: { sets: 3, repMin: 8, repMax: 12, rir: "2", restSec: 90 }, sets: [{ ...blankSet(null), done: true }] }); });
        setPicker(false);
      }} />
    </Page>
  );
}
