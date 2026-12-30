import { Pause, Play, Plus, SkipForward } from "lucide-react";
import { useTimer } from "@/lib/hooks";
import { addTime, pauseTimer, resumeTimer, stopTimer, timerLeft } from "@/lib/timer";
import { Sheet, cx } from "./ui";

export function fmtClock(sec: number) {
  const s = Math.abs(sec);
  return `${sec < 0 ? "+" : ""}${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function Ring({ progress, size = 240, stroke = 12, children, done }: { progress: number; size?: number; stroke?: number; children?: React.ReactNode; done?: boolean }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-surface-3)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={done ? "var(--color-lime)" : "var(--color-lime)"} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, Math.min(1, progress)))} style={{ transition: "stroke-dashoffset .3s linear" }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

/** Большой круговой таймер с управлением. */
export function RestTimerPanel({ onSkip }: { onSkip?: () => void }) {
  const t = useTimer();
  if (!t) return null;
  const left = timerLeft(t);
  const paused = t.endsAt == null;
  const over = left <= 0;
  return (
    <div className="flex flex-col items-center">
      <Ring progress={over ? 1 : left / t.total} done={over}>
        <div className="text-center">
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">{over ? "Отдых окончен" : paused ? "Пауза" : "Отдых"}</div>
          <div className={cx("text-6xl font-bold tabular tracking-tight", over && "text-lime")}>{fmtClock(left)}</div>
          <div className="mt-1 max-w-[180px] truncate text-xs text-dim">{t.label}</div>
        </div>
      </Ring>
      <div className="mt-6 grid w-full grid-cols-3 gap-3">
        <button onClick={() => addTime(15)} className="flex h-14 items-center justify-center gap-1 rounded-2xl bg-surface-2 font-semibold active:scale-95"><Plus size={18} />15 с</button>
        <button onClick={() => (paused ? resumeTimer() : pauseTimer())} disabled={over} className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-surface-2 font-semibold active:scale-95 disabled:opacity-40">
          {paused ? <Play size={18} /> : <Pause size={18} />}{paused ? "Старт" : "Пауза"}
        </button>
        <button onClick={() => { stopTimer(); onSkip?.(); }} className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-lime font-bold text-black active:scale-95"><SkipForward size={18} />{over ? "Готово" : "Skip"}</button>
      </div>
    </div>
  );
}

export function RestTimerSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTimer();
  return (
    <Sheet open={open && !!t} onClose={onClose} title="Таймер отдыха">
      <div className="py-4"><RestTimerPanel onSkip={onClose} /></div>
    </Sheet>
  );
}

/** Компактная плашка над нижней навигацией во время тренировки. */
export function RestTimerBar({ onExpand }: { onExpand: () => void }) {
  const t = useTimer();
  if (!t) return null;
  const left = timerLeft(t);
  const over = left <= 0;
  const paused = t.endsAt == null;
  return (
    <div className="fixed inset-x-0 z-40 px-3" style={{ bottom: "calc(env(safe-area-inset-bottom) + 72px)" }}>
      <div className={cx("anim-rise mx-auto flex max-w-xl items-center gap-3 rounded-2xl p-2 pl-3 shadow-2xl ring-1", over ? "anim-pulse bg-lime text-black ring-lime" : "bg-surface-3/95 ring-white/10 backdrop-blur")}>
        <button onClick={onExpand} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <Ring progress={over ? 1 : left / t.total} size={40} stroke={4} />
          <div className="min-w-0">
            <div className={cx("text-2xl font-bold leading-none tabular", over ? "text-black" : "text-ink")}>{fmtClock(left)}</div>
            <div className={cx("truncate text-[11px]", over ? "text-black/70" : "text-muted")}>{over ? "Отдых окончен — следующий подход" : paused ? "Пауза" : t.label}</div>
          </div>
        </button>
        <button onClick={() => addTime(15)} className={cx("h-10 rounded-xl px-3 text-sm font-bold", over ? "bg-black/10" : "bg-surface-2")}>+15</button>
        <button onClick={() => (paused ? resumeTimer() : pauseTimer())} aria-label={paused ? "Продолжить" : "Пауза"} className={cx("grid size-10 place-items-center rounded-xl", over ? "bg-black/10" : "bg-surface-2")} disabled={over}>
          {paused ? <Play size={16} /> : <Pause size={16} />}
        </button>
        <button onClick={stopTimer} className={cx("h-10 rounded-xl px-3 text-sm font-bold", over ? "bg-black text-lime" : "bg-lime text-black")}>{over ? "OK" : "Skip"}</button>
      </div>
    </div>
  );
}
