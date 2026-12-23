"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useIdList } from "@/lib/local-set";
import type { Photo } from "@/lib/types";
import { Picture } from "./picture";

export function CollectionView() {
  const { ids, set, toggle } = useIdList("erik:collection");
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [link, setLink] = useState<{ key: string; url: string } | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const saved: string[] = (() => { try { return JSON.parse(localStorage.getItem("erik:collection") ?? "[]"); } catch { return []; } })();
    if (!saved.length) return setPhotos([]);
    fetch(`/api/photos?ids=${saved.slice(0, 200).join(",")}`).then((r) => (r.ok ? r.json() : Promise.reject())).then((list: Photo[]) => {
      setPhotos(list);
      // Photos that were hidden or deleted since the last visit leave the basket too.
      if (list.length < saved.length) set(list.map((p) => p.id));
    }).catch(() => setFailed(true));
  }, [set]);

  const shown = photos?.filter((p) => ids.includes(p.id)) ?? [];
  const key = shown.map((p) => p.id).join();

  async function share() {
    setBusy(true); setNote("");
    try {
      let url = link?.key === key ? link.url : "";
      if (!url) {
        const res = await fetch("/api/collections", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: shown.map((p) => p.id) }) });
        if (!res.ok) throw new Error();
        url = `${location.origin}/c/${(await res.json()).id}`;
        setLink({ key, url });
      }
      await navigator.clipboard.writeText(url).then(() => setNote("Link copied."), () => setNote("Copy the link below."));
    } catch { setNote("The link could not be created. Please try again in a minute."); }
    setBusy(false);
  }

  if (failed) return <p className="lead">Your collection could not be loaded. Check your connection and reload the page.</p>;
  if (!photos) return <p className="lead text-dim">Loading your collection…</p>;
  if (!shown.length)
    return (
      <div>
        <p className="lead">Nothing here yet. Open any photo and press Collect to keep it.</p>
        <div className="mt-8 flex flex-wrap gap-3"><Link href="/photography" className="btn">Photography</Link><Link href="/modeling" className="btn btn-ghost">Modeling</Link></div>
      </div>
    );
  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-y border-line py-3">
        <p>{shown.length} {shown.length === 1 ? "photo" : "photos"}</p>
        <div className="flex flex-wrap items-center gap-5">
          <button type="button" className="link min-h-11" onClick={() => confirm("Remove every photo from your collection?") && set([])}>Clear all</button>
          <button type="button" className="btn" disabled={busy} onClick={share}>{busy ? "Creating link" : "Share collection"}</button>
        </div>
        <p aria-live="polite" className={note ? "w-full" : "sr-only"}>{note} {link?.key === key && <a href={link.url} className="link break-all">{link.url}</a>}</p>
      </div>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 md:gap-x-5 lg:grid-cols-4">
        {shown.map((p) => (
          <li key={p.id}>
            <div className="aspect-[4/5] bg-panel"><Picture photo={p} sizes="(min-width: 64rem) 24vw, 48vw" fit="contain" className="size-full" /></div>
            <div className="mt-2 flex items-start justify-between gap-3">
              <p className="min-w-0"><span className="block font-semibold">{p.artistName ?? p.albumTitle}</span><span className="meta">{p.title}</span></p>
              <button type="button" className="link -mt-1 min-h-11 text-[0.9375rem]" aria-label={`Remove ${p.title || "photo"}`} onClick={() => toggle(p.id)}>Remove</button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
