import { Pause, Play } from "lucide-react";
import { useState } from "react";
import { PHOTO_IDS, photoUrl } from "@/data/photos";
import type { Exercise } from "@/lib/types";
import { MovementDemo, MovementFrames } from "./MovementDemo";
import { cx } from "./ui";

export const hasPhoto = (id: string) => PHOTO_IDS.has(id);

/**
 * Анимация техники из двух реальных кадров: плавная смена положения 1 ↔ 2 с паузами.
 * Нет фото — показываем SVG-схему движения.
 */
export function ExerciseMedia({ e, className, controls = true }: { e: Exercise; className?: string; controls?: boolean }) {
  const [paused, setPaused] = useState(false);
  if (!hasPhoto(e.id)) return <MovementDemo pattern={e.pattern} equipment={e.equipment} className={cx("w-full", className)} />;
  return (
    <div className={cx("relative overflow-hidden rounded-2xl bg-surface-2", className)}>
      <img src={photoUrl(e.id, 0)} alt={`${e.name}: положение 1`} className="absolute inset-0 h-full w-full object-cover" />
      <img src={photoUrl(e.id, 1)} alt={`${e.name}: положение 2`} className={cx("anim-swap absolute inset-0 h-full w-full object-cover", paused && "[animation-play-state:paused]")} />
      {controls && (
        <button onClick={(ev) => { ev.stopPropagation(); setPaused(!paused); }} aria-label={paused ? "Продолжить" : "Пауза"}
          className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-black/60 text-white backdrop-blur">
          {paused ? <Play size={14} /> : <Pause size={14} />}
        </button>
      )}
    </div>
  );
}

/** Статичные кадры. */
export function ExerciseFrames({ e }: { e: Exercise }) {
  if (!hasPhoto(e.id)) return <MovementFrames pattern={e.pattern} equipment={e.equipment} />;
  return (
    <div className="grid grid-cols-2 gap-2">
      {([0, 1] as const).map((i) => (
        <figure key={i} className="overflow-hidden rounded-xl bg-surface-2">
          <img src={photoUrl(e.id, i)} alt={`${e.name}: положение ${i + 1}`} loading="lazy" className="aspect-[3/2] w-full object-cover" />
          <figcaption className="py-1.5 text-center text-[11px] font-semibold uppercase tracking-wider text-muted">Положение {i + 1}</figcaption>
        </figure>
      ))}
    </div>
  );
}
