import { useEffect, useRef, useState } from "react";
import type { Equipment, Pattern } from "@/lib/types";
import { cx } from "./ui";

/**
 * Анимированная схема техники: фигура в профиль (или анфас), суставы считаются
 * обратной кинематикой из положения таза, наклона корпуса, кистей и стоп.
 * Это схема траектории, а не фото: показывает исходное положение → движение → финиш.
 */
type V = [number, number];
interface Pose {
  hip: V;
  t: number;            // направление корпуса от таза к плечам, град (0 вниз, 90 вперёд, 180 вверх)
  hand: V;              // цель кисти (абсолютная) или смещение от плеча при handRel
  foot: V;
  foot2?: V;            // вторая нога (выпады)
  toe?: V;
}
interface Def {
  view?: "side" | "front";
  a: Pose;              // исходное положение
  b: Pose;              // конечное положение
  eb?: 1 | -1;          // сторона сгиба локтя
  kb?: 1 | -1;          // сторона сгиба колена
  kb2?: 1 | -1;
  handRel?: boolean;
  noArms?: boolean;
  load?: "bar" | "db" | "back" | "hip" | "none";
  cable?: V;            // точка крепления троса
  props?: React.ReactNode;
  hold?: "bottom" | "top";
  platform?: boolean;    // платформа под стопами, двигается вместе с ними
}

const L = { torso: 46, ua: 26, fa: 24, th: 34, sh: 33 };
const dir = (a: number): V => [Math.sin((a * Math.PI) / 180), Math.cos((a * Math.PI) / 180)];
const add = (p: V, d: V, k: number): V => [p[0] + d[0] * k, p[1] + d[1] * k];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpV = (a: V, b: V, t: number): V => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

function ik(root: V, target: V, l1: number, l2: number, bend: 1 | -1): V {
  let dx = target[0] - root[0], dy = target[1] - root[1];
  let d = Math.hypot(dx, dy) || 0.001;
  const max = l1 + l2 - 0.5, min = Math.abs(l1 - l2) + 0.5;
  if (d > max) { dx *= max / d; dy *= max / d; d = max; }
  if (d < min) { dx *= min / d; dy *= min / d; d = min; }
  const a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const base = Math.atan2(dy, dx) + bend * a;
  return [root[0] + Math.cos(base) * l1, root[1] + Math.sin(base) * l1];
}

const G = 150; // уровень пола
const rect = (x: number, y: number, w: number, h: number, k?: string) => <rect key={k ?? `${x}${y}`} x={x} y={y} width={w} height={h} rx={2} />;
const bench = (x: number, y: number, w: number) => <g key="bench">{rect(x, y, w, 5)}{rect(x + 6, y + 5, 3, G - y - 5, "l1")}{rect(x + w - 9, y + 5, 3, G - y - 5, "l2")}</g>;
const seat = (x: number, y: number, back?: { x: number; top: number; tilt?: number }) => (
  <g key="seat">{rect(x - 14, y, 30, 5)}{rect(x - 1, y + 5, 3, G - y - 5, "post")}
    {back && <line x1={back.x} y1={y + 2} x2={back.x + (back.tilt ?? 0)} y2={back.top} strokeWidth={5} strokeLinecap="round" />}</g>
);

const DEFS: Partial<Record<Pattern, Def>> = {
  benchFlat: {
    a: { hip: [124, 105], t: 270, hand: [80, 50], foot: [154, 147] },
    b: { hip: [124, 105], t: 270, hand: [86, 92], foot: [154, 147] },
    eb: 1, kb: -1, load: "bar", props: bench(52, 109, 82),
  },
  benchIncline: {
    a: { hip: [122, 112], t: 235, hand: [88, 36], foot: [152, 147] },
    b: { hip: [122, 112], t: 235, hand: [100, 80], foot: [152, 147] },
    eb: 1, kb: -1, props: <g key="ib"><line x1={128} y1={118} x2={74} y2={80} strokeWidth={5} strokeLinecap="round" />{rect(112, 116, 26, 5)}{rect(122, 121, 3, 29)}</g>,
  },
  machinePress: {
    a: { hip: [72, 112], t: 184, hand: [92, 70], foot: [106, 147] },
    b: { hip: [72, 112], t: 184, hand: [118, 68], foot: [106, 147] },
    eb: 1, kb: -1, props: seat(72, 116, { x: 64, top: 56, tilt: -3 }), load: "none",
  },
  flyMachine: {
    a: { hip: [72, 112], t: 182, hand: [42, 76], foot: [106, 147] },
    b: { hip: [72, 112], t: 182, hand: [108, 72], foot: [106, 147] },
    eb: -1, kb: -1, props: seat(72, 116, { x: 64, top: 56, tilt: -2 }),
  },
  cableFly: {
    a: { hip: [95, 82], t: 168, hand: [60, 46], foot: [104, 147], foot2: [80, 147] },
    b: { hip: [95, 82], t: 168, hand: [126, 96], foot: [104, 147], foot2: [80, 147] },
    eb: 1, kb: -1, kb2: -1, cable: [24, 20], props: rect(18, 10, 6, 140, "post"),
  },
  rowOneArm: {
    a: { hip: [66, 84], t: 96, hand: [112, 128], foot: [70, 147] },
    b: { hip: [66, 84], t: 96, hand: [94, 90], foot: [70, 147] },
    eb: 1, kb: -1, load: "db", props: bench(110, 112, 60),
  },
  rowMachine: {
    a: { hip: [70, 112], t: 180, hand: [116, 76], foot: [104, 147] },
    b: { hip: [70, 112], t: 180, hand: [90, 92], foot: [104, 147] },
    eb: 1, kb: -1, props: <g key="rm">{seat(70, 116)}{rect(96, 66, 5, 34, "pad")}</g>,
  },
  rowCable: {
    a: { hip: [58, 128], t: 172, hand: [112, 96], foot: [126, 124] },
    b: { hip: [58, 128], t: 178, hand: [84, 110], foot: [126, 124] },
    eb: -1, kb: -1, cable: [176, 118], props: <g key="rc">{rect(40, 132, 60, 5)}{rect(126, 112, 5, 26, "plat")}{rect(176, 60, 6, 90, "post")}</g>,
  },
  pulldown: {
    a: { hip: [80, 112], t: 192, hand: [80, 10], foot: [112, 147] },
    b: { hip: [80, 112], t: 196, hand: [80, 62], foot: [112, 147] },
    eb: 1, kb: -1, cable: [80, -14], load: "none", props: <g key="pd">{seat(80, 116)}{rect(98, 100, 14, 6, "kp")}</g>,
  },
  lateralRaise: {
    view: "front",
    a: { hip: [100, 81], t: 180, hand: [118, 126], foot: [108, 147] },
    b: { hip: [100, 81], t: 180, hand: [160, 40], foot: [108, 147] },
    eb: 1, load: "db",
  },
  lateralMachine: {
    view: "front",
    a: { hip: [100, 81], t: 180, hand: [122, 112], foot: [108, 147] },
    b: { hip: [100, 81], t: 180, hand: [158, 42], foot: [108, 147] },
    eb: 1,
  },
  shoulderPress: {
    view: "front",
    a: { hip: [100, 81], t: 180, hand: [138, 26], foot: [110, 147] },
    b: { hip: [100, 81], t: 180, hand: [114, -14], foot: [110, 147] },
    eb: 1, load: "db",
  },
  curl: {
    a: { hip: [95, 81], t: 180, hand: [99, 128], foot: [97, 147] },
    b: { hip: [95, 81], t: 180, hand: [108, 42], foot: [97, 147] },
    eb: 1, load: "db",
  },
  pushdown: {
    a: { hip: [95, 81], t: 172, hand: [112, 50], foot: [97, 147] },
    b: { hip: [95, 81], t: 172, hand: [110, 104], foot: [97, 147] },
    eb: -1, cable: [116, -16], props: rect(120, -20, 6, 170, "post"),
  },
  overheadExt: {
    a: { hip: [95, 81], t: 160, hand: [96, 16], foot: [104, 147], foot2: [84, 147] },
    b: { hip: [95, 81], t: 160, hand: [142, -6], foot: [104, 147], foot2: [84, 147] },
    eb: -1, kb: -1, kb2: -1, cable: [26, 120], props: rect(18, 40, 6, 110, "post"),
  },
  squat: {
    a: { hip: [95, 81], t: 178, hand: [-6, 6], foot: [98, 147] },
    b: { hip: [76, 116], t: 140, hand: [-6, 6], foot: [98, 147] },
    handRel: true, eb: -1, kb: -1, load: "back", hold: "bottom",
  },
  legPress: {
    a: { hip: [78, 120], t: 232, hand: [12, 30], foot: [118, 98] },
    b: { hip: [78, 120], t: 232, hand: [12, 30], foot: [142, 78] },
    handRel: true, eb: 1, kb: -1, platform: true, props: <g key="lp"><line x1={50} y1={96} x2={84} y2={126} strokeWidth={5} strokeLinecap="round" />{rect(66, 126, 40, 5)}</g>,
  },
  rdl: {
    a: { hip: [95, 81], t: 180, hand: [0, 48], foot: [98, 147] },
    b: { hip: [80, 84], t: 105, hand: [0, 48], foot: [98, 147] },
    handRel: true, eb: -1, kb: -1, load: "bar",
  },
  legExtension: {
    a: { hip: [78, 112], t: 186, hand: [6, 44], foot: [112, 146] },
    b: { hip: [78, 112], t: 186, hand: [6, 44], foot: [144, 112] },
    handRel: true, eb: 1, kb: -1, props: seat(78, 116, { x: 64, top: 64, tilt: -4 }),
  },
  legCurlSeated: {
    a: { hip: [78, 112], t: 188, hand: [8, 42], foot: [144, 114] },
    b: { hip: [78, 112], t: 188, hand: [8, 42], foot: [104, 144] },
    handRel: true, eb: 1, kb: -1, props: <g key="lcs">{seat(78, 116, { x: 64, top: 64, tilt: -4 })}{rect(100, 98, 20, 5, "thighpad")}</g>,
  },
  legCurlLying: {
    a: { hip: [104, 104], t: 270, hand: [-14, 8], foot: [170, 104] },
    b: { hip: [104, 104], t: 270, hand: [-14, 8], foot: [128, 74] },
    handRel: true, eb: -1, kb: 1, props: bench(46, 109, 96),
  },
  splitSquat: {
    a: { hip: [92, 80], t: 178, hand: [2, 48], foot: [124, 147], foot2: [52, 104] },
    b: { hip: [90, 110], t: 168, hand: [2, 48], foot: [124, 147], foot2: [52, 104] },
    handRel: true, eb: -1, kb: -1, kb2: 1, load: "db", props: bench(34, 108, 34), hold: "bottom",
  },
  lunge: {
    a: { hip: [95, 81], t: 180, hand: [2, 48], foot: [100, 147], foot2: [94, 147] },
    b: { hip: [86, 110], t: 176, hand: [2, 48], foot: [118, 147], foot2: [50, 147] },
    handRel: true, eb: -1, kb: -1, kb2: 1, load: "db", hold: "bottom",
  },
  hipThrust: {
    a: { hip: [96, 132], t: 236, hand: [10, 34], foot: [128, 147] },
    b: { hip: [104, 102], t: 270, hand: [16, 2], foot: [128, 147] },
    handRel: true, eb: 1, kb: -1, load: "hip", props: rect(40, 102, 26, 48, "box"), hold: "top",
  },
  backExtension: {
    a: { hip: [100, 96], t: 340, hand: [0, 0], foot: [150, 140] },
    b: { hip: [100, 96], t: 226, hand: [0, 0], foot: [150, 140] },
    noArms: true, kb: 1, props: <g key="be"><line x1={92} y1={108} x2={112} y2={124} strokeWidth={6} strokeLinecap="round" />{rect(146, 142, 14, 5, "fp")}<line x1={104} y1={124} x2={104} y2={150} strokeWidth={4} /></g>,
  },
  calfStanding: {
    a: { hip: [95, 77], t: 180, hand: [0, 4], foot: [96, 145], toe: [110, 138] },
    b: { hip: [95, 66], t: 180, hand: [0, 4], foot: [98, 131], toe: [110, 138] },
    handRel: true, eb: -1, kb: 1, props: <g key="cs">{rect(104, 139, 30, 11)}{rect(76, 30, 34, 6, "sp")}</g>, hold: "top",
  },
  calfSeated: {
    a: { hip: [74, 112], t: 182, hand: [32, 20], foot: [112, 146], toe: [124, 139] },
    b: { hip: [74, 112], t: 182, hand: [32, 20], foot: [113, 133], toe: [124, 139] },
    handRel: true, eb: 1, kb: -1, props: <g key="cse">{seat(74, 116)}{rect(118, 140, 22, 10, "blk")}{rect(98, 96, 26, 5, "kp")}</g>, hold: "top",
  },
};

interface Joints { head: V; sh: V; el: V; ha: V; hip: V; kn: V; an: V; toe: V; kn2?: V; an2?: V; toe2?: V; sh2?: V; el2?: V; ha2?: V; hip2?: V }

function solve(def: Def, p: Pose): Joints {
  const front = def.view === "front";
  const hip = p.hip;
  if (front) {
    const sh: V = [hip[0] + 14, hip[1] - L.torso];
    const ha = p.hand;
    const el = ik(sh, ha, L.ua, L.fa, (def.eb ?? 1) as 1 | -1);
    const hipR: V = [hip[0] + 8, hip[1]];
    const an = p.foot;
    const kn = ik(hipR, an, L.th, L.sh, 1);
    const mir = (v: V): V => [2 * hip[0] - v[0], v[1]];
    return { head: [hip[0], sh[1] - 16], sh, el, ha, hip: hipR, kn, an, toe: [an[0] + 4, an[1] + 2], sh2: mir(sh), el2: mir(el), ha2: mir(ha), hip2: mir(hipR), kn2: mir(kn), an2: mir(an), toe2: [mir(an)[0] - 4, an[1] + 2] };
  }
  const td = dir(p.t);
  const sh = add(hip, td, L.torso);
  const head = add(sh, td, 15);
  const ha: V = def.handRel ? [sh[0] + p.hand[0], sh[1] + p.hand[1]] : p.hand;
  const el = ik(sh, ha, L.ua, L.fa, (def.eb ?? -1) as 1 | -1);
  const kn = ik(hip, p.foot, L.th, L.sh, (def.kb ?? 1) as 1 | -1);
  const toe = p.toe ?? [p.foot[0] + 11, p.foot[1] + 1];
  const j: Joints = { head, sh, el, ha, hip, kn, an: p.foot, toe };
  if (p.foot2) {
    j.an2 = p.foot2;
    j.kn2 = ik(hip, p.foot2, L.th, L.sh, (def.kb2 ?? 1) as 1 | -1);
    j.toe2 = [p.foot2[0] + 10, p.foot2[1] + 1];
  }
  return j;
}

function pose(def: Def, t: number): Pose {
  const { a, b } = def;
  return {
    hip: lerpV(a.hip, b.hip, t), t: lerp(a.t, b.t, t), hand: lerpV(a.hand, b.hand, t), foot: lerpV(a.foot, b.foot, t),
    foot2: a.foot2 && b.foot2 ? lerpV(a.foot2, b.foot2, t) : undefined,
    toe: a.toe && b.toe ? lerpV(a.toe, b.toe, t) : undefined,
  };
}

const ln = (p: V, q: V, w: number, c: string, k?: string) => <line key={k} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke={c} strokeWidth={w} strokeLinecap="round" />;

function Figure({ def, j, equipment }: { def: Def; j: Joints; equipment: Equipment }) {
  const body = "#e9e9ee", far = def.view === "front" ? body : "#6b6b73", acc = "var(--color-lime)";
  const eqKind = equipment === "barbell" || equipment === "smith" ? "bar" : equipment === "dumbbell" ? "db" : "none";
  const loadAt = (p: V, k: string) => {
    const kind = def.load === "back" || def.load === "hip" ? eqKind : (def.load ?? eqKind);
    if (kind === "bar") return <circle key={k} cx={p[0]} cy={p[1]} r={13} fill="none" stroke={acc} strokeWidth={4} />;
    if (kind === "db") return <g key={k}><circle cx={p[0]} cy={p[1]} r={6} fill={acc} /></g>;
    return <circle key={k} cx={p[0]} cy={p[1]} r={3.5} fill={acc} />;
  };
  return (
    <g>
      {def.cable && ln(def.cable, j.ha, 1.5, "#8e8e93", "cable")}
      {def.cable && def.view !== "front" && <circle cx={def.cable[0]} cy={def.cable[1]} r={4} fill="#5c5c62" />}
      {/* дальние конечности */}
      {j.kn2 && j.an2 && <g>{ln(j.hip2 ?? j.hip, j.kn2, 9, far)}{ln(j.kn2, j.an2, 8, far)}{ln(j.an2, j.toe2!, 6, far)}</g>}
      {j.sh2 && j.el2 && j.ha2 && !def.noArms && <g>{ln(j.sh2, j.el2, 7.5, far)}{ln(j.el2, j.ha2, 6.5, far)}</g>}
      {/* корпус и голова */}
      {def.view === "front"
        ? <path d={`M${j.sh2![0]} ${j.sh[1]} L${j.sh[0]} ${j.sh[1]} L${j.hip[0] + 2} ${j.hip[1]} L${j.hip2![0] - 2} ${j.hip[1]} Z`} fill={body} stroke={body} strokeWidth={6} strokeLinejoin="round" />
        : ln(j.hip, j.sh, 15, body)}
      <circle cx={j.head[0]} cy={j.head[1]} r={9} fill={body} />
      {/* ближние конечности */}
      {ln(j.hip, j.kn, 11, body)}{ln(j.kn, j.an, 9, body)}{ln(j.an, j.toe, 6, body)}
      {!def.noArms && <g>{ln(j.sh, j.el, 8, body)}{ln(j.el, j.ha, 7, body)}</g>}
      {def.noArms && <circle cx={(j.sh[0] + j.hip[0]) / 2 + (j.sh[0] - j.hip[0]) * 0.3} cy={(j.sh[1] + j.hip[1]) / 2 + (j.sh[1] - j.hip[1]) * 0.3} r={4} fill={body} />}
      {def.load === "back" ? loadAt([j.sh[0] - 4, j.sh[1] + 2], "lb") : def.load === "hip" ? loadAt([j.hip[0] + 2, j.hip[1] - 10], "lh") : !def.noArms && loadAt(j.ha, "lh1")}
      {def.view === "front" && j.ha2 && (def.load ?? eqKind) !== "none" && loadAt(j.ha2, "lh2")}
      {def.platform && (() => { const dx = j.an[0] - j.hip[0], dy = j.an[1] - j.hip[1], d = Math.hypot(dx, dy) || 1; const nx = (-dy / d) * 16, ny = (dx / d) * 16, px = j.an[0] + (dx / d) * 5, py = j.an[1] + (dy / d) * 5; return <line x1={px - nx} y1={py - ny} x2={px + nx} y2={py + ny} stroke="#5c5c62" strokeWidth={5} strokeLinecap="round" />; })()}
    </g>
  );
}

const ease = (x: number) => 0.5 - Math.cos(Math.PI * x) / 2;

export function hasDemo(p: Pattern) {
  return !!DEFS[p];
}

export function MovementDemo({ pattern, equipment, className, playing = true }: { pattern: Pattern; equipment: Equipment; className?: string; playing?: boolean }) {
  const def = DEFS[pattern];
  const [t, setT] = useState(0);
  const raf = useRef(0);
  useEffect(() => {
    if (!def || !playing || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const period = 3200;
    const t0 = performance.now();
    const loop = (now: number) => {
      // 0→1 (концентрика/эксцентрика) с паузами в крайних точках
      const ph = ((now - t0) % period) / period;
      const x = ph < 0.1 ? 0 : ph < 0.45 ? (ph - 0.1) / 0.35 : ph < 0.6 ? 1 : ph < 0.95 ? 1 - (ph - 0.6) / 0.35 : 0;
      setT(ease(x));
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf.current);
  }, [def, playing]);
  if (!def) {
    return <div className={cx("grid place-items-center rounded-2xl bg-surface-2 text-center text-sm text-muted", className)}><div className="p-6">Демонстрация для этого упражнения не добавлена.<br />Смотри текстовую инструкцию ниже.</div></div>;
  }
  return (
    <svg viewBox="0 -24 200 180" className={cx("rounded-2xl bg-surface-2", className)} role="img" aria-label="Анимированная схема движения">
      <defs>
        <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke="#ffffff" strokeOpacity={0.03} /></pattern>
      </defs>
      <rect x="0" y="-24" width="200" height="180" fill="url(#grid)" />
      <line x1={0} y1={G + 1} x2={200} y2={G + 1} stroke="#3a3a40" strokeWidth={2} />
      <g fill="#3a3a40" stroke="#3a3a40">{def.props}</g>
      <Figure def={def} j={solve(def, pose(def, t))} equipment={equipment} />
    </svg>
  );
}

/** Три статичных кадра: старт / середина / финиш. */
export function MovementFrames({ pattern, equipment }: { pattern: Pattern; equipment: Equipment }) {
  const def = DEFS[pattern];
  if (!def) return null;
  const frames: [number, string][] = [[0, "Старт"], [0.5, "Движение"], [1, def.hold === "bottom" ? "Нижняя точка" : "Финиш"]];
  return (
    <div className="grid grid-cols-3 gap-2">
      {frames.map(([t, label], i) => (
        <figure key={i} className="overflow-hidden rounded-xl bg-surface-2">
          <svg viewBox="0 -24 200 180" className="w-full">
            <line x1={0} y1={G + 1} x2={200} y2={G + 1} stroke="#3a3a40" strokeWidth={2} />
            <g fill="#3a3a40" stroke="#3a3a40">{def.props}</g>
            <Figure def={def} j={solve(def, pose(def, t))} equipment={equipment} />
          </svg>
          <figcaption className="pb-2 text-center text-[11px] font-semibold uppercase tracking-wider text-muted">{i + 1}. {label}</figcaption>
        </figure>
      ))}
    </div>
  );
}

