"use client";
import { useEffect, useRef, useState } from "react";

/** Viewfinder corners in Hell, a thin ring in Heaven. Mouse only; text fields keep the normal caret. */
export function Cursor() {
  const ref = useRef<HTMLDivElement>(null);
  const [world, setWorld] = useState<string>("hell");
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = ref.current!;
    const home = el.parentElement!;
    let x = -100, y = -100, tx = -100, ty = -100, frame = 0;
    const tick = () => {
      x += (tx - x) * 0.35; y += (ty - y) * 0.35;
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      frame = Math.abs(tx - x) + Math.abs(ty - y) > 0.1 ? requestAnimationFrame(tick) : 0;
    };
    const move = (e: PointerEvent) => {
      const t = e.target as Element;
      const zone = e.pointerType === "mouse" && t.closest?.("[data-cursor-zone]");
      document.documentElement.classList.toggle("has-cursor", !!zone);
      el.style.opacity = zone && !t.closest("input, textarea, select") ? "1" : "0";
      if (!zone) return;
      if (tx < 0) { x = e.clientX; y = e.clientY; }
      tx = e.clientX; ty = e.clientY; frame ||= requestAnimationFrame(tick);
      el.dataset.on = t.closest("[data-cursor=photo]") ? "photo" : t.closest("a, button, label, summary") ? "link" : "";
      // The top layer (<dialog>) covers everything, so the cursor has to follow it there.
      const host = t.closest("dialog") ?? home;
      if (el.parentElement !== host) host.append(el);
      setWorld(zone.getAttribute("data-cursor-zone") === "gate" ? (e.clientX < innerWidth / 2 ? "hell" : "heaven") : t.closest("[data-world]")?.getAttribute("data-world") ?? "hell");
    };
    const leave = () => { el.style.opacity = "0"; };
    // A closing dialog must not take the cursor element down with it.
    const rescue = () => home.append(el);
    addEventListener("pointermove", move, { passive: true }); document.documentElement.addEventListener("pointerleave", leave);
    document.addEventListener("close", rescue, true);
    return () => {
      cancelAnimationFrame(frame); document.documentElement.classList.remove("has-cursor");
      removeEventListener("pointermove", move); document.documentElement.removeEventListener("pointerleave", leave); document.removeEventListener("close", rescue, true);
    };
  }, []);
  return <div ref={ref} className="cursor" style={{ opacity: 0 }} aria-hidden>{world === "heaven" ? <i className="ring" /> : <><i className="frame" /><i className="dot" /></>}</div>;
}
