import type { Metadata } from "next";
import Link from "next/link";
import { ArtistIndex } from "@/components/artist-index";
import { Equalizer } from "@/components/equalizer";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { Picture } from "@/components/picture";
import { Reveal } from "@/components/reveal";
import { Selected } from "@/components/selected";
import { World } from "@/components/world";
import { getAlbums, getArtists, getFeatured, getHero } from "@/lib/content";
import { formatDate } from "@/lib/format";
import { getSite } from "@/lib/settings";

export const metadata: Metadata = { title: "Live photography", alternates: { canonical: "/photography" } };

export default async function Page() {
  const s = await getSite();
  const [hero, featured, artists, work] = await Promise.all([getHero("photography", s.photoHero), getFeatured("photography"), getArtists(), getAlbums("work")]);
  return (
    <World world="photography">
      <Header world="photography" name={s.name} overlay />
      <main id="main">
        <section className="relative flex min-h-[max(100svh,34rem)] flex-col justify-end overflow-hidden pt-24">
          {hero && <Picture photo={hero} sizes="100vw" priority className="absolute inset-0 size-full" />}
          <div className="absolute inset-0 bg-linear-to-t from-[#0a0809] via-[#0a080966] via-35% to-[#0a080940]" />
          <div className="relative px-[clamp(.75rem,1.6vw,1.75rem)]">
            {/* Anchored to the bottom of an empty box: the title grows upwards to its final size without moving the page. */}
            <div className="relative h-0"><Equalizer lines={["Live", "Photography"]} className="absolute inset-x-0 bottom-0" /></div>
          </div>
          <div className="shell relative flex flex-wrap items-end justify-between gap-x-10 gap-y-6 pt-7 pb-9">
            <p className="lead">{s.photoIntro}</p>
            {featured.length || artists.length ? <a href={featured.length ? "#selected" : "#artists"} className="btn">Explore work</a> : <Link href="/book?as=photographer" className="btn">Book me</Link>}
          </div>
        </section>

        {featured.length > 0 && (
          <section id="selected" className="shell overflow-x-clip pt-[clamp(5rem,11vw,10rem)]">
            <h2 className="display mb-[clamp(2rem,5vw,4.5rem)] text-[clamp(2.25rem,5vw,4.75rem)]">Selected works</h2>
            <Selected photos={featured} />
          </section>
        )}

        <section id="artists" className="shell pt-[clamp(6rem,13vw,12rem)]">
          <h2 className="display mb-[clamp(1.5rem,3vw,3rem)] text-[clamp(2.25rem,5vw,4.75rem)]">Artists</h2>
          {artists.length ? <ArtistIndex artists={artists} /> : <p className="lead text-dim">The first stories are on their way.</p>}
        </section>

        {work.length > 0 && (
          <section id="other-work" className="shell pt-[clamp(6rem,13vw,12rem)]">
            <h2 className="display mb-[clamp(1.5rem,3vw,3rem)] text-[clamp(2.25rem,5vw,4.75rem)]">Other work</h2>
            <div className="grid gap-5 md:grid-cols-12">
              {work.map((a, i) => (
                <Reveal key={a.id} className={i % 3 === 0 ? "md:col-span-7" : i % 3 === 1 ? "md:col-span-5 md:mt-24" : "md:col-span-6 md:col-start-4"}>
                  <Link href={`/photography/work/${a.slug}`} className="group block">
                    <span className="block aspect-[3/2] overflow-hidden bg-panel">{a.cover && <Picture photo={a.cover} sizes="(min-width: 48rem) 58vw, 100vw" className="size-full transition-transform duration-1000 group-hover:scale-[1.03]" />}</span>
                    <span className="mt-3 flex justify-between gap-4"><span className="font-semibold">{a.title}</span><span className="meta">{formatDate(a.date)}</span></span>
                  </Link>
                </Reveal>
              ))}
            </div>
          </section>
        )}
      </main>
      <Footer world="photography" />
    </World>
  );
}
