"use client";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatDate } from "@/lib/format";
import { track } from "@/lib/track";
import type { Photo } from "@/lib/types";
import { CollectButton, DownloadLink, LikeButton } from "./photo-actions";
import { mediaUrl, Picture } from "./picture";

const MAX = 4;
const icon = "size-[1.35rem] fill-none stroke-current stroke-[1.6]";
const tool = "grid min-h-11 min-w-11 place-items-center";
type Point = { x: number; y: number };

/**
 * Full-screen viewer. Touch: swipe sideways, swipe down to close, pinch or double tap to zoom.
 * Mouse: click or wheel to zoom, drag to look around. Keys: arrows, Home, End, + − 0, F, Esc.
 */
export function Lightbox({ photos, index, setIndex, close, social }: { photos: Photo[]; index: number; setIndex: (i: number) => void; close: () => void; social: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null), room = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), slide = useRef<HTMLDivElement>(null);
  const view = useRef({ s: 1, x: 0, y: 0 });
  const [zoomed, setZoomed] = useState(false);
  const [full, setFull] = useState(false);
  const [canFull, setCanFull] = useState(false);
  const [dir, setDir] = useState(0);
  const photo = photos[index], many = photos.length > 1;

  const apply = useCallback((s: number, x: number, y: number, smooth = false) => {
    const el = slide.current, box = stage.current;
    if (!el || !box) return;
    if (s > 1) {
      // Keep the photo's edges from travelling past the edges of the screen.
      const img = el.querySelector("img")!;
      const lx = Math.max(0, (img.offsetWidth * s - box.clientWidth) / 2), ly = Math.max(0, (img.offsetHeight * s - box.clientHeight) / 2);
      x = Math.min(lx, Math.max(-lx, x)); y = Math.min(ly, Math.max(-ly, y));
    }
    view.current = { s, x, y };
    el.style.transition = smooth && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "transform .32s cubic-bezier(.2,.8,.2,1)" : "none";
    el.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
    setZoomed(s > 1);
  }, []);
  /** Zooms so that the spot under the pointer stays where it is. */
  const zoomTo = useCallback((s: number, at: Point = { x: 0, y: 0 }, smooth = false) => {
    const v = view.current, next = Math.min(MAX, Math.max(1, s));
    if (next === 1) return apply(1, 0, 0, smooth);
    apply(next, at.x - ((at.x - v.x) * next) / v.s, at.y - ((at.y - v.y) * next) / v.s, smooth);
  }, [apply]);
  const go = useCallback((to: number, d: number) => { view.current = { s: 1, x: 0, y: 0 }; setZoomed(false); setDir(d); setIndex(to); }, [setIndex]);
  const step = useCallback((d: number) => go((index + d + photos.length) % photos.length, d), [go, index, photos.length]);
  const fromCentre = useCallback((e: { clientX: number; clientY: number }): Point => {
    const b = stage.current!.getBoundingClientRect();
    return { x: e.clientX - b.left - b.width / 2, y: e.clientY - b.top - b.height / 2 };
  }, []);

  /* The browser's Back button closes the viewer instead of leaving the page. */
  const popped = useRef(false);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    setCanFull(!!document.fullscreenEnabled);
    document.documentElement.style.overflow = "hidden";
    const pop = () => { popped.current = true; el.close(); };
    const screen = () => setFull(!!document.fullscreenElement);
    addEventListener("popstate", pop); document.addEventListener("fullscreenchange", screen);
    return () => {
      document.documentElement.style.overflow = "";
      removeEventListener("popstate", pop); document.removeEventListener("fullscreenchange", screen);
    };
  }, []);
  function closed() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (!popped.current) history.back();
    close();
  }

  useEffect(() => { track("photo_open", { photoId: photo.id }); }, [photo.id]);
  useEffect(() => {
    for (const d of [1, -1]) { const n = photos[(index + d + photos.length) % photos.length]; new Image().src = mediaUrl(n, 1600, "avif"); }
  }, [index, photos]);
  useEffect(() => {
    const el = stage.current!;
    const wheel = (e: WheelEvent) => { e.preventDefault(); zoomTo(view.current.s * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0022)), fromCentre(e)); };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [zoomTo, fromCentre]);

  /* One gesture at a time: every finger that lands or lifts restarts the measurement from the current view. */
  const fingers = useRef(new Map<number, Point>());
  const start = useRef({ at: { x: 0, y: 0 }, view: { s: 1, x: 0, y: 0 }, gap: 1, time: 0, moved: false, pinched: false });
  const lastTap = useRef({ time: 0, at: { x: 0, y: 0 } });
  const measure = () => {
    const [a, b] = [...fingers.current.values()];
    return b ? { at: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, gap: Math.hypot(a.x - b.x, a.y - b.y) || 1 } : { at: a, gap: 1 };
  };
  function down(e: React.PointerEvent) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (!fingers.current.size) start.current.moved = start.current.pinched = false;
    if (fingers.current.size >= 2) return;
    stage.current!.setPointerCapture(e.pointerId);
    fingers.current.set(e.pointerId, fromCentre(e));
    Object.assign(start.current, measure(), { view: { ...view.current }, time: performance.now() });
    if (fingers.current.size === 2) start.current.pinched = start.current.moved = true;
  }
  function move(e: React.PointerEvent) {
    if (!fingers.current.has(e.pointerId)) return;
    fingers.current.set(e.pointerId, fromCentre(e));
    const f = start.current, now = measure(), dx = now.at.x - f.at.x, dy = now.at.y - f.at.y;
    if (Math.hypot(dx, dy) > 8) f.moved = true;
    if (fingers.current.size === 2) {
      const s = Math.min(MAX, Math.max(1, (f.view.s * now.gap) / f.gap));
      return apply(s, now.at.x - ((f.at.x - f.view.x) * s) / f.view.s, now.at.y - ((f.at.y - f.view.y) * s) / f.view.s);
    }
    if (!f.moved) return;
    if (f.view.s > 1) return apply(f.view.s, f.view.x + dx, f.view.y + dy);
    if (f.pinched) return;
    if (Math.abs(dx) > Math.abs(dy)) apply(1, many ? dx : dx * 0.25, 0);
    else if (e.pointerType !== "mouse") apply(1, 0, Math.max(0, dy));
  }
  function up(e: React.PointerEvent) {
    if (!fingers.current.has(e.pointerId)) return;
    const f = start.current, at = fingers.current.get(e.pointerId)!, dx = at.x - f.at.x, dy = at.y - f.at.y;
    fingers.current.delete(e.pointerId);
    if (fingers.current.size) return void Object.assign(f, measure(), { view: { ...view.current }, time: performance.now() });
    if (f.pinched) return view.current.s < 1.08 ? apply(1, 0, 0, true) : undefined;
    if (e.type === "pointercancel") return view.current.s === 1 ? apply(1, 0, 0, true) : undefined;
    if (!f.moved) {
      const toggle = () => (view.current.s > 1 ? apply(1, 0, 0, true) : zoomTo(2.5, at, true));
      if (e.pointerType === "mouse") return toggle();
      const t = lastTap.current, now = performance.now();
      lastTap.current = { time: now, at };
      if (now - t.time < 320 && Math.hypot(at.x - t.at.x, at.y - t.at.y) < 40) { lastTap.current.time = 0; toggle(); }
      return;
    }
    if (f.view.s > 1) return;
    const speed = Math.max(1, performance.now() - f.time);
    if (many && Math.abs(dx) > Math.abs(dy) && (Math.abs(dx) > 70 || (Math.abs(dx) > 25 && Math.abs(dx) / speed > 0.5))) return step(dx < 0 ? 1 : -1);
    if (e.pointerType !== "mouse" && dy > Math.abs(dx) && (dy > 120 || (dy > 40 && dy / speed > 0.6))) return dialog.current?.close();
    apply(1, 0, 0, true);
  }

  const fullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : room.current!.requestFullscreen()).catch(() => {});
  function key(e: React.KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const keys: Record<string, () => void> = {
      ArrowRight: () => step(1), ArrowLeft: () => step(-1), Home: () => go(0, -1), End: () => go(photos.length - 1, 1),
      "+": () => zoomTo(view.current.s * 1.5, undefined, true), "=": () => zoomTo(view.current.s * 1.5, undefined, true), "-": () => zoomTo(view.current.s / 1.5, undefined, true), "0": () => zoomTo(1, undefined, true),
      f: () => canFull && fullscreen(),
    };
    if (keys[e.key]) { e.preventDefault(); keys[e.key](); }
  }

  const facts = [photo.artistName, photo.albumTitle, formatDate(photo.date), photo.place].filter(Boolean).join(" · ");
  const sizes = zoomed ? "300vw" : `min(100vw, ${Math.round((100 * photo.width) / photo.height)}vh)`;
  return (
    <dialog ref={dialog} onClose={closed} aria-label="Photo viewer" data-cursor-zone onKeyDown={key}
      className="m-0 h-dvh w-screen bg-bg text-fg backdrop:bg-black/80 starting:opacity-0 transition-opacity duration-300">
      <div ref={room} className="flex h-full flex-col bg-bg">
        <div className="flex items-center justify-between px-4 pt-2 md:px-6">
          <span className="meta tabular-nums" aria-live="polite">{index + 1} / {photos.length}</span>
          <div className="-mr-2 flex items-center gap-1">
            <button type="button" aria-pressed={zoomed} aria-label={zoomed ? "Zoom out" : "Zoom in"} className={tool} onClick={() => zoomTo(zoomed ? 1 : 2.5, undefined, true)}>
              <svg viewBox="0 0 24 24" className={icon} aria-hidden><circle cx="10.5" cy="10.5" r="6.5" /><path d={`m15.5 15.5 5 5M7.5 10.5h6${zoomed ? "" : "M10.5 7.5v6"}`} /></svg>
            </button>
            {canFull && (
              <button type="button" aria-pressed={full} aria-label={full ? "Exit full screen" : "Full screen"} className={`${tool} hidden! md:grid!`} onClick={fullscreen}>
                <svg viewBox="0 0 24 24" className={icon} aria-hidden><path d={full ? "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"} /></svg>
              </button>
            )}
            <button type="button" autoFocus onClick={() => dialog.current?.close()} className="min-h-11 px-2">Close</button>
          </div>
        </div>
        <div className="relative min-h-0 flex-1 overflow-hidden">
          <div ref={stage} data-cursor="photo" data-stage className="absolute inset-0 touch-none select-none"
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            <MotionConfig reducedMotion="user">
              <AnimatePresence initial={false} custom={dir} mode="popLayout">
                <motion.div key={photo.id} className="absolute inset-0"
                  initial={{ opacity: 0, x: dir * 70 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -70 }} transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}>
                  <div ref={(el) => { if (el) slide.current = el; }} className="flex size-full items-center justify-center p-2 md:px-20 md:py-4">
                    <Picture photo={photo} sizes={sizes} priority fit="contain" className="pointer-events-none max-h-full max-w-full" />
                  </div>
                </motion.div>
              </AnimatePresence>
            </MotionConfig>
          </div>
          {many && !zoomed && [-1, 1].map((d) => (
            <button key={d} type="button" onClick={() => step(d)} aria-label={d < 0 ? "Previous photo" : "Next photo"}
              className={`absolute inset-y-0 hidden w-20 items-center justify-center text-dim transition-colors hover:text-fg md:flex ${d < 0 ? "left-0" : "right-0"}`}>
              <svg viewBox="0 0 24 24" className="size-7 fill-none stroke-current stroke-[1.4]" aria-hidden><path d={d < 0 ? "M15 4 7 12l8 8" : "m9 4 8 8-8 8"} /></svg>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-1 px-4 pt-2 pb-[max(.75rem,env(safe-area-inset-bottom))] md:px-6">
          <div className="min-w-0 max-w-[70ch]">
            {photo.title && <p className="font-medium">{photo.title}</p>}
            <p className="meta">{facts}</p>
            {photo.description && <p className="mt-1 max-h-24 overflow-y-auto text-[0.9375rem]">{photo.description}</p>}
          </div>
          <div className="-mx-2 flex gap-1">
            {social && <><LikeButton key={photo.id} photo={photo} /><CollectButton photo={photo} label /></>}
            <DownloadLink photo={photo} />
          </div>
        </div>
      </div>
    </dialog>
  );
}
