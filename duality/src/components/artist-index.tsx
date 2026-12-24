"use client";
import Link from "next/link";
import { useState } from "react";
import { pad } from "@/lib/format";
import type { ArtistCard } from "@/lib/types";
import { Picture } from "./picture";

/** A bill poster of names. On a mouse the cover appears beside the list, on touch it sits inside each row. */
export function ArtistIndex({ artists }: { artists: ArtistCard[] }) {
  const [active, setActive] = useState(0);
  const cover = artists[active]?.cover;
  return (
    <div className="grid gap-x-10 lg:grid-cols-[1fr_minmax(0,24rem)]">
      <ol>
        {artists.map((a, i) => (
          <li key={a.id} className="border-t border-line last:border-b">
            <Link href={`/photography/artists/${a.slug}`} onPointerEnter={() => setActive(i)} onFocus={() => setActive(i)}
              className="group grid grid-cols-[1fr_auto] items-center gap-x-5 py-4 md:py-5">
              <span className="loud display min-w-0 text-[clamp(2.75rem,8.5vw,8rem)] transition-[font-stretch,color] duration-500 ease-out group-hover:text-accent group-hover:[font-stretch:112%] group-focus-visible:[font-stretch:112%]">{a.name}</span>
              {a.cover && <span className="block size-20 overflow-hidden lg:hidden"><Picture photo={a.cover} sizes="80px" className="size-full" /></span>}
              <span className="meta hidden text-right lg:block">{a.category}<br />{pad(a.photoCount)} photos</span>
            </Link>
          </li>
        ))}
      </ol>
      <div className="relative hidden lg:block" aria-hidden>
        <div className="sticky top-8 aspect-[4/5] overflow-hidden bg-panel">
          {cover && <Picture key={cover.id} photo={cover} sizes="24rem" className="absolute inset-0 size-full transition-opacity duration-500 starting:opacity-0" />}
        </div>
      </div>
    </div>
  );
}
