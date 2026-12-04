import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { Card, Empty, Page, Segmented, cx } from "@/components/ui";
import { useSessions, useTemplates } from "@/lib/hooks";
import { doneSessions, durationMin, fmtDuration, fmtNum, fmtTime, sessionSetCount, sessionVolume } from "@/lib/logic";
import type { WorkoutId } from "@/lib/types";

export default function History() {
  const nav = useNavigate();
  const sessions = useSessions();
  const templates = useTemplates();
  const [f, setF] = useState<"all" | WorkoutId>("all");
  if (!sessions) return null;
  const list = doneSessions(sessions).filter((s) => f === "all" || s.workoutId === f);
  const groups = new Map<string, typeof list>();
  for (const s of list) {
    const k = new Date(s.startedAt).toLocaleDateString("ru-RU", { month: "long", year: "numeric" });
    groups.set(k, [...(groups.get(k) ?? []), s]);
  }
  return (
    <Page back title="Training History" subtitle={`${list.length} тренировок`}>
      <Segmented value={f} onChange={setF} options={[{ value: "all", label: "Все" }, ...[...new Set([...templates.map((t) => t.id), ...doneSessions(sessions).map((s) => s.workoutId)])].sort().map((c) => ({ value: c, label: c }))]} />
      {list.length === 0 && <div className="mt-4"><Empty title="Пока пусто" text="Сохранённые тренировки появятся здесь." /></div>}
      {[...groups.entries()].map(([month, items]) => (
        <div key={month}>
          <h2 className="mb-2 mt-6 px-1 text-xs font-semibold uppercase tracking-[0.12em] text-muted">{month}</h2>
          <div className="space-y-2">
            {items.map((s) => (
              <Card key={s.id} onClick={() => nav(`/history/${s.id}`)} className="flex items-center gap-3">
                <div className="w-11 text-center">
                  <div className="text-xl font-bold leading-none tabular">{new Date(s.startedAt).getDate()}</div>
                  <div className="text-[10px] uppercase text-muted">{new Date(s.startedAt).toLocaleDateString("ru-RU", { weekday: "short" })}</div>
                </div>
                <div className={cx("grid size-10 shrink-0 place-items-center rounded-xl text-lg font-black", "bg-surface-3")}>{s.workoutId}</div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{templates.find((t) => t.id === s.workoutId)?.title ?? "Тренировка"}</div>
                  <div className="truncate text-xs text-muted tabular">{fmtTime(s.startedAt)} · {fmtDuration(durationMin(s))} · {sessionSetCount(s)} подх. · {fmtNum(sessionVolume(s))} кг</div>
                </div>
                <ChevronRight size={18} className="text-dim" />
              </Card>
            ))}
          </div>
        </div>
      ))}
    </Page>
  );
}
