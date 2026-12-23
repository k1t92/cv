import type { Metadata } from "next";
import { Footer } from "@/components/footer";
import { Tile, Viewer } from "@/components/gallery";
import { Header } from "@/components/header";
import { Measurements } from "@/components/measurements";
import { World } from "@/components/world";
import { getAlbums } from "@/lib/content";
import { formatDate } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Digitals" };

export default async function Page() {
  const [s, sets] = await Promise.all([getSettings(), getAlbums("digitals")]);
  return (
    <World world="modeling">
      <Header world="modeling" name={s.name} />
      <main id="main" className="shell">
        <div className="grid items-end gap-8 pt-[clamp(2.5rem,7vw,7rem)] md:grid-cols-[1fr_minmax(16rem,24rem)]">
          <div>
            <h1 className="display text-[clamp(3.25rem,12vw,12rem)]">Digitals</h1>
            <p className="lead mt-5">Natural light, no retouching.</p>
          </div>
          <Measurements s={s} />
        </div>
        {sets.length === 0 && <p className="lead mt-16 text-dim">New digitals are on their way.</p>}
        {sets.map((set) => (
          <section key={set.id} className="pt-[clamp(3rem,6vw,5rem)]">
            {(sets.length > 1 || set.date) && <h2 className="fine-sm mb-5 text-2xl">{set.title} <span className="text-dim">{formatDate(set.date)}</span></h2>}
            <Viewer photos={set.photos}>
              <div className="grid grid-cols-2 gap-3 md:gap-6 lg:grid-cols-4">
                {set.photos.map((p, i) => <Tile key={p.id} photo={p} index={i} priority={i < 2} className="aspect-[4/5]" sizes="(min-width: 64rem) 23vw, 48vw" />)}
              </div>
            </Viewer>
          </section>
        ))}
      </main>
      <Footer world="modeling" />
    </World>
  );
}
