import { ArrowRightLeft, Calculator, Check, ChevronLeft, ChevronRight, Info, MoreHorizontal, Play, Plus, Trash2, TrendingUp, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { BodyMap } from "@/components/BodyMap";
import { ExercisePicker } from "@/components/ExercisePicker";
import { ExerciseMedia, hasPhoto } from "@/components/ExercisePhoto";
import { PlateCalcSheet } from "@/components/PlateCalc";
import { RestTimerBar, RestTimerSheet } from "@/components/RestTimer";
import { Badge, Button, Card, NumInput, Page, Sheet, confirmAction, cx, inputCls, useToast } from "@/components/ui";
import { MUSCLE_RU } from "@/data/exercises";
import { db } from "@/lib/db";
import { useActiveSession, useExerciseMap, useNow, useSessions, useSettings, useTemplates } from "@/lib/hooks";
import { exerciseHistory, fmtDate, fmtKg, inCalibration, nextWorkoutId, prsForSet, recommend, records, type ExerciseEntry, type Recommendation } from "@/lib/logic";
import { blankSet, finishSession, logFromPlan, mutate, startSession } from "@/lib/session";
import { runSystemTimer, startTimer, stopTimer, unlockAudio } from "@/lib/timer";
import { type ExerciseLog, type Session, type SessionNotes } from "@/lib/types";
import { fmtRest } from "./Plan";

export default function Workout() {
  const active = useActiveSession();
  if (active === undefined) return null;
  return active ? <Live s={active} /> : <StartPicker />;
}

function StartPicker() {
  const nav = useNavigate();
  const templates = useTemplates();
  const sessions = useSessions() ?? [];
  const next = nextWorkoutId(sessions, templates.map((t) => t.id));
  return (
    <Page title="Workout" subtitle="Выбери тренировку — по циклу следующая подсвечена">
      <div className="space-y-3">
        {templates.map((t) => {
          const id = t.id;
          const isNext = id === next;
          return (
            <Card key={id} onClick={async () => { await startSession(id, t); nav("/workout"); }} className={cx("flex items-center gap-4", isNext && "ring-lime/50")}>
              <div className={cx("grid size-14 place-items-center rounded-2xl text-2xl font-black", isNext ? "bg-lime text-black" : "bg-surface-3")}>{id}</div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 font-bold">{t.title}{isNext && <Badge tone="lime">по циклу</Badge>}</div>
                <div className="truncate text-sm text-muted">{t.focus} · {t.items.length} упражнений</div>
              </div>
              <Play size={20} className={isNext ? "text-lime" : "text-dim"} />
            </Card>
          );
        })}
      </div>
    </Page>
  );
}

function Live({ s }: { s: Session }) {
  const nav = useNavigate();
  const toast = useToast();
  const now = useNow(1000);
  const sessions = useSessions() ?? [];
  const ex = useExerciseMap();
  const templates = useTemplates();
  const settings = useSettings();
  const [timerOpen, setTimerOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [picker, setPicker] = useState<null | "add" | "replace">(null);
  const [techOpen, setTechOpen] = useState(false);
  const [plateOpen, setPlateOpen] = useState(false);
  const [setMenu, setSetMenu] = useState<string | null>(null);

  const idx = Math.min(s.currentIndex, Math.max(0, s.exercises.length - 1));
  const log = s.exercises[idx];
  const e = log ? ex.get(log.exerciseId) : undefined;
  const calibrating = inCalibration(settings, sessions);
  const history = useMemo(() => (log ? exerciseHistory(sessions, log.exerciseId, s.startedAt) : []), [sessions, log, s.startedAt]);
  const rec = log && e ? recommend(history, log.target, e.increment, calibrating) : null;
  const prev = history[0];
  const template = templates.find((t) => t.id === s.workoutId);
  const planItem = template?.items.find((i) => i.id === log?.planItemId);
  const elapsed = Math.max(0, Math.floor((now - s.startedAt) / 1000));
  const m = (fn: (x: Session) => void) => mutate(s.id, fn);
  const mLog = (fn: (l: ExerciseLog) => void) => m((x) => { const l = x.exercises.find((y) => y.id === log.id); if (l) fn(l); });
  const go = (i: number) => m((x) => { x.currentIndex = Math.max(0, Math.min(x.exercises.length - 1, i)); });

  async function toggleDone(setId: string, i: number) {
    unlockAudio();
    const set = log.sets.find((x) => x.id === setId)!;
    if (set.done) { await mLog((l) => { const y = l.sets.find((z) => z.id === setId)!; y.done = false; y.doneAt = undefined; }); return; }
    const p = prev?.log.sets.filter((z) => z.done && !z.warmup)[i];
    const weight = set.weight ?? p?.weight ?? null;
    const reps = set.reps ?? p?.reps ?? null;
    if (weight == null) return toast("Введи вес (0 — для веса тела)", "error");
    if (reps == null) return toast("Введи количество повторений", "error");
    // рекорды: история + уже сделанные подходы этой тренировки
    const ownSets = log.sets.filter((z) => z.done && !z.warmup && z.weight != null && z.reps != null && z.id !== setId) as ExerciseEntry["sets"];
    const base: ExerciseEntry[] = ownSets.length ? [...history, { sessionId: s.id, date: s.startedAt, log, sets: ownSets, topWeight: 0, bestE1rm: 0, volume: 0, totalReps: 0 }] : history;
    const prs = set.warmup ? [] : prsForSet(records(base), weight, reps);
    await mLog((l) => { const y = l.sets.find((z) => z.id === setId)!; Object.assign(y, { weight, reps, done: true, doneAt: Date.now() }); });
    if (prs.length) toast(`🏆 Новый рекорд: ${prs.join(", ")}`, "pr");
    startTimer(log.target.restSec, `${e?.name ?? ""} · подход ${i + 1}`);
    if (settings.systemTimer) runSystemTimer(log.target.restSec, settings.shortcutName);
  }

  function applyIncrease(r: Recommendation) {
    if (r.suggestedWeight == null) return;
    void mLog((l) => l.sets.forEach((y) => { if (!y.done && !y.warmup) y.weight = r.suggestedWeight!; }));
    toast(`Вес ${fmtKg(r.suggestedWeight)} подставлен`);
  }

  if (!log) {
    return (
      <Page title={`Workout ${s.workoutId}`}>
        <Card><p className="text-muted">В тренировке нет упражнений.</p><Button className="mt-3 w-full" onClick={() => setPicker("add")}><Plus size={16} />Добавить упражнение</Button></Card>
        <ExercisePicker open={picker === "add"} onClose={() => setPicker(null)} onPick={async (pick) => { await m((x) => { x.exercises.push(logFromPlan({ id: "", exerciseId: pick.id, sets: 3, repMin: 8, repMax: 12, rir: "2", restSec: 90, alternatives: [] }, sessions)); }); setPicker(null); }} />
      </Page>
    );
  }

  const doneCount = log.sets.filter((x) => x.done).length;
  const allDone = doneCount >= log.sets.length && log.sets.length > 0;
  const isLast = idx === s.exercises.length - 1;
  const prevSets = prev?.log.sets.filter((z) => z.done && !z.warmup) ?? [];
  const rangeTxt = log.target.repMin === log.target.repMax ? `${log.target.repMin}` : `${log.target.repMin}–${log.target.repMax}`;

  return (
    <div className="mx-auto w-full max-w-xl px-4 pb-48 pt-safe">
      {/* шапка */}
      <header className="sticky top-0 z-30 -mx-4 bg-bg/90 px-4 pb-2 pt-2 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-xl bg-lime text-lg font-black text-black">{s.workoutId}</div>
          <div className="min-w-0 flex-1">
            <div className="truncate font-bold leading-tight">{template?.title ?? "Тренировка"}</div>
            <div className="text-xs text-muted tabular">{Math.floor(elapsed / 3600) ? `${Math.floor(elapsed / 3600)}:` : ""}{String(Math.floor(elapsed / 60) % 60).padStart(2, "0")}:{String(elapsed % 60).padStart(2, "0")} · {s.exercises.reduce((a, l) => a + l.sets.filter((z) => z.done).length, 0)} подходов</div>
          </div>
          <Button size="sm" variant="primary" onClick={() => setFinishOpen(true)}>Finish</Button>
        </div>
        {/* полоса упражнений */}
        <div className="no-scrollbar -mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4">
          {s.exercises.map((l, i) => {
            const d = l.sets.length > 0 && l.sets.every((z) => z.done);
            const started = l.sets.some((z) => z.done);
            return (
              <button key={l.id} onClick={() => go(i)} className={cx("h-8 min-w-8 shrink-0 rounded-full px-2.5 text-xs font-bold transition", i === idx ? "bg-ink text-black" : d ? "bg-lime/20 text-lime" : started ? "bg-surface-3 text-ink" : "bg-surface-2 text-dim")}>
                {d ? <Check size={14} className="inline" /> : i + 1}
              </button>
            );
          })}
          <button onClick={() => setPicker("add")} aria-label="Добавить упражнение" className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-2 text-muted"><Plus size={14} /></button>
        </div>
      </header>

      {/* карточка упражнения */}
      <section key={log.id} className="anim-rise mt-2">
        <div className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Упражнение {idx + 1} из {s.exercises.length}</div>
        <div className="mt-1 flex items-start gap-2">
          <h1 className="flex-1 text-[26px] font-bold leading-tight tracking-tight">{e?.name ?? log.exerciseId}</h1>
          <button onClick={() => setPicker("replace")} aria-label="Заменить" className="mt-1 grid size-10 place-items-center rounded-full bg-surface-2"><ArrowRightLeft size={16} /></button>
        </div>

        <div className="mt-3 grid grid-cols-[1fr_88px] gap-2">
          <button onClick={() => setTechOpen(true)} className="relative overflow-hidden rounded-2xl text-left">
            {e && <ExerciseMedia e={e} controls={false} className={hasPhoto(e.id) ? "aspect-[4/3] w-full" : "aspect-[10/9] w-full"} />}
            <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-semibold"><Info size={12} />Техника</span>
          </button>
          <div className="rounded-2xl bg-surface-2 p-1.5">
            {e && <BodyMap compact primary={e.primary} secondary={e.secondary} className="h-[140px]" />}
            <div className="mt-1 text-center text-[10px] leading-tight text-muted">{e?.primary.map((x) => MUSCLE_RU[x]).join(", ")}</div>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-4 gap-2 text-center">
          {[["Подходы", log.target.sets], ["Повторы", rangeTxt + (planItem?.perSide ? "*" : "")], ["RIR", log.target.rir], ["Отдых", fmtRest(log.target.restSec)]].map(([k, v]) => (
            <div key={k} className="rounded-xl bg-surface py-2 ring-1 ring-white/[0.04]"><div className="text-[10px] font-semibold uppercase tracking-wider text-muted">{k}</div><div className="text-lg font-bold tabular">{v}</div></div>
          ))}
        </div>
        {planItem?.perSide && <p className="mt-1 text-xs text-dim">* повторения на каждую сторону</p>}
        {planItem?.note && <p className="mt-2 text-sm italic text-muted">{planItem.note}</p>}

        {rec && (
          <div className={cx("mt-3 rounded-2xl p-3 ring-1", rec.kind === "increase" ? "bg-lime/10 ring-lime/40" : rec.kind === "recovery" ? "bg-warn/10 ring-warn/30" : "bg-surface ring-white/[0.04]")}>
            <div className="flex items-center gap-2 text-sm font-bold"><TrendingUp size={16} className={rec.kind === "increase" ? "text-lime" : rec.kind === "recovery" ? "text-warn" : "text-muted"} />{rec.title}</div>
            <p className="mt-1 text-sm text-muted">{!prev && planItem?.startWeight != null ? `Стартовый вес из программы — ${fmtKg(planItem.startWeight)}, уже подставлен. Первые недели держи RIR 3: если было легко — добавь вес в следующий раз.` : rec.detail}</p>
            {rec.kind === "increase" && <Button size="sm" variant="primary" className="mt-2" onClick={() => applyIncrease(rec)}>Применить {fmtKg(rec.suggestedWeight)}</Button>}
          </div>
        )}

        {/* таблица подходов */}
        <div className="mt-4 rounded-2xl bg-surface p-2 ring-1 ring-white/[0.04]">
          <div className="grid grid-cols-[28px_1fr_64px_56px_44px_48px] items-center gap-1.5 px-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-dim">
            <span className="text-center">#</span><span>Прошлый</span><span className="text-center">кг</span><span className="text-center">Повт</span><span className="text-center">RIR</span><span />
          </div>
          {log.sets.map((set, i) => {
            const p = prevSets[i];
            return (
              <div key={set.id} className={cx("grid grid-cols-[28px_1fr_64px_56px_44px_48px] items-center gap-1.5 rounded-xl px-1 py-1 transition", set.done && "bg-lime/[0.07]")}>
                <button onClick={() => setSetMenu(set.id)} className={cx("h-9 rounded-lg text-sm font-bold", set.warmup ? "text-warn" : "text-muted")}>{set.warmup ? "W" : i + 1 - log.sets.slice(0, i).filter((z) => z.warmup).length}</button>
                <span className="truncate text-xs text-dim tabular">{p ? `${p.weight}×${p.reps}${p.rir != null ? ` @${p.rir}` : ""}` : "—"}</span>
                <NumInput aria-label="Вес" value={set.weight} placeholder={p ? String(p.weight) : "кг"} onChange={(v) => mLog((l) => { l.sets[i].weight = v; })} className="h-11 px-1 text-center text-[17px] font-semibold" />
                <NumInput aria-label="Повторения" inputMode="numeric" value={set.reps} placeholder={p ? String(p.reps) : rangeTxt.split("–")[1] ?? rangeTxt} onChange={(v) => mLog((l) => { l.sets[i].reps = v == null ? null : Math.round(v); })} className="h-11 px-1 text-center text-[17px] font-semibold" />
                <NumInput aria-label="RIR" inputMode="numeric" value={set.rir} placeholder={log.target.rir.replace(/[–-].*/, "")} onChange={(v) => mLog((l) => { l.sets[i].rir = v == null ? null : Math.round(v); })} className="h-11 px-0 text-center" />
                <button aria-label={set.done ? "Отменить" : "Готово"} onClick={() => toggleDone(set.id, i)} className={cx("grid h-11 place-items-center rounded-xl font-bold transition active:scale-90", set.done ? "bg-lime text-black" : "bg-surface-3 text-muted")}>
                  <Check size={20} strokeWidth={3} />
                </button>
              </div>
            );
          })}
          <div className="mt-1 flex gap-2 p-1">
            <Button size="sm" className="flex-1" onClick={() => mLog((l) => { const last = l.sets[l.sets.length - 1]; l.sets.push(blankSet(last?.weight ?? null)); })}><Plus size={14} />Подход</Button>
            {e?.barbell && <Button size="sm" onClick={() => setPlateOpen(true)}><Calculator size={14} />Блины</Button>}
          </div>
        </div>
        {prev && <p className="mt-2 px-1 text-xs text-muted">Прошлый раз ({fmtDate(prev.date)}): {prevSets.map((z) => `${z.weight}×${z.reps}`).join(", ")}</p>}

        <textarea defaultValue={log.note ?? ""} onBlur={(ev) => mLog((l) => { l.note = ev.target.value.trim() || undefined; })} placeholder="Заметка к упражнению (ощущения, настройки тренажёра…)" className={cx(inputCls, "mt-3 h-auto min-h-16 py-2 text-sm")} />

        {/* навигация */}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Button size="lg" disabled={idx === 0} onClick={() => go(idx - 1)}><ChevronLeft size={18} />Назад</Button>
          {isLast ? (
            <Button size="lg" variant={allDone ? "primary" : "secondary"} onClick={() => setFinishOpen(true)}>Завершить<Check size={18} /></Button>
          ) : (
            <Button size="lg" variant={allDone ? "primary" : "secondary"} onClick={() => go(idx + 1)}>Далее<ChevronRight size={18} /></Button>
          )}
        </div>
        {!isLast && <p className="mt-2 text-center text-xs text-dim">Далее: {ex.get(s.exercises[idx + 1].exerciseId)?.name}</p>}
      </section>

      <RestTimerBar onExpand={() => setTimerOpen(true)} />
      <RestTimerSheet open={timerOpen} onClose={() => setTimerOpen(false)} />
      {plateOpen && <PlateCalcSheet open onClose={() => setPlateOpen(false)} initial={log.sets.find((z) => !z.done)?.weight ?? log.sets[0]?.weight} />}

      <Sheet open={!!setMenu} onClose={() => setSetMenu(null)} title="Подход">
        {(() => {
          const set = log.sets.find((z) => z.id === setMenu);
          if (!set) return null;
          return (
            <div className="space-y-2">
              <Button className="w-full" onClick={() => { void mLog((l) => { const y = l.sets.find((z) => z.id === setMenu); if (y) y.warmup = !y.warmup; }); setSetMenu(null); }}>{set.warmup ? "Сделать рабочим" : "Отметить как разминочный (W)"}</Button>
              <Button variant="danger" className="w-full" onClick={() => { void mLog((l) => { l.sets = l.sets.filter((z) => z.id !== setMenu); }); setSetMenu(null); }}><Trash2 size={16} />Удалить подход</Button>
            </div>
          );
        })()}
      </Sheet>

      <Sheet open={techOpen} onClose={() => setTechOpen(false)} title={e?.name}>
        {e && (
          <div className="space-y-4">
            <ExerciseMedia e={e} className="aspect-[3/2] w-full" />
            <Steps title="Выполнение" items={e.steps} />
            <Steps title="Частые ошибки" items={e.mistakes} tone="danger" />
            <Button className="w-full" onClick={() => { setTechOpen(false); nav(`/exercises/${e.id}`); }}><MoreHorizontal size={16} />Полная карточка упражнения</Button>
          </div>
        )}
      </Sheet>

      <ExercisePicker
        open={!!picker}
        title={picker === "replace" ? "Заменить упражнение" : "Добавить упражнение"}
        highlight={picker === "replace" ? [...(planItem?.alternatives ?? []), ...(planItem && planItem.exerciseId !== log.exerciseId ? [planItem.exerciseId] : [])] : undefined}
        onClose={() => setPicker(null)}
        onPick={async (pick) => {
          if (picker === "replace") {
            const hist = exerciseHistory(sessions, pick.id)[0];
            await mLog((l) => { l.exerciseId = pick.id; l.sets.forEach((y, i) => { if (!y.done) y.weight = hist ? (hist.sets[i]?.weight ?? hist.topWeight) : null; }); });
            toast(`Замена: ${pick.name}`);
          } else {
            await m((x) => {
              x.exercises.splice(idx + 1, 0, logFromPlan({ id: "", exerciseId: pick.id, sets: 3, repMin: 8, repMax: 12, rir: "2", restSec: 90, alternatives: [] }, sessions));
              x.currentIndex = idx + 1;
            });
          }
          setPicker(null);
        }}
      />

      <FinishSheet open={finishOpen} onClose={() => setFinishOpen(false)} s={s} onDone={(id) => nav(`/history/${id}`, { replace: true })} onDiscard={() => nav("/")} />
    </div>
  );
}

export function Steps({ title, items, tone }: { title: string; items: string[]; tone?: "danger" | "lime" }) {
  if (!items.length) return null;
  return (
    <div>
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted">{title}</h3>
      <ol className="space-y-2">
        {items.map((t, i) => (
          <li key={i} className="flex gap-3 text-[15px] leading-snug">
            <span className={cx("grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold", tone === "danger" ? "bg-danger/15 text-danger" : tone === "lime" ? "bg-lime/15 text-lime" : "bg-surface-3 text-ink")}>{tone === "danger" ? <X size={12} /> : i + 1}</span>
            <span>{t}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

const SCALES: [keyof SessionNotes, string, string[]][] = [
  ["wellbeing", "Самочувствие", ["😣", "😕", "😐", "🙂", "💪"]],
  ["energy", "Энергия", ["1", "2", "3", "4", "5"]],
  ["fatigue", "Усталость", ["1", "2", "3", "4", "5"]],
  ["sleep", "Сон", ["1", "2", "3", "4", "5"]],
];

export function NotesEditor({ notes, onChange }: { notes: SessionNotes; onChange: (n: SessionNotes) => void }) {
  return (
    <div className="space-y-3">
      {SCALES.map(([k, label, opts]) => (
        <div key={k}>
          <div className="mb-1 text-xs font-medium text-muted">{label}</div>
          <div className="grid grid-cols-5 gap-1.5">
            {opts.map((o, i) => (
              <button key={i} onClick={() => onChange({ ...notes, [k]: notes[k] === i + 1 ? undefined : i + 1 })} className={cx("h-10 rounded-xl text-base font-semibold transition", notes[k] === i + 1 ? "bg-lime text-black" : "bg-surface-2 text-muted")}>{o}</button>
            ))}
          </div>
        </div>
      ))}
      <textarea defaultValue={notes.text ?? ""} onBlur={(e) => onChange({ ...notes, text: e.target.value.trim() || undefined })} placeholder="Заметки после тренировки" className={cx(inputCls, "h-auto min-h-20 py-2")} />
    </div>
  );
}

function FinishSheet({ open, onClose, s, onDone, onDiscard }: { open: boolean; onClose: () => void; s: Session; onDone: (id: string) => void; onDiscard: () => void }) {
  const toast = useToast();
  const undone = s.exercises.reduce((a, l) => a + l.sets.filter((z) => !z.done).length, 0);
  const total = s.exercises.reduce((a, l) => a + l.sets.filter((z) => z.done).length, 0);
  return (
    <Sheet open={open} onClose={onClose} title="Завершить тренировку">
      <p className="mb-4 text-sm text-muted">Выполнено подходов: <b className="text-ink">{total}</b>{undone > 0 && <> · не отмечено DONE: <b className="text-warn">{undone}</b> (не сохранятся)</>}</p>
      <NotesEditor notes={s.notes} onChange={(n) => mutate(s.id, (x) => { x.notes = n; })} />
      <Button variant="primary" size="lg" className="mt-5 w-full" disabled={total === 0} onClick={async () => { stopTimer(); await finishSession(s.id); toast("Тренировка сохранена"); onDone(s.id); }}>
        <Check size={18} />Сохранить тренировку
      </Button>
      {total === 0 && <p className="mt-2 text-center text-xs text-dim">Отметь хотя бы один подход, чтобы сохранить.</p>}
      <Button variant="danger" className="mt-3 w-full" onClick={async () => { if (!confirmAction("Удалить эту тренировку без сохранения?")) return; stopTimer(); await db.sessions.delete(s.id); onDiscard(); }}>
        <Trash2 size={16} />Отменить тренировку
      </Button>
    </Sheet>
  );
}
