import { useState } from "react";
import type { Muscle } from "@/lib/types";
import { MUSCLE_RU } from "@/data/exercises";
import { Segmented, cx } from "./ui";

/**
 * Собственная SVG-схема мышц (вид спереди/сзади). Рисуется левая половина,
 * правая — зеркалом. Основные мышцы — ярким акцентом, второстепенные — приглушённо.
 */
type Shape = { m: Muscle; d: string };

const FRONT: Shape[] = [
  { m: "traps", d: "M91 62 C86 68 78 72 69 76 L86 78 C90 74 92 69 93 64 Z" },
  { m: "frontDelts", d: "M70 78 C63 79 58 84 57 92 C57 99 59 105 61 110 C64 101 69 93 76 87 L78 81 Z" },
  { m: "sideDelts", d: "M68 77 C58 77 51 84 50 95 C50 101 52 107 55 111 L60 110 C57 102 57 93 60 86 C62 82 65 79 68 77 Z" },
  { m: "chest", d: "M98 82 L80 82 C72 86 66 95 64 108 C66 120 76 127 88 127 C93 127 97 125 98 122 Z" },
  { m: "biceps", d: "M57 114 C51 123 49 136 50 150 C53 155 58 155 61 150 C64 139 65 125 63 114 Z" },
  { m: "forearms", d: "M50 158 C44 170 40 186 39 206 L40 222 L47 223 C50 206 55 186 60 166 L59 157 Z" },
  { m: "abs", d: "M98 130 L88 130 C86 150 86 175 88 198 C91 203 95 206 98 206 Z" },
  { m: "obliques", d: "M86 132 L72 127 C68 145 69 170 74 192 C78 197 82 200 87 201 C84 178 84 152 86 132 Z" },
  { m: "abductors", d: "M72 202 C66 208 64 218 65 230 C67 234 69 234 71 230 C72 220 74 212 78 206 Z" },
  { m: "quads", d: "M72 232 C66 252 65 280 70 308 C74 314 82 316 88 312 C91 292 92 262 90 238 C86 226 80 218 76 214 C74 220 73 226 72 232 Z" },
  { m: "adductors", d: "M98 218 L86 220 C90 232 92 250 92 270 C94 262 96 248 98 238 Z" },
  { m: "calves", d: "M73 326 C69 344 70 366 76 394 L82 394 C82 372 81 350 80 328 Z M90 326 C95 344 95 366 90 394 L86 394 C86 370 87 348 88 328 Z" },
];

const BACK: Shape[] = [
  { m: "traps", d: "M98 58 L91 60 C86 68 78 72 68 77 C78 82 86 88 92 104 L98 132 Z" },
  { m: "rearDelts", d: "M68 78 C61 80 57 86 57 94 C57 101 59 106 61 110 C64 101 70 94 78 88 C76 84 72 80 68 78 Z" },
  { m: "sideDelts", d: "M66 77 C57 78 51 85 50 95 C50 101 52 107 55 111 L59 110 C56 102 56 92 60 85 C62 81 64 79 66 77 Z" },
  { m: "upperBack", d: "M90 96 C86 90 82 88 78 90 C74 96 72 104 74 112 C80 116 88 118 95 122 Z" },
  { m: "triceps", d: "M57 112 C51 122 49 136 50 150 C53 156 59 156 62 150 C65 138 66 124 63 113 Z" },
  { m: "forearms", d: "M50 158 C44 170 40 186 39 206 L40 222 L47 223 C50 206 55 186 60 166 L59 157 Z" },
  { m: "lats", d: "M74 114 C70 128 70 150 76 176 C80 184 86 186 90 184 C90 166 92 148 96 128 C88 122 80 118 74 114 Z" },
  { m: "lowerBack", d: "M98 136 C96 152 93 168 91 186 C92 196 95 202 98 204 Z" },
  { m: "obliques", d: "M74 180 C72 188 72 196 74 204 L86 204 C84 196 84 190 86 186 Z" },
  { m: "glutes", d: "M98 206 L84 206 C72 210 66 222 68 238 C72 252 86 256 98 252 Z" },
  { m: "hamstrings", d: "M70 252 C66 270 67 292 72 312 C78 316 84 316 88 312 C92 294 94 274 96 256 C88 260 78 258 70 252 Z" },
  { m: "adductors", d: "M98 256 L96 256 C94 268 93 280 92 292 C95 282 97 270 98 262 Z" },
  { m: "calves", d: "M72 324 C66 338 67 356 74 372 C78 376 82 374 84 368 L84 328 Z M88 328 C93 340 93 356 90 370 C88 375 86 374 85 368 L85 330 Z" },
];

/** Контур тела (левая половина), по которому рисуются мышцы. */
const SILHOUETTE =
  "M100 12 C90 12 84 20 84 32 C84 42 88 50 92 54 L92 62 C86 68 76 72 66 76 C54 78 47 88 47 100 C46 118 46 136 47 152 C42 172 37 196 36 222 C34 232 34 242 37 250 L44 250 C46 242 47 234 47 224 C52 204 58 184 61 164 C63 148 64 132 64 120 C66 140 68 160 70 182 C66 196 62 212 62 230 C62 262 64 290 68 316 C66 342 68 370 74 404 C74 414 70 420 72 426 L88 426 C90 418 88 410 88 402 C92 374 94 346 92 318 C94 290 96 262 98 236 L100 236 Z";

function Half({ shapes, primary, secondary }: { shapes: Shape[]; primary: Set<Muscle>; secondary: Set<Muscle> }) {
  return (
    <>
      <path d={SILHOUETTE} fill="#1f1f23" />
      {shapes.map((s, i) => {
        const p = primary.has(s.m), sec = secondary.has(s.m);
        return <path key={i} d={s.d} fill={p ? "var(--color-lime)" : sec ? "rgb(198 255 61 / .38)" : "#34343a"} stroke="#0a0a0b" strokeWidth={0.8} strokeLinejoin="round"><title>{MUSCLE_RU[s.m]}</title></path>;
      })}
    </>
  );
}

function Figure({ view, primary, secondary }: { view: "front" | "back"; primary: Set<Muscle>; secondary: Set<Muscle> }) {
  const shapes = view === "front" ? FRONT : BACK;
  return (
    <svg viewBox="30 6 140 426" className="h-full w-full" role="img" aria-label={view === "front" ? "Вид спереди" : "Вид сзади"}>
      <Half shapes={shapes} primary={primary} secondary={secondary} />
      <g transform="translate(200 0) scale(-1 1)"><Half shapes={shapes} primary={primary} secondary={secondary} /></g>
      {view === "front" ? (
        <g stroke="#0a0a0b" strokeWidth={0.9} fill="none" opacity={0.7}>
          <path d="M89 146 H111 M88 164 H112 M88 182 H112" />
        </g>
      ) : (
        <path d="M100 60 V250" stroke="#0a0a0b" strokeWidth={1} />
      )}
      <ellipse cx={100} cy={31} rx={13} ry={17} fill="#2a2a2f" />
    </svg>
  );
}

const FRONT_SET = new Set<Muscle>(["chest", "frontDelts", "biceps", "abs", "obliques", "quads", "adductors", "abductors"]);
const BACK_SET = new Set<Muscle>(["rearDelts", "triceps", "upperBack", "lats", "lowerBack", "glutes", "hamstrings"]);

export function defaultView(primary: Muscle[]): "front" | "back" {
  const f = primary.filter((m) => FRONT_SET.has(m)).length;
  const b = primary.filter((m) => BACK_SET.has(m)).length;
  return b > f ? "back" : "front";
}

export function BodyMap({ primary, secondary, compact, className }: { primary: Muscle[]; secondary: Muscle[]; compact?: boolean; className?: string }) {
  const [view, setView] = useState<"front" | "back">(() => defaultView(primary));
  const p = new Set(primary), s = new Set(secondary);
  if (compact) {
    return (
      <div className={cx("flex gap-1", className)}>
        <div className="h-full flex-1"><Figure view="front" primary={p} secondary={s} /></div>
        <div className="h-full flex-1"><Figure view="back" primary={p} secondary={s} /></div>
      </div>
    );
  }
  return (
    <div className={className}>
      <Segmented value={view} onChange={setView} options={[{ value: "front", label: "Front View" }, { value: "back", label: "Back View" }]} />
      <div className="mx-auto mt-3 h-80 w-48"><Figure view={view} primary={p} secondary={s} /></div>
      <div className="mt-3 flex justify-center gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-lime" />Основные</span>
        <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-lime/40" />Второстепенные</span>
      </div>
    </div>
  );
}
