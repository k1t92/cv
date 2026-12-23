import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Footer } from "@/components/footer";
import { Masonry } from "@/components/gallery";
import { Header } from "@/components/header";
import { mediaUrl, Picture } from "@/components/picture";
import { World } from "@/components/world";
import { getArtist } from "@/lib/content";
import { formatDate } from "@/lib/format";
import { getSettings } from "@/lib/settings";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ event?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await getArtist((await params).slug);
  if (!a) return {};
  const description = a.description || `${a.name}: concert photography.`;
  return {
    title: a.name, description, alternates: { canonical: `/photography/artists/${a.slug}` },
    openGraph: { title: a.name, description, images: a.cover ? [{ url: mediaUrl(a.cover, 1600), alt: a.cover.alt }] : undefined },
  };
}

export default async function Page({ params, searchParams }: Props) {
  const [{ slug }, { event }, s] = await Promise.all([params, searchParams, getSettings()]);
  const artist = await getArtist(slug);
  if (!artist) notFound();
  const chosen = artist.albums.find((a) => a.slug === event);
  const shown = chosen ? [chosen] : artist.albums;
  const base = `/photography/artists/${artist.slug}`;
  const chip = (on: boolean) => `inline-flex min-h-11 items-center px-4 uppercase transition-[font-stretch,background-color] duration-300 ${on ? "bg-accent font-bold text-black [font-stretch:120%]" : "shadow-[inset_0_0_0_1px_var(--line)] hover:shadow-[inset_0_0_0_1px_var(--fg)]"}`;
  return (
    <World world="photography">
      <Header world="photography" name={s.name} overlay />
      <main id="main">
        <section className="relative flex min-h-[72svh] flex-col justify-end overflow-hidden pt-24">
          {artist.cover && <Picture photo={artist.cover} sizes="100vw" priority className="absolute inset-0 size-full" />}
          <div className="absolute inset-0 bg-linear-to-t from-[#0a0809] via-[#0a080959] to-[#0a080940]" />
          <div className="shell relative pb-8">
            <h1 className="display text-[clamp(3.5rem,15vw,15rem)]">{artist.name}</h1>
            <div className="mt-5 flex flex-wrap justify-between gap-x-10 gap-y-3">
              {artist.description && <p className="lead">{artist.description}</p>}
              {artist.category && <p className="meta self-end text-fg!">{artist.category}</p>}
            </div>
          </div>
        </section>

        {artist.albums.length > 1 && (
          <nav aria-label="Filter by event" className="shell flex flex-wrap gap-2 pt-4">
            <Link href={base} scroll={false} aria-current={!chosen || undefined} className={chip(!chosen)}>All</Link>
            {artist.albums.map((a) => <Link key={a.id} href={`${base}?event=${a.slug}`} scroll={false} aria-current={chosen === a || undefined} className={chip(chosen === a)}>{a.title}</Link>)}
          </nav>
        )}

        {shown.map((a) => (
          <section key={a.id} aria-labelledby={`t-${a.id}`} className="shell pt-[clamp(3rem,6vw,5.5rem)]">
            <div className="mb-5 grid items-end gap-x-10 gap-y-2 md:grid-cols-[1fr_auto]">
              <h2 id={`t-${a.id}`} className="display text-[clamp(2rem,4.6vw,4.25rem)]">{a.title}</h2>
              <p className="meta md:text-right">{[formatDate(a.date), a.place].filter(Boolean).join(", ")}</p>
              {a.description && <p className="lead">{a.description}</p>}
            </div>
            <Masonry photos={a.photos} gap="8px" />
          </section>
        ))}
      </main>
      <Footer world="photography" />
    </World>
  );
}
