import type { Album, World as W } from "@/lib/types";
import { getSite } from "@/lib/settings";
import { formatDate } from "@/lib/format";
import { Footer } from "./footer";
import { Masonry } from "./gallery";
import { Header } from "./header";
import { World } from "./world";

export async function AlbumPage({ album, world, nav }: { album: Album; world: W; nav?: React.ReactNode }) {
  const s = await getSite();
  return (
    <World world={world}>
      <Header world={world} name={s.name} />
      <main id="main" className="shell">
        <h1 className="display pt-[clamp(2.5rem,7vw,7rem)] text-[clamp(3.25rem,12vw,12rem)]">{album.title}</h1>
        <div className="mt-6 mb-[clamp(2rem,5vw,4rem)] flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
          {album.description && <p className="lead">{album.description}</p>}
          <p className="meta">{[formatDate(album.date), album.place].filter(Boolean).join(", ")}</p>
          {nav}
        </div>
        {!album.photos.length && <p className="lead text-dim">The first photographs are on their way.</p>}
        <Masonry photos={album.photos} gap={world === "photography" ? "8px" : "clamp(12px, 2.4vw, 36px)"} />
      </main>
      <Footer world={world} />
    </World>
  );
}
