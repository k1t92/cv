import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { Picture } from "@/components/picture";
import { Reveal } from "@/components/reveal";
import { Selected } from "@/components/selected";
import { World } from "@/components/world";
import { getAlbums, getFeatured, getHero } from "@/lib/content";
import { getSite } from "@/lib/settings";

export const metadata: Metadata = { title: "Model", alternates: { canonical: "/modeling" } };

export default async function Page() {
  const s = await getSite();
  const [hero, featured, albums, digitals] = await Promise.all([getHero("modeling", s.modelHero), getFeatured("modeling"), getAlbums("modeling"), getAlbums("digitals")]);
  const polaroids = digitals.flatMap((d) => d.photos).slice(0, 4);
  return (
    <World world="modeling">
      <Header world="modeling" name={s.name} overlay />
      <main id="main">
        <section className="relative grid min-h-svh grid-rows-[1fr_auto] pt-20 md:grid-cols-12 md:grid-rows-1 md:pt-0">
          <div className="relative min-h-[58svh] overflow-hidden max-md:mx-[1.125rem] md:col-span-5 md:col-start-6 md:my-0 md:h-svh">
            {hero && <Picture photo={hero} sizes="(min-width: 48rem) 42vw, 100vw" priority className="absolute inset-0 size-full" />}
          </div>
          <h1 className="fine pointer-events-none relative z-10 px-[1.125rem] text-[27vw] max-md:-mt-[13vw] md:absolute md:inset-x-0 md:top-[19svh] md:px-[3.4vw] md:text-[22.5vw]">
            <span className="block">{s.name}</span>
            <span className="block text-right italic md:-mt-[2vw] md:pr-[1vw]" style={{ fontSize: ".52em" }}>Model</span>
          </h1>
          <div className="shell relative z-10 flex flex-col items-start gap-6 pt-6 pb-9 md:absolute md:bottom-0 md:left-0 md:max-w-[36vw]">
            <p className="lead">{s.modelIntro}</p>
            {albums.length > 0 ? <Link href="/modeling/portfolio" className="btn">View portfolio</Link> : <Link href="/modeling/about" className="btn">About me</Link>}
          </div>
        </section>

        {featured.length > 0 && (
          <section className="shell pt-[clamp(6rem,13vw,13rem)]">
            <h2 className="display mb-[clamp(2.5rem,6vw,6rem)] text-[clamp(2.75rem,7vw,7rem)]">Selected works</h2>
            <Selected photos={featured} />
          </section>
        )}

        {albums.length > 0 && (
          <section className="shell pt-[clamp(6rem,14vw,14rem)]">
            <h2 className="sr-only">Portfolio categories</h2>
            <ul className="grid gap-x-[clamp(1rem,3vw,3rem)] gap-y-14 md:grid-cols-3">
              {albums.map((a, i) => (
                <li key={a.id} className={i % 3 === 1 ? "md:mt-[8vw]" : i % 3 === 2 ? "md:mt-[3vw]" : ""}>
                  <Reveal delay={i * 90}>
                    <Link href={`/modeling/portfolio/${a.slug}`} className="group block">
                      <span className="block aspect-[3/4] overflow-hidden bg-panel">{a.cover && <Picture photo={a.cover} sizes="(min-width: 48rem) 32vw, 100vw" className="size-full transition-transform duration-[1.4s] ease-out group-hover:scale-[1.03]" />}</span>
                      <span className="fine mt-4 block text-[clamp(2.25rem,4vw,4rem)] group-hover:italic">{a.title}</span>
                    </Link>
                  </Reveal>
                </li>
              ))}
            </ul>
          </section>
        )}

        {polaroids.length > 0 && (
          <section className="shell pt-[clamp(6rem,14vw,14rem)]">
            <div className="mb-8 flex items-end justify-between gap-6">
              <h2 className="display text-[clamp(2.75rem,7vw,7rem)]">Digitals</h2>
              <Link href="/modeling/digitals" className="link pb-2">All digitals</Link>
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-6">
              {polaroids.map((p) => <div key={p.id} className="aspect-[4/5] overflow-hidden"><Picture photo={p} sizes="(min-width: 48rem) 23vw, 48vw" className="size-full" /></div>)}
            </div>
          </section>
        )}
      </main>
      <Footer world="modeling" />
    </World>
  );
}
