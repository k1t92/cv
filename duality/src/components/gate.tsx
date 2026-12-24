"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { GateCanvas } from "./gate-canvas";
import { useCrossing } from "./transition";

type Side = "hell" | "heaven";
const DOORS = {
  hell: { href: "/photography", enter: "Enter photography", lean: -1 },
  heaven: { href: "/modeling", enter: "Enter modeling", lean: 1 },
} as const;

export function Gate({ name, surname, tagline, rooms }: { name: string; surname: string; tagline: string; rooms: Record<Side, string | null> }) {
  const root = useRef<HTMLElement>(null);
  const lean = useRef(0);
  const [open, setOpen] = useState<Side | null>(null);
  const cross = useCrossing();

  function enter(e: React.MouseEvent<HTMLAnchorElement>, side: Side) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    const b = e.currentTarget.getBoundingClientRect();
    setOpen(side);
    cross({
      href: DOORS[side].href, theme: side, image: rooms[side] ?? undefined,
      from: { top: b.top, left: b.left, right: innerWidth - b.right, bottom: innerHeight - b.bottom, radius: Math.min(b.width, b.height) / 2 },
    });
  }

  const face = (side: Side) => (
    <span className="leaf-face">
      {side === "hell" ? (
        <span className="gate-word loud flex items-center" style={{ "--fit": 0.36 } as React.CSSProperties}>
          <span style={{ fontStretch: "151%" }}>H</span><span style={{ fontStretch: "25%" }}>E</span>
          <span style={{ fontStretch: "25%" }}>L</span><span style={{ fontStretch: "140%" }}>L</span>
        </span>
      ) : (
        <span className="gate-word fine" style={{ "--fit": 0.232, letterSpacing: "0.02em", fontVariationSettings: '"opsz" 170' } as React.CSSProperties}>HEAVEN</span>
      )}
      <span className={`mt-3 text-[0.8125rem] md:mt-5 md:text-[0.9375rem] ${side === "hell" ? "font-semibold uppercase [font-stretch:120%]" : "fine-sm text-base! md:text-lg!"}`}>
        {DOORS[side].enter}
      </span>
    </span>
  );

  const door = (side: Side) => (
    <Link
      href={DOORS[side].href} aria-label={`${side === "hell" ? "Hell" : "Heaven"}: ${DOORS[side].enter}`}
      className={`door door-${side} ${open === side ? "open" : ""}`}
      onClick={(e) => enter(e, side)}
      onPointerEnter={() => (lean.current = DOORS[side].lean)} onPointerLeave={() => (lean.current = 0)}
      onFocus={() => (lean.current = DOORS[side].lean)} onBlur={() => (lean.current = 0)}
    >
      <span className="door-in" aria-hidden>
        <span className="door-room" style={{ backgroundColor: side === "hell" ? "#ff3b2b" : "#fff", backgroundImage: rooms[side] ? `url(${rooms[side]})` : undefined }} />
        <span className="leaf leaf-l">{face(side)}</span>
        <span className="leaf leaf-r">{face(side)}</span>
      </span>
    </Link>
  );

  const words = tagline.match(/[^.]+\.?/g)?.map((w) => w.trim()) ?? [];
  const full = [name, surname].filter(Boolean).join(" ");
  const signature = (
    <>
      <span className="block text-[clamp(1.5rem,3.3vw,3.25rem)] leading-none font-[800] tracking-[-0.01em] uppercase [font-stretch:130%]">{full}</span>
      <span className="mx-auto mt-3 grid grid-cols-2 gap-x-[1.6em] text-[0.8125rem] leading-snug md:text-[0.9375rem]">
        <span className="text-right">Photographer</span><span className="text-left">Model</span>
        <span className="text-right opacity-75">{words[0]}</span><span className="text-left opacity-75">{words.slice(1).join(" ")}</span>
      </span>
    </>
  );

  return (
    <main ref={root} className="gate" data-cursor-zone="gate">
      <h1 className="sr-only">{full}, photographer and model. {tagline}</h1>
      <GateCanvas target={lean} root={root} />
      <div className="gate-name pale" aria-hidden>{signature}</div>
      <div className="gate-name ink" aria-hidden>{signature}</div>
      <nav className="gate-doors" aria-label="Choose a world">{door("hell")}{door("heaven")}</nav>
    </main>
  );
}
