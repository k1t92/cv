"use client";
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { desktopColumns, masonry } from "@/lib/masonry";
import type { Photo } from "@/lib/types";
import { Lightbox } from "./lightbox";
import { CollectButton, LikeButton } from "./photo-actions";
import { Picture } from "./picture";

const Open = createContext<(i: number) => void>(() => {});

/** Wraps any arrangement of <Tile>s and gives them one shared full-screen viewer. */
export function Viewer({ photos, social = true, children }: { photos: Photo[]; social?: boolean; children: React.ReactNode }) {
  const [index, setIndex] = useState<number | null>(null);
  const close = useCallback(() => setIndex(null), []);
  const open = useCallback((i: number) => { history.pushState(null, "", location.href); setIndex(i); }, []);
  return (
    <Open value={open}>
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

export function Masonry({ photos, gap = "10px", social = true }: { photos: Photo[]; gap?: string; social?: boolean }) {
  const [phone, desk] = useMemo(() => (photos.length ? [masonry(photos, [2]), masonry(photos, desktopColumns(photos.length))] : [[], []]), [photos]);
  return (
    <Viewer photos={photos} social={social}>
      <div className="masonry-box">
        <div className="masonry" style={{ "--gap": gap } as React.CSSProperties}>
          {photos.map((p, i) => (
            <div key={p.id} className="grid" style={{ "--c": phone[i].column, "--r": phone[i].row, "--cd": desk[i].column, "--rd": desk[i].row } as React.CSSProperties}>
              <Tile photo={p} index={i} social={social} priority={i < 2} className="min-h-0"
                sizes={`(min-width: 60rem) ${Math.round(desk[i].share * 96)}vw, ${Math.round(phone[i].share * 96)}vw`} />
            </div>
          ))}
        </div>
      </div>
    </Viewer>
  );
}
