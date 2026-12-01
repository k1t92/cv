import { AlertTriangle, ArrowRightLeft, Check, Pencil, Play } from "lucide-react";
import { useNavigate } from "react-router";
import { Badge, Button, Card, Page, useToast } from "@/components/ui";
import { saveSettings } from "@/lib/db";
import { useActiveSession, useExerciseMap, useSessions, useSettings, useTemplates } from "@/lib/hooks";
import { nextWorkoutId } from "@/lib/logic";
import { startSession } from "@/lib/session";

export function fmtRest(sec: number) {
  return sec >= 60 ? `${Math.floor(sec / 60)}${sec % 60 ? `:${String(sec % 60).padStart(2, "0")}` : ""} мин` : `${sec} с`;
}

export default function Plan() {
  const nav = useNavigate();
  const toast = useToast();
  const templates = useTemplates();
  const ex = useExerciseMap();
  const settings = useSettings();
  const sessions = useSessions() ?? [];
  const active = useActiveSession();
  const next = nextWorkoutId(sessions);

  return (
    <Page title="Workout Plan" subtitle="Цикл A → B → C → D без привязки к дням недели">
      {!settings.programConfirmed && (
        <Card className="mb-4 ring-warn/30">
          <div className="flex gap-3">
            <AlertTriangle size={20} className="mt-0.5 shrink-0 text-warn" />
            <div>
              <div className="font-semibold">Сверь программу</div>
              <p className="mt-1 text-sm text-muted">
                Таблицы подходов, повторений, RIR и отдыха не были переданы — здесь черновик. Упражнения с альтернативами из задания на месте; остальное проверь и поправь (✎), затем подтверди.
              </p>
              <Button size="sm" variant="primary" className="mt-3" onClick={async () => { await saveSettings({ programConfirmed: true }); toast("Программа подтверждена"); }}><Check size={16} />Программа сверена</Button>
            </div>
          </div>
        </Card>
      )}
      <div className="space-y-4">
        {templates.map((t) => (
          <Card key={t.id} className="anim-rise p-0">
            <div className="flex items-center gap-3 p-4 pb-3">
              <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-lime text-2xl font-black text-black">{t.id}</div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2"><h2 className="truncate text-lg font-bold">{t.title}</h2>{next === t.id && !active && <Badge tone="lime">далее</Badge>}</div>
                <p className="truncate text-sm text-muted">{t.focus}</p>
              </div>
              <button aria-label="Редактировать" onClick={() => nav(`/plan/${t.id}`)} className="grid size-10 place-items-center rounded-full bg-surface-2"><Pencil size={16} /></button>
            </div>
            <ol className="divide-y divide-line border-t border-line">
              {t.items.map((it, i) => {
                const e = ex.get(it.exerciseId);
                return (
                  <li key={it.id} className="flex gap-3 px-4 py-3">
                    <span className="w-5 pt-0.5 text-sm font-bold text-dim tabular">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <button onClick={() => nav(`/exercises/${it.exerciseId}`)} className="text-left font-semibold leading-snug">{e?.name ?? it.exerciseId}</button>
                      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted tabular">
                        <span><b className="text-ink">{it.sets}</b> × {it.repMin === it.repMax ? it.repMin : `${it.repMin}–${it.repMax}`}{it.perSide ? " / сторону" : ""}</span>
                        <span>RIR <b className="text-ink">{it.rir}</b></span>
                        <span>отдых <b className="text-ink">{fmtRest(it.restSec)}</b></span>
                      </div>
                      {it.alternatives.length > 0 && (
                        <div className="mt-1 flex items-center gap-1 text-xs text-dim"><ArrowRightLeft size={12} />{it.alternatives.map((a) => ex.get(a)?.name ?? a).join(" / ")}</div>
                      )}
                      {it.note && <div className="mt-1 text-xs italic text-muted">{it.note}</div>}
                    </div>
                  </li>
                );
              })}
            </ol>
            <div className="p-3">
              <Button className="w-full" disabled={!!active} onClick={async () => { await startSession(t.id, t); nav("/workout"); }}>
                <Play size={16} />{active ? `Сначала заверши тренировку ${active.workoutId}` : `Начать ${t.id}`}
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </Page>
  );
}
