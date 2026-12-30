import type { TimerState } from "./types";

/**
 * Таймер отдыха живёт вне React и вне экрана: хранит время окончания (а не «сколько осталось»),
 * поэтому продолжает идти при переходах между экранами, перезагрузке и сворачивании приложения.
 */
let KEY = "gymtrack.timer";
type Listener = () => void;
const listeners = new Set<Listener>();
let state: TimerState | null = null;
let tick: ReturnType<typeof setInterval> | null = null;
let fired = false;

/** У каждого профиля свой таймер. Вызывается при запуске, до первого рендера. */
export function initTimer(key: string) {
  KEY = key;
  state = load();
  // Таймер, закончившийся пока приложение было закрыто, при открытии не «звенит» повторно.
  fired = !!state && state.endsAt != null && state.endsAt < Date.now() - 3000;
}

function load(): TimerState | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as TimerState) : null;
  } catch {
    return null;
  }
}

function save() {
  try {
    if (state) localStorage.setItem(KEY, JSON.stringify(state));
    else localStorage.removeItem(KEY);
  } catch { /* приватный режим — таймер работает только в памяти */ }
}

function emit() {
  for (const l of listeners) l();
}

function ensureTick() {
  if (tick || typeof window === "undefined") return;
  tick = setInterval(() => {
    if (!state) return;
    if (state.endsAt != null && Date.now() >= state.endsAt && !fired) {
      fired = true;
      onFinish?.(state);
    }
    emit();
  }, 250);
}

let onFinish: ((s: TimerState) => void) | null = null;
export function setTimerFinishHandler(fn: (s: TimerState) => void) {
  onFinish = fn;
}

export function timerSubscribe(l: Listener) {
  listeners.add(l);
  ensureTick();
  return () => listeners.delete(l);
}

export function timerSnapshot(): TimerState | null {
  return state;
}

/** Секунд осталось (может быть отрицательным — «перебор» отдыха). */
export function timerLeft(s: TimerState | null, now = Date.now()): number {
  if (!s) return 0;
  if (s.endsAt == null) return s.pausedLeft ?? 0;
  return Math.ceil((s.endsAt - now) / 1000);
}

function set(next: TimerState | null) {
  state = next;
  save();
  emit();
}

export function startTimer(sec: number, label: string) {
  fired = false;
  set({ endsAt: Date.now() + sec * 1000, pausedLeft: null, total: sec, label });
  ensureTick();
}

export function pauseTimer() {
  if (!state || state.endsAt == null) return;
  set({ ...state, pausedLeft: Math.max(0, timerLeft(state)), endsAt: null });
}

export function resumeTimer() {
  if (!state || state.endsAt != null) return;
  fired = false;
  set({ ...state, endsAt: Date.now() + (state.pausedLeft ?? 0) * 1000, pausedLeft: null });
}

export function addTime(sec: number) {
  if (!state) return;
  if (state.endsAt == null) set({ ...state, pausedLeft: (state.pausedLeft ?? 0) + sec, total: state.total + sec });
  else {
    const base = Math.max(state.endsAt, Date.now());
    if (base + sec * 1000 > Date.now()) fired = false;
    set({ ...state, endsAt: base + sec * 1000, total: state.total + sec });
  }
}

export function stopTimer() {
  set(null);
}

// ───────── системный таймер iPhone через приложение «Команды»
export const DEFAULT_SHORTCUT = "GymTimer";

export function shortcutUrl(sec: number, name = DEFAULT_SHORTCUT): string {
  return `shortcuts://run-shortcut?name=${encodeURIComponent(name || DEFAULT_SHORTCUT)}&input=text&text=${Math.max(1, Math.round(sec))}`;
}

/** Запускает команду, которая ставит системный таймер на `sec` секунд. */
export function runSystemTimer(sec: number, name?: string) {
  window.location.href = shortcutUrl(sec, name);
}

// ───────── звук: iOS разрешает звук только после жеста пользователя, поэтому
// AudioContext «разблокируется» при нажатии DONE.
let ctx: AudioContext | null = null;
export function unlockAudio() {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx ??= new AC();
    if (ctx.state === "suspended") void ctx.resume();
  } catch { /* без звука */ }
}

export function beep() {
  if (!ctx) return;
  const t0 = ctx.currentTime;
  [0, 0.25, 0.5].forEach((dt, i) => {
    const o = ctx!.createOscillator();
    const g = ctx!.createGain();
    o.type = "sine";
    o.frequency.value = i === 2 ? 1320 : 880;
    g.gain.setValueAtTime(0.0001, t0 + dt);
    g.gain.exponentialRampToValueAtTime(0.4, t0 + dt + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.2);
    o.connect(g).connect(ctx!.destination);
    o.start(t0 + dt);
    o.stop(t0 + dt + 0.22);
  });
}
