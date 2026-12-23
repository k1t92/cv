"use client";
import { useEffect, useRef } from "react";

/**
 * Display lines set edge to edge whose letters change width like bars on an equaliser.
 * The bump follows the pointer; the total width of a line stays the same, so nothing around it moves.
 */
export function Equalizer({ lines, className = "" }: { lines: string[]; className?: string }) {
  const root = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const el = root.current!;
    const rows = [...el.querySelectorAll<HTMLElement>("[data-row]")];
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0, centre = 0.12, target = 0.12;
    const started = performance.now();

    const shape = (row: HTMLElement, c: number) => {
      const letters = [...row.children] as HTMLElement[];
      letters.forEach((l, i) => {
        const x = letters.length < 2 ? 0 : i / (letters.length - 1);
        l.style.fontStretch = `${(25 + 126 * Math.exp(-Math.pow((x - c) / 0.2, 2))).toFixed(1)}%`;
      });
    };
    const fit = () => {
      for (const row of rows) {
        shape(row, centre);
        row.style.fontSize = "100px";
        const natural = [...row.children].reduce((w, l) => w + l.getBoundingClientRect().width, 0);
        row.style.fontSize = `${Math.min((el.clientWidth / natural) * 98, innerHeight * 0.5)}px`;
      }
    };
    const tick = (now: number) => {
      const intro = (now - started) / 1900;
      if (intro < 1) target = 0.12 + 0.76 * (0.5 - 0.5 * Math.cos(intro * Math.PI * 2));
      centre += (target - centre) * 0.12;
      rows.forEach((r, i) => shape(r, i % 2 ? 1 - centre : centre));
      frame = intro < 1 || Math.abs(target - centre) > 0.002 ? requestAnimationFrame(tick) : 0;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const b = el.getBoundingClientRect();
      target = Math.min(1, Math.max(0, (e.clientX - b.left) / b.width));
      frame ||= requestAnimationFrame(tick);
    };
    fit();
    document.fonts.ready.then(() => { fit(); el.style.visibility = "visible"; if (!still) { frame ||= requestAnimationFrame(tick); addEventListener("pointermove", move); } });
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => { cancelAnimationFrame(frame); ro.disconnect(); removeEventListener("pointermove", move); };
  }, []);

  return (
    <h1 ref={root} data-fit style={{ visibility: "hidden" }} aria-label={lines.join(" ")} className={`overflow-hidden ${className}`}>
      {lines.map((line) => (
        <span key={line} data-row aria-hidden className="flex justify-between text-[12vw] leading-[0.8] font-[900] uppercase">
          {[...line].map((c, i) => <span key={i}>{c}</span>)}
        </span>
      ))}
    </h1>
  );
}
