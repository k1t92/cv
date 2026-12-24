"use client";
import { useState } from "react";
import { useIdList } from "@/lib/local-set";
import { track } from "@/lib/track";
import type { Photo } from "@/lib/types";

const icon = "size-[1.35rem] shrink-0 fill-none stroke-current stroke-[1.6]";
const round = "relative inline-flex min-h-11 min-w-11 items-center justify-center gap-2 px-2 text-[0.9375rem] tabular-nums";

export function LikeButton({ photo, className = "" }: { photo: Photo; className?: string }) {
  const { ids, toggle } = useIdList("erik:likes");
  const liked = ids.includes(photo.id);
  const [count, setCount] = useState(photo.likes);
  const [pop, setPop] = useState(false);

  async function click() {
    const on = toggle(photo.id);
    setPop(on);
    setCount((c) => Math.max(0, c + (on ? 1 : -1)));
    try {
      const res = await fetch(`/api/likes/${photo.id}`, { method: on ? "PUT" : "DELETE" });
      if (!res.ok) throw new Error();
      setCount((await res.json()).likes);
    } catch {
      toggle(photo.id);
      setCount((c) => Math.max(0, c + (on ? -1 : 1)));
    }
  }
  return (
    <button type="button" onClick={click} aria-pressed={liked} aria-label={liked ? "Remove like" : "Like this photo"} className={`${round} ${className}`}>
      <svg viewBox="0 0 24 24" aria-hidden onAnimationEnd={() => setPop(false)}
        className={`${icon} ${liked ? "fill-[#ff3b2b]! stroke-[#ff3b2b]!" : ""} ${pop ? "heart-pop" : ""}`}>
        <path d="M12 20.5S3.5 15.6 3.5 9.3A4.6 4.6 0 0 1 12 6.8a4.6 4.6 0 0 1 8.5 2.5c0 6.3-8.5 11.2-8.5 11.2Z" strokeLinejoin="round" />
      </svg>
      {count > 0 && <span>{count}</span>}
    </button>
  );
}

export function CollectButton({ photo, label, className = "" }: { photo: Photo; label?: boolean; className?: string }) {
  const { ids, toggle } = useIdList("erik:collection");
  const on = ids.includes(photo.id);
  return (
    <button type="button" aria-pressed={on} aria-label={on ? "Remove from collection" : "Add to collection"} className={`${round} ${className}`}
      onClick={() => { if (toggle(photo.id)) track("favorite", { photoId: photo.id }); }}>
      <svg viewBox="0 0 24 24" className={icon} aria-hidden>
        <path d="M4 8.5h12v11H4zM8 5h12v11" /><path d={on ? "m7 14 2.3 2.3L13.3 12" : "M10 11v6M7 14h6"} />
      </svg>
      {label && <span className="hidden sm:inline">{on ? "In collection" : "Collect"}</span>}
    </button>
  );
}

export function DownloadLink({ photo, className = "" }: { photo: Photo; className?: string }) {
  if (!photo.downloadable) return null;
  return (
    <a href={`/download/${photo.id}`} download className={`${round} ${className}`} aria-label={`Download original, ${photo.width} by ${photo.height} pixels`}>
      <svg viewBox="0 0 24 24" className={icon} aria-hidden><path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 20h14" /></svg>
      <span className="hidden sm:inline">Download</span>
    </a>
  );
}
