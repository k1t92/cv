"use client";
import { AnimatePresence, motion } from "motion/react";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { formatDate } from "@/lib/format";
import { track } from "@/lib/track";
import type { Photo } from "@/lib/types";
import { CollectButton, DownloadLink, LikeButton } from "./photo-actions";
import { mediaUrl, Picture } from "./picture";

const Open = createContext<(i: number) => void>(() => {});

/** Wraps any arrangement of <Tile>s and gives them one shared full-screen viewer. */
export function Viewer({ photos, social = true, children }: { photos: Photo[]; social?: boolean; children: React.ReactNode }) {
  const [index, setIndex] = useState<number | null>(null);
  const close = useCallback(() => setIndex(null), []);
  return (
    <Open value={setIndex}>
      {children}
      {index !== null && photos[index] && <Lightbox photos={photos} index={index} setIndex={setIndex} close={close} social={social} />}
    </Open>
  );
}

export function Tile({ photo, index, sizes, className = "", caption, social = true, priority, ratio }: {
  photo: Photo; index: number; sizes: string; className?: string; caption?: boolean; social?: boolean; priority?: boolean;
  /** Take the height from the photo instead of the surrounding grid. */ ratio?: boolean;
}) {
  const open = useContext(Open);
  const label = [photo.title, photo.artistName].filter(Boolean).join(", ") || "photo";
  return (
    <figure className={`group/t relative flex flex-col ${className}`}>
      <button type="button" data-cursor="photo" aria-label={`Open ${label}`} onClick={() => open(index)} className="relative block min-h-0 flex-1 overflow-hidden bg-panel"
        style={ratio ? { aspectRatio: `${photo.width} / ${photo.height}` } : undefined}>
        <Picture photo={photo} sizes={sizes} priority={priority} className="size-full transition-transform duration-[1.2s] ease-out group-hover/t:scale-[1.025]" />
      </button>
      {social && (
        <div className="absolute top-1 right-1 flex text-white opacity-0 drop-shadow-[0_0_6px_#000a] transition-opacity duration-300 group-hover/t:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100">
          <LikeButton photo={photo} /><CollectButton photo={photo} />
        </div>
      )}
      {caption && (
        <figcaption className="meta mt-3 flex justify-between gap-4 px-(--cap,0)">
          <span className="text-fg">{photo.artistName ?? photo.albumTitle}</span>
          <span className="text-right">{photo.title}</span>
        </figcaption>
      )}
    </figure>
  );
}

const span = (w: number, h: number, cols: number, over = 1) => Math.max(20, Math.round(((300 / cols) * over * h) / w));

export function Masonry({ photos, gap = "10px", social = true }: { photos: Photo[]; gap?: string; social?: boolean }) {
  return (
    <Viewer photos={photos} social={social}>
      <div className="masonry-box">
        <div className="masonry" style={{ "--gap": gap } as React.CSSProperties}>
          {photos.map((p, i) => {
            const wide = p.width / p.height > 1.2 && i % 5 === 0;
            const spans = { "--s2": span(p.width, p.height, 2), "--s3": span(p.width, p.height, 3), "--w2": span(p.width, p.height, 1), "--w3": span(p.width, p.height, 3, 2) };
            return (
              <div key={p.id} className={`grid ${wide ? "wide" : ""}`} style={spans as React.CSSProperties}>
                <Tile photo={p} index={i} social={social} priority={i < 2} className="min-h-0"
                  sizes={wide ? "(min-width: 60rem) 64vw, 96vw" : "(min-width: 60rem) 32vw, 48vw"} />
              </div>
            );
          })}
        </div>
      </div>
    </Viewer>
  );
}

function Lightbox({ photos, index, setIndex, close, social }: { photos: Photo[]; index: number; setIndex: (i: number) => void; close: () => void; social: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [dir, setDir] = useState(0);
  const photo = photos[index];
  const step = useCallback((d: number) => { setDir(d); setIndex((index + d + photos.length) % photos.length); }, [index, photos.length, setIndex]);

  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = ""; };
  }, []);
  useEffect(() => { track("photo_open", { photoId: photo.id }); }, [photo.id]);
  useEffect(() => {
    for (const d of [1, -1]) { const n = photos[(index + d + photos.length) % photos.length]; new Image().src = mediaUrl(n, 1600, "avif"); }
  }, [index, photos]);

  const facts = [photo.artistName, photo.albumTitle, formatDate(photo.date), photo.place].filter(Boolean).join(" · ");
  return (
    <dialog ref={ref} onClose={close} aria-label="Photo viewer" data-cursor-zone
      onKeyDown={(e) => { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); }}
      className="m-0 h-dvh w-screen bg-bg text-fg backdrop:bg-black/80 starting:opacity-0 transition-opacity duration-300">
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between px-4 pt-2 md:px-6">
          <span className="meta tabular-nums" aria-live="polite">{index + 1} / {photos.length}</span>
          <button type="button" autoFocus onClick={() => ref.current?.close()} className="min-h-11 px-2">Close</button>
        </div>
        <div className="relative min-h-0 flex-1 overflow-hidden">
          <AnimatePresence initial={false} custom={dir} mode="popLayout">
            <motion.div key={photo.id} className="absolute inset-0 flex touch-pan-y items-center justify-center p-2 md:px-20 md:py-4"
              initial={{ opacity: 0, x: dir * 70 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -70 }} transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
              drag={photos.length > 1 ? "x" : false} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.35} dragMomentum={false}
              onDragEnd={(_, i) => { if (Math.abs(i.offset.x) > 70 || Math.abs(i.velocity.x) > 500) step(i.offset.x < 0 ? 1 : -1); }}>
              <Picture photo={photo} sizes="100vw" priority fit="contain" className="pointer-events-none max-h-full max-w-full select-none" />
            </motion.div>
          </AnimatePresence>
          {photos.length > 1 && [-1, 1].map((d) => (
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
