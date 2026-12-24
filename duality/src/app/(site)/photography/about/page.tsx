import type { Metadata } from "next";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { Picture } from "@/components/picture";
import { World } from "@/components/world";
import { getArtists, getFeatured } from "@/lib/content";
import { getSite } from "@/lib/settings";

export const metadata: Metadata = { title: "About the photographer" };

export default async function Page() {
  const [s, featured, artists] = await Promise.all([getSite(), getFeatured("photography"), getArtists()]);
  const image = featured[1] ?? featured[0];
  return (
    <World world="photography">
      <Header world="photography" name={s.name} />
      <main id="main" className="shell">
        <h1 className="display pt-[clamp(2.5rem,7vw,7rem)] text-[clamp(3.25rem,12vw,12rem)]">Behind the lens</h1>
        <div className="mt-[clamp(2rem,5vw,4rem)] grid gap-10 md:grid-cols-12">
          {image && <div className="-ml-[3.4vw] aspect-[4/5] overflow-hidden md:col-span-6"><Picture photo={image} sizes="(min-width: 48rem) 50vw, 100vw" priority className="size-full" /></div>}
          <div className="md:col-span-5 md:col-start-8 md:self-end">
            <p className="max-w-[52ch] text-[clamp(1.25rem,1.9vw,1.75rem)] leading-snug whitespace-pre-line">{s.photoAbout || s.photoIntro}</p>
            <dl className="mt-10 grid grid-cols-[auto_1fr] gap-x-8 gap-y-3 border-t border-line pt-5">
              {s.basedIn && <><dt className="text-dim">Based in</dt><dd>{s.basedIn}</dd></>}
              {artists.length > 0 && <><dt className="text-dim">Photographed</dt><dd>{artists.map((a) => a.name).join(", ")}</dd></>}
              {s.contactEmail && <><dt className="text-dim">Email</dt><dd>{s.contactEmail}</dd></>}
            </dl>
          </div>
        </div>
      </main>
      <Footer world="photography" />
    </World>
  );
}
