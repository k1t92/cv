import { AlertTriangle, ChevronRight, Flame, History as HistoryIcon, Play, Settings as Gear, Scale, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { ProfileBadge, ProfileSheet } from "@/components/ProfileSheet";
import { Badge, Button, Card, IconButton, Page, SectionTitle, Stat, useToast, cx } from "@/components/ui";
import { useActiveSession, useMeta, useSessions, useSettings, useTemplates } from "@/lib/hooks";
import { deloadState, doneSessions, durationMin, fmtDate, fmtDuration, fmtNum, isoDate, lastDone, nextWorkoutId, sessionSetCount, sessionVolume, weekStreak, workoutsThisWeek, daysAgo, plural } from "@/lib/logic";
import { saveSettings } from "@/lib/db";
import { startSession } from "@/lib/session";
import type { WorkoutId } from "@/lib/types";

function greeting(h: number) {
  if (h < 5) return "Доброй ночи";
  if (h < 12) return "Доброе утро";
  if (h < 18) return "Добрый день";
  return "Добрый вечер";
}

export default function Home() {
  const nav = useNavigate();
  const toast = useToast();
  const sessions = useSessions();
  const active = useActiveSession();
  const templates = useTemplates();
  const settings = useSettings();
  const lastBackup = useMeta<number>("lastBackup");
  const [profilesOpen, setProfilesOpen] = useState(false);
  if (!sessions) return null;

  const done = doneSessions(sessions);
  const last = lastDone(sessions);
  const cycle = templates.map((t) => t.id);
  const next = nextWorkoutId(sessions, cycle);
  const nextT = templates.find((t) => t.id === next);
  const week = workoutsThisWeek(sessions);
  const streak = weekStreak(sessions);
  const deload = deloadState(settings, sessions);
  const now = new Date();
  const month = done.filter((s) => s.startedAt > Date.now() - 30 * 86_400_000);
  const monthVolume = month.reduce((a, s) => a + sessionVolume(s), 0);
  const backupStale = done.length >= 3 && (!lastBackup || Date.now() - lastBackup > 14 * 86_400_000);

  async function start(id: WorkoutId) {
    const t = templates.find((x) => x.id === id);
    if (!t) return;
    await startSession(id, t);
    nav("/workout");
  }

  return (
    <Page>
      <header className="pt-3">
        <div className="flex items-center justify-between gap-2">
          <ProfileBadge onClick={() => setProfilesOpen(true)} />
          <IconButton aria-label="Настройки" onClick={() => nav("/settings")}><Gear size={18} /></IconButton>
        </div>
        <p className="mt-3 text-sm font-medium capitalize text-muted">{now.toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" })}</p>
        <h1 className="mt-0.5 text-[30px] font-bold leading-tight tracking-tight">{greeting(now.getHours())}{settings.name ? `, ${settings.name}` : ""}</h1>
      </header>

      {/* главный блок: следующая тренировка */}
      <div className="anim-rise mt-5 overflow-hidden rounded-[28px] bg-gradient-to-br from-[#1d2410] via-surface to-surface p-5 ring-1 ring-lime/15">
        {active ? (
          <>
            <Badge tone="lime">Тренировка идёт</Badge>
            <h2 className="mt-3 text-2xl font-bold">Workout {active.workoutId} · {templates.find((t) => t.id === active.workoutId)?.title}</h2>
            <p className="text-sm text-muted">Начата в {new Date(active.startedAt).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })} · {durationMin(active)} мин</p>
            <Button variant="primary" size="lg" className="mt-5 w-full" onClick={() => nav("/workout")}><Play size={18} fill="currentColor" /> ПРОДОЛЖИТЬ</Button>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-lime">Следующая по циклу</span>
              {last && <span className="text-xs text-muted">после {last.workoutId}</span>}
            </div>
            <div className="mt-3 flex items-center gap-4">
              <div className="grid size-16 shrink-0 place-items-center rounded-2xl bg-lime text-3xl font-black text-black">{next ?? "—"}</div>
              <div className="min-w-0">
                <h2 className="truncate text-2xl font-bold">{nextT?.title}</h2>
                <p className="truncate text-sm text-muted">{nextT?.focus} · {nextT?.items.length ?? 0} упражнений</p>
              </div>
            </div>
            <Button variant="primary" size="lg" className="mt-5 w-full" disabled={!next} onClick={() => next && start(next)}><Play size={18} fill="currentColor" /> START WORKOUT</Button>
          </>
        )}
        {/* цикл */}
        <div className="mt-5 grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(Math.max(cycle.length, 1), 4)}, minmax(0, 1fr))` }}>
          {cycle.map((id) => {
            const t = templates.find((x) => x.id === id);
            const isLast = last?.workoutId === id, isNext = !active && next === id, isActive = active?.workoutId === id;
            return (
              <button key={id} onClick={() => !active && (id === next ? start(id) : nav("/plan"))} className={cx("rounded-2xl p-2.5 text-left ring-1 transition active:scale-95", isNext || isActive ? "bg-lime/10 ring-lime/50" : "bg-surface-2 ring-transparent")}>
                <div className={cx("text-lg font-black", isNext || isActive ? "text-lime" : isLast ? "text-ink" : "text-dim")}>{id}</div>
                <div className="truncate text-[10px] font-medium text-muted">{t?.title.replace(" Body", "")}</div>
                <div className={cx("mt-1 text-[9px] font-bold uppercase tracking-wider", isActive ? "text-lime" : isNext ? "text-lime" : isLast ? "text-muted" : "text-transparent")}>{isActive ? "идёт" : isNext ? "далее" : isLast ? "последняя" : "·"}</div>
              </button>
            );
          })}
        </div>
      </div>

      {deload.due && (
        <Card className="mt-3 ring-warn/30">
          <div className="flex gap-3">
            <AlertTriangle className="mt-0.5 shrink-0 text-warn" size={20} />
            <div className="flex-1">
              <div className="font-semibold">{deload.weeks} {plural(deload.weeks, "неделя", "недели", "недель")} без разгрузки</div>
              <p className="mt-0.5 text-sm text-muted">Оцени накопленную усталость: сон, мотивацию, боли в суставах, застой в весах. {deload.strong ? "Пора серьёзно подумать о лёгкой неделе." : "Возможно, скоро понадобится лёгкая неделя."}</p>
              <div className="mt-3 flex gap-2">
                <Button size="sm" variant="primary" onClick={async () => { await saveSettings({ lastDeload: isoDate(), deloadSnoozeUntil: undefined }); toast("Отмечено: лёгкая неделя"); }}>Беру лёгкую неделю</Button>
                <Button size="sm" onClick={async () => { await saveSettings({ deloadSnoozeUntil: isoDate(Date.now() + 7 * 86_400_000) }); toast("Напомню через неделю"); }}>Всё ок, позже</Button>
              </div>
            </div>
          </div>
        </Card>
      )}

      <div className="mt-3 grid grid-cols-3 gap-2.5">
        <Stat label="Неделя" value={week} hint={plural(week, "тренировка", "тренировки", "тренировок")} accent={week > 0} />
        <Stat label="Серия" value={<span className="inline-flex items-center gap-1">{streak}<Flame size={18} className={streak ? "text-warn" : "text-dim"} /></span>} hint={`${plural(streak, "неделя", "недели", "недель")} подряд`} />
        <Stat label="Всего" value={done.length} hint="тренировок" />
      </div>

      <SectionTitle right={done.length > 0 && <button onClick={() => nav("/history")} className="text-xs font-semibold text-lime">История</button>}>Последняя тренировка</SectionTitle>
      {last ? (
        <Card onClick={() => nav(`/history/${last.id}`)}>
          <div className="flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-xl bg-surface-3 text-lg font-black">{last.workoutId}</div>
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{templates.find((t) => t.id === last.workoutId)?.title} · {daysAgo(last.startedAt)}</div>
              <div className="text-sm text-muted">{fmtDate(last.startedAt, { day: "numeric", month: "long" })} · {fmtDuration(durationMin(last))} · {sessionSetCount(last)} подходов · {fmtNum(sessionVolume(last))} кг</div>
            </div>
            <ChevronRight size={18} className="text-dim" />
          </div>
        </Card>
      ) : (
        <Card><p className="text-sm text-muted">Тренировок пока нет. Нажми START WORKOUT — начнём с A.</p></Card>
      )}

      <SectionTitle>За 30 дней</SectionTitle>
      <div className="grid grid-cols-3 gap-2.5">
        <Stat label="Тренировок" value={month.length} />
        <Stat label="Подходов" value={month.reduce((a, s) => a + sessionSetCount(s), 0)} />
        <Stat label="Объём, т" value={(monthVolume / 1000).toFixed(1)} />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <Card onClick={() => nav("/history")} className="flex items-center gap-3"><HistoryIcon size={18} className="text-lime" /><span className="font-semibold">История</span></Card>
        <Card onClick={() => nav("/body")} className="flex items-center gap-3"><Scale size={18} className="text-lime" /><span className="font-semibold">Тело</span></Card>
      </div>

      {backupStale && (
        <Card onClick={() => nav("/settings")} className="mt-3">
          <div className="flex items-center gap-3"><ShieldCheck className="text-info" size={20} /><div className="flex-1 text-sm"><b>Сделай резервную копию.</b> <span className="text-muted">Данные хранятся только на этом телефоне.</span></div><ChevronRight size={18} className="text-dim" /></div>
        </Card>
      )}
      <ProfileSheet open={profilesOpen} onClose={() => setProfilesOpen(false)} />
    </Page>
  );
}
