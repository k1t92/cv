import { ExternalLink, Pencil, Star, Trash2, Wind, Move, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { BodyMap } from "@/components/BodyMap";
import { CustomExerciseSheet } from "@/components/CustomExercise";
import { hasDemo } from "@/components/MovementDemo";
import { ExerciseFrames, ExerciseMedia, hasPhoto } from "@/components/ExercisePhoto";
import { PHOTO_CREDIT } from "@/data/photos";
import { Badge, Button, Card, IconButton, Page, SectionTitle, confirmAction, useToast } from "@/components/ui";
import { EQUIPMENT_RU, MUSCLE_RU } from "@/data/exercises";
import { db } from "@/lib/db";
import { useExerciseMap, useSessions, useTemplates } from "@/lib/hooks";
import { e1rm, exerciseHistory, fmtDate, fmtKg, records } from "@/lib/logic";
import { Steps } from "./Workout";
import { ExerciseChart } from "./Progress";

export default function ExerciseDetail() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const e = useExerciseMap().get(id);
  const sessions = useSessions() ?? [];
  const templates = useTemplates();
  const [editing, setEditing] = useState(false);
  if (!e) return <Page back title="Упражнение"><p className="text-muted">Не найдено.</p></Page>;
  const history = exerciseHistory(sessions, id);
  const rec = records(history);
  const usedIn = templates.filter((t) => t.items.some((i) => i.exerciseId === id || i.alternatives.includes(id)));
  const yt = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${e.nameEn || e.name} proper form`)}`;

  return (
    <Page back
      right={<div className="flex gap-2">
        <IconButton aria-label="В избранное" onClick={() => db.exercises.update(id, { favorite: !e.favorite })}><Star size={18} className={e.favorite ? "fill-lime text-lime" : ""} /></IconButton>
        <IconButton aria-label="Редактировать" onClick={() => setEditing(true)}><Pencil size={16} /></IconButton>
      </div>}>
      <h1 className="text-[28px] font-bold leading-tight tracking-tight">{e.name}</h1>
      <p className="text-sm text-muted">{e.nameEn}{e.nameEn ? " · " : ""}{EQUIPMENT_RU[e.equipment]}</p>
      <div className="mt-2 flex flex-wrap gap-1">{usedIn.map((t) => <Badge key={t.id}>Workout {t.id}</Badge>)}{e.custom && <Badge tone="info">своё</Badge>}</div>

      <div className="mt-4">
        <ExerciseMedia e={e} className={hasPhoto(e.id) ? "aspect-[3/2] w-full" : "w-full"} />
        <p className="mt-1.5 text-center text-[11px] text-dim">{hasPhoto(e.id) ? PHOTO_CREDIT : hasDemo(e.pattern) ? "Схема движения (фото для этого упражнения нет). Акцентом показан снаряд и траектория." : ""}</p>
      </div>
      {(hasPhoto(e.id) || hasDemo(e.pattern)) && <><SectionTitle>Фазы движения</SectionTitle><ExerciseFrames e={e} /></>}
      <a href={yt} target="_blank" rel="noreferrer" className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-surface-2 py-3 text-sm font-semibold text-muted"><ExternalLink size={14} />Видео техники на YouTube (нужен интернет)</a>

      <SectionTitle>Работающие мышцы</SectionTitle>
      <Card>
        <BodyMap primary={e.primary} secondary={e.secondary} />
        <div className="mt-4 space-y-2 text-sm">
          <div><span className="text-muted">Основные: </span>{e.primary.map((m) => MUSCLE_RU[m]).join(", ") || "—"}</div>
          <div><span className="text-muted">Второстепенные: </span>{e.secondary.map((m) => MUSCLE_RU[m]).join(", ") || "—"}</div>
        </div>
      </Card>

      <SectionTitle>Как выполнять</SectionTitle>
      <Card className="space-y-5">
        <Steps title="Положение тела" items={e.setup} tone="lime" />
        <Steps title="Выполнение" items={e.steps} />
        {e.rom && <div className="flex gap-3"><Move size={18} className="mt-0.5 shrink-0 text-lime" /><div><div className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">Амплитуда</div><p className="mt-1 text-[15px]">{e.rom}</p></div></div>}
        {e.breathing && <div className="flex gap-3"><Wind size={18} className="mt-0.5 shrink-0 text-info" /><div><div className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">Дыхание</div><p className="mt-1 text-[15px]">{e.breathing}</p></div></div>}
        {!e.setup.length && !e.steps.length && <p className="text-sm text-muted">Инструкция не заполнена — нажми ✎, чтобы добавить.</p>}
      </Card>

      {e.mistakes.length > 0 && <><SectionTitle>Частые ошибки</SectionTitle><Card><Steps title="" items={e.mistakes} tone="danger" /></Card></>}
      {e.safety.length > 0 && (
        <><SectionTitle>Безопасность</SectionTitle>
          <Card className="space-y-2">{e.safety.map((s, i) => <div key={i} className="flex gap-3 text-[15px]"><ShieldAlert size={18} className="mt-0.5 shrink-0 text-warn" />{s}</div>)}</Card></>
      )}

      <SectionTitle>Мои результаты</SectionTitle>
      {history.length ? (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            <Card><div className="text-[11px] uppercase tracking-wider text-muted">Макс. вес</div><div className="mt-1 text-xl font-bold">{fmtKg(rec.maxWeight?.weight)} <span className="text-sm text-muted">× {rec.maxWeight?.reps}</span></div></Card>
            <Card><div className="text-[11px] uppercase tracking-wider text-muted">Расч. 1ПМ</div><div className="mt-1 text-xl font-bold text-lime">{fmtKg(Math.round((rec.bestE1rm?.value ?? 0) * 10) / 10)}</div></Card>
          </div>
          <Card className="mt-2.5"><ExerciseChart history={history} range="all" metric="e1rm" /></Card>
          <Card className="mt-2.5 divide-y divide-line p-0">
            {history.slice(0, 6).map((h) => (
              <button key={h.sessionId} onClick={() => nav(`/history/${h.sessionId}`)} className="flex w-full items-center justify-between px-4 py-3 text-left text-sm">
                <span className="text-muted">{fmtDate(h.date)}</span>
                <span className="tabular">{h.sets.map((s) => `${s.weight}×${s.reps}`).join("  ")}</span>
                <span className="text-xs text-dim tabular">{Math.round(Math.max(...h.sets.map((s) => e1rm(s.weight, s.reps))))}</span>
              </button>
            ))}
          </Card>
          <Button className="mt-2.5 w-full" onClick={() => nav(`/progress?ex=${id}`)}>Открыть в Progress</Button>
        </>
      ) : <Card><p className="text-sm text-muted">Ещё не выполнялось.</p></Card>}

      {e.custom && (
        <Button variant="danger" className="mt-6 w-full" onClick={async () => {
          if (usedIn.length) return toast("Сначала убери упражнение из плана", "error");
          if (!confirmAction("Удалить своё упражнение? История тренировок сохранится.")) return;
          await db.exercises.delete(id);
          nav("/exercises", { replace: true });
        }}><Trash2 size={16} />Удалить упражнение</Button>
      )}
      <CustomExerciseSheet open={editing} onClose={() => setEditing(false)} initial={e} />
    </Page>
  );
}
