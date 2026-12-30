import { ChevronRight, History as HistoryIcon, Minus, Scale, TrendingDown, TrendingUp } from "lucide-react";
import { useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Badge, Card, Page, SectionTitle, Segmented, Stat, cx } from "@/components/ui";
import { db } from "@/lib/db";
import { useExerciseMap, useSessions, useSettings, useTemplates } from "@/lib/hooks";
import { e1rm, exerciseHistory, fmtDate, fmtKg, inCalibration, recommend, records, sessionSetCount, sessionVolume, startOfWeek, doneSessions, plural, type ExerciseEntry, REC_LABEL } from "@/lib/logic";
import { useLiveQuery } from "dexie-react-hooks";

export type Range = "7" | "30" | "90" | "180" | "all";
export const RANGES_EXPORT: { value: Range; label: string }[] = [{ value: "7", label: "7д" }, { value: "30", label: "30д" }, { value: "90", label: "3м" }, { value: "180", label: "6м" }, { value: "all", label: "Всё" }];
export const since = (r: Range) => (r === "all" ? 0 : Date.now() - Number(r) * 86_400_000);

type Metric = "weight" | "e1rm" | "reps" | "volume";
const METRICS: { value: Metric; label: string; unit: string }[] = [
  { value: "weight", label: "Вес", unit: "кг" }, { value: "e1rm", label: "1ПМ", unit: "кг" }, { value: "reps", label: "Повторы", unit: "" }, { value: "volume", label: "Объём", unit: "кг" },
];

const axis = { stroke: "#5c5c62", fontSize: 11, tickLine: false, axisLine: false } as const;

function ChartTip({ active, payload, unit }: { active?: boolean; payload?: { payload: { label: string; value: number; sub?: string } }[]; unit: string }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-xl bg-surface-3 px-3 py-2 text-xs shadow-xl ring-1 ring-white/10">
      <div className="text-muted">{p.label}</div>
      <div className="text-sm font-bold text-ink tabular">{p.value.toLocaleString("ru-RU", { maximumFractionDigits: 1 })}{unit ? ` ${unit}` : ""}</div>
      {p.sub && <div className="text-muted tabular">{p.sub}</div>}
    </div>
  );
}

export function LineSeries({ data, unit, height = 200, bars }: { data: { label: string; value: number; sub?: string }[]; unit: string; height?: number; bars?: boolean }) {
  if (data.length === 0) return <div className="grid place-items-center text-sm text-muted" style={{ height }}>Нет данных за период</div>;
  return (
    <ResponsiveContainer width="100%" height={height}>
      {bars ? (
        <BarChart data={data} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#ffffff" strokeOpacity={0.06} />
          <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={16} />
          <YAxis {...axis} allowDecimals={false} width={44} />
          <Tooltip content={<ChartTip unit={unit} />} cursor={{ fill: "#ffffff", fillOpacity: 0.04 }} />
          <Bar dataKey="value" fill="var(--color-lime)" radius={[4, 4, 0, 0]} maxBarSize={28} />
        </BarChart>
      ) : (
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="lg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#c6ff3d" stopOpacity={0.28} /><stop offset="1" stopColor="#c6ff3d" stopOpacity={0} /></linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="#ffffff" strokeOpacity={0.06} />
          <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={20} />
          <YAxis {...axis} domain={["auto", "auto"]} width={44} />
          <Tooltip content={<ChartTip unit={unit} />} cursor={{ stroke: "#8e8e93", strokeDasharray: "3 3" }} />
          <Area type="monotone" dataKey="value" stroke="var(--color-lime)" strokeWidth={2} fill="url(#lg)" dot={{ r: 3.5, fill: "#c6ff3d", stroke: "#141416", strokeWidth: 2 }} activeDot={{ r: 6, stroke: "#141416", strokeWidth: 2 }} isAnimationActive={false} />
        </AreaChart>
      )}
    </ResponsiveContainer>
  );
}

function metricValue(h: ExerciseEntry, m: Metric): number {
  if (m === "weight") return h.topWeight;
  if (m === "e1rm") return Math.round(h.bestE1rm * 10) / 10;
  if (m === "reps") return h.totalReps;
  return h.volume;
}

export function ExerciseChart({ history, range, metric }: { history: ExerciseEntry[]; range: Range; metric: Metric }) {
  const from = since(range);
  const data = history.filter((h) => h.date >= from).slice().reverse().map((h) => ({
    label: fmtDate(h.date), value: metricValue(h, metric), sub: h.sets.map((s) => `${s.weight}×${s.reps}`).join(" "),
  }));
  return <LineSeries data={data} unit={METRICS.find((x) => x.value === metric)!.unit} />;
}

type Tab = "exercises" | "overview";

export default function Progress() {
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const tab = (sp.get("tab") as Tab) ?? "exercises";
  const range = (sp.get("range") as Range) ?? "90";
  const metric = (sp.get("m") as Metric) ?? "weight";
  const set = (k: string, v: string) => setSp((p) => { const n = new URLSearchParams(p); n.set(k, v); return n; }, { replace: true });
  const sessions = useSessions() ?? [];
  const ex = useExerciseMap();
  const templates = useTemplates();
  const settings = useSettings();
  const body = useLiveQuery(() => db.body.orderBy("date").toArray()) ?? [];
  const done = doneSessions(sessions);

  // упражнения с историей, последние выполненные первыми
  const exIds = useMemo(() => {
    const seen = new Map<string, number>();
    for (const s of done) for (const l of s.exercises) if (l.sets.some((x) => x.done) && !seen.has(l.exerciseId)) seen.set(l.exerciseId, s.startedAt);
    return [...seen.keys()];
  }, [done]);
  const selected = sp.get("ex") && exIds.includes(sp.get("ex")!) ? sp.get("ex")! : exIds[0];
  const history = useMemo(() => (selected ? exerciseHistory(sessions, selected) : []), [sessions, selected]);
  const from = since(range);
  const inRange = history.filter((h) => h.date >= from);
  const rec = records(history);
  const target = templates.flatMap((t) => t.items).find((i) => i.exerciseId === selected);
  const calibrating = inCalibration(settings, sessions);

  const summary = useMemo(() => exIds.map((id) => {
    const h = exerciseHistory(sessions, id).filter((x) => x.date >= from);
    const first = h[h.length - 1], last = h[0];
    const delta = first && last && h.length > 1 ? last.bestE1rm - first.bestE1rm : 0;
    const t = templates.flatMap((x) => x.items).find((i) => i.exerciseId === id);
    const r = t && h.length ? recommend(exerciseHistory(sessions, id), t, ex.get(id)?.increment ?? 2.5, calibrating) : null;
    return { id, n: h.length, delta, pct: first ? (delta / first.bestE1rm) * 100 : 0, rec: r };
  }).filter((x) => x.n > 0), [exIds, sessions, from, templates, ex, calibrating]);

  return (
    <Page title="Progress" right={<button onClick={() => nav("/history")} className="flex items-center gap-1.5 rounded-full bg-surface-2 px-3.5 py-2 text-sm font-semibold"><HistoryIcon size={15} />История</button>}>
      <Segmented value={tab} onChange={(v) => set("tab", v)} options={[{ value: "exercises", label: "Упражнения" }, { value: "overview", label: "Общее" }]} />
      <Segmented className="mt-2" value={range} onChange={(v) => set("range", v)} options={RANGES_EXPORT} />

      {tab === "exercises" ? (
        exIds.length === 0 ? (
          <Card className="mt-4"><p className="text-sm text-muted">Графики появятся после первой сохранённой тренировки.</p></Card>
        ) : (
          <>
            <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4">
              {exIds.map((id) => (
                <button key={id} onClick={() => set("ex", id)} className={cx("h-9 shrink-0 rounded-full px-3.5 text-sm font-semibold", id === selected ? "bg-ink text-black" : "bg-surface-2 text-muted")}>{ex.get(id)?.name ?? id}</button>
              ))}
            </div>
            <Card className="mt-3">
              <div className="mb-3 flex items-start justify-between gap-2">
                <button onClick={() => nav(`/exercises/${selected}`)} className="text-left"><div className="font-bold">{ex.get(selected)?.name}</div><div className="text-xs text-muted">{inRange.length} {plural(inRange.length, "тренировка", "тренировки", "тренировок")} за период</div></button>
              </div>
              <Segmented value={metric} onChange={(v) => set("m", v)} options={METRICS.map((m) => ({ value: m.value, label: m.label }))} className="mb-3" />
              <ExerciseChart history={history} range={range} metric={metric} />
            </Card>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              <Stat label="Лучший вес" value={fmtKg(rec.maxWeight?.weight)} hint={rec.maxWeight ? `× ${rec.maxWeight.reps} · ${fmtDate(rec.maxWeight.date)}` : undefined} />
              <Stat label="Расчётный 1ПМ" value={fmtKg(Math.round((rec.bestE1rm?.value ?? 0) * 10) / 10)} hint={rec.bestE1rm ? `${rec.bestE1rm.weight}×${rec.bestE1rm.reps}` : undefined} accent />
              <Stat label="Последняя" value={history[0] ? history[0].sets.map((s) => s.reps).join("/") : "—"} hint={history[0] ? `${fmtKg(history[0].topWeight)} · ${fmtDate(history[0].date)}` : undefined} />
              <Stat label="Предыдущая" value={history[1] ? history[1].sets.map((s) => s.reps).join("/") : "—"} hint={history[1] ? `${fmtKg(history[1].topWeight)} · ${fmtDate(history[1].date)}` : undefined} />
            </div>
            {target && history.length > 0 && (() => {
              const r = recommend(history, target, ex.get(selected)?.increment ?? 2.5, calibrating);
              return <Card className="mt-2.5"><div className="text-sm font-bold">{r.title}</div><p className="mt-1 text-sm text-muted">{r.detail}</p></Card>;
            })()}

            <SectionTitle>Все упражнения · изменение 1ПМ</SectionTitle>
            <Card className="divide-y divide-line p-0">
              {summary.map((x) => {
                const Icon = x.n < 2 ? Minus : x.delta > 0.01 ? TrendingUp : x.delta < -0.01 ? TrendingDown : Minus;
                return (
                  <button key={x.id} onClick={() => { set("ex", x.id); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                    <Icon size={18} className={x.delta > 0.01 ? "text-lime" : x.delta < -0.01 ? "text-danger" : "text-dim"} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{ex.get(x.id)?.name ?? x.id}</div>
                      {x.rec && <div className="mt-0.5"><Badge tone={x.rec.kind === "increase" ? "lime" : x.rec.kind === "recovery" ? "warn" : "default"}>{REC_LABEL[x.rec.kind]}</Badge></div>}
                    </div>
                    <span className={cx("text-sm font-bold tabular", x.delta > 0.01 ? "text-lime" : x.delta < -0.01 ? "text-danger" : "text-muted")}>{x.n < 2 ? "—" : `${x.delta > 0 ? "+" : ""}${x.delta.toFixed(1)} кг`}</span>
                    <ChevronRight size={16} className="text-dim" />
                  </button>
                );
              })}
            </Card>
          </>
        )
      ) : (
        <Overview done={done.filter((s) => s.startedAt >= from)} body={body.filter((b) => b.weight != null && new Date(b.date).getTime() >= from)} range={range} />
      )}
    </Page>
  );
}

function Overview({ done, body, range }: { done: ReturnType<typeof doneSessions>; body: { date: string; weight?: number }[]; range: Range }) {
  const nav = useNavigate();
  const asc = [...done].reverse();
  const weeks = new Map<number, { n: number; sets: number }>();
  for (const s of asc) {
    const w = startOfWeek(s.startedAt);
    const v = weeks.get(w) ?? { n: 0, sets: 0 };
    v.n++; v.sets += sessionSetCount(s);
    weeks.set(w, v);
  }
  const weekData = [...weeks.entries()].map(([w, v]) => ({ label: fmtDate(w), value: v.n, sets: v.sets }));
  const volData = asc.map((s) => ({ label: fmtDate(s.startedAt), value: sessionVolume(s), sub: `Workout ${s.workoutId} · ${sessionSetCount(s)} подходов` }));
  const totalVol = done.reduce((a, s) => a + sessionVolume(s), 0);
  const totalSets = done.reduce((a, s) => a + sessionSetCount(s), 0);
  let prCount = 0;
  // рекорды за период: подходы, побившие лучший 1ПМ до них
  const best = new Map<string, number>();
  for (const s of asc) for (const l of s.exercises) for (const x of l.sets) {
    if (!x.done || x.warmup || x.weight == null || !x.reps) continue;
    const v = e1rm(x.weight, x.reps), b = best.get(l.exerciseId);
    if (b != null && v > b + 0.01) prCount++;
    if (b == null || v > b) best.set(l.exerciseId, v);
  }
  return (
    <div className="mt-4">
      <div className="grid grid-cols-2 gap-2.5">
        <Stat label="Тренировок" value={done.length} accent />
        <Stat label="Подходов" value={totalSets} />
        <Stat label="Объём" value={`${(totalVol / 1000).toFixed(1)} т`} />
        <Stat label="Рекордов (1ПМ)" value={prCount} hint="побитых за период" />
      </div>
      <SectionTitle>Тренировки по неделям</SectionTitle>
      <Card><LineSeries data={weekData} unit="" bars height={170} /></Card>
      <SectionTitle>Подходы по неделям</SectionTitle>
      <Card><LineSeries data={weekData.map((w) => ({ label: w.label, value: w.sets }))} unit="" bars height={170} /></Card>
      <SectionTitle>Объём за тренировку</SectionTitle>
      <Card><LineSeries data={volData} unit="кг" /></Card>
      <SectionTitle right={<button onClick={() => nav("/body")} className="text-xs font-semibold text-lime">Тело →</button>}>Вес тела</SectionTitle>
      <Card>
        {body.length ? <LineSeries data={body.map((b) => ({ label: fmtDate(new Date(b.date + "T12:00").getTime()), value: b.weight! }))} unit="кг" /> : (
          <button onClick={() => nav("/body")} className="flex w-full items-center gap-3 text-left text-sm text-muted"><Scale size={18} className="text-lime" />Записей веса за период нет — добавить</button>
        )}
      </Card>
      {range === "7" && done.length === 0 && <p className="mt-3 text-center text-xs text-dim">За 7 дней тренировок нет</p>}
    </div>
  );
}
