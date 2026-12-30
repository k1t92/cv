import { BarChart3, CalendarRange, Dumbbell, House, Library, Timer } from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { useActiveSession, useSettings, useTimer } from "@/lib/hooks";
import { beep, setTimerFinishHandler, timerLeft } from "@/lib/timer";
import { cx } from "./ui";
import { RestTimerSheet } from "./RestTimer";

const TABS = [
  { to: "/", label: "Home", icon: House, end: true },
  { to: "/plan", label: "Plan", icon: CalendarRange },
  { to: "/workout", label: "Workout", icon: Dumbbell },
  { to: "/exercises", label: "Exercises", icon: Library },
  { to: "/progress", label: "Progress", icon: BarChart3 },
];

export function AppShell() {
  const loc = useLocation();
  const nav = useNavigate();
  const active = useActiveSession();
  const settings = useSettings();
  const timer = useTimer();
  const [flash, setFlash] = useState(0);
  const [timerOpen, setTimerOpen] = useState(false);

  useEffect(() => {
    setTimerFinishHandler(() => {
      if (settings.sound) beep();
      if (settings.vibrate) navigator.vibrate?.([200, 100, 200]);
      setFlash((x) => x + 1);
    });
  }, [settings.sound, settings.vibrate]);

  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);

  const onWorkout = loc.pathname === "/workout";
  const left = timerLeft(timer);

  return (
    <div className="min-h-dvh">
      {flash > 0 && <div key={flash} className="anim-flash pointer-events-none fixed inset-0 z-[80]" />}
      <Outlet />

      {/* плавающий таймер отдыха на других экранах */}
      {timer && !onWorkout && (
        <button onClick={() => setTimerOpen(true)} className={cx("fixed right-4 z-40 flex items-center gap-2 rounded-full px-4 py-2.5 font-bold tabular shadow-2xl", left <= 0 ? "anim-pulse bg-lime text-black" : "bg-surface-3 text-ink ring-1 ring-white/10")} style={{ bottom: "calc(env(safe-area-inset-bottom) + 84px)" }}>
          <Timer size={16} /> {left <= 0 ? "Отдых окончен" : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}
        </button>
      )}
      <RestTimerSheet open={timerOpen} onClose={() => setTimerOpen(false)} />

      {active && !onWorkout && (
        <button onClick={() => nav("/workout")} className="fixed left-4 z-40 flex items-center gap-2 rounded-full bg-lime px-4 py-2.5 text-sm font-bold text-black shadow-2xl" style={{ bottom: "calc(env(safe-area-inset-bottom) + 84px)" }}>
          <Dumbbell size={16} /> Тренировка {active.workoutId} идёт
        </button>
      )}

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/5 bg-bg/85 pb-safe backdrop-blur-xl">
        <div className="mx-auto flex max-w-xl">
          {TABS.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => cx("flex h-16 flex-1 flex-col items-center justify-center gap-1 text-[10px] font-semibold uppercase tracking-wider transition", isActive ? "text-lime" : "text-dim")}>
              {({ isActive }) => (
                <>
                  <span className="relative">
                    <t.icon size={22} strokeWidth={isActive ? 2.4 : 1.8} />
                    {t.to === "/workout" && active && <span className="absolute -right-1 -top-1 size-2 rounded-full bg-lime" />}
                  </span>
                  {t.label}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
