import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/footer";
import { Tile, Viewer } from "@/components/gallery";
import { Header } from "@/components/header";
import { World } from "@/components/world";
import { getPhotosByIds } from "@/lib/content";
import { getSite } from "@/lib/settings";
import { fullName } from "@/lib/settings-schema";

export const metadata: Metadata = { title: "Press and media kit" };
export default async function Page() {
  const s = await getSite();
  const photos = await getPhotosByIds(s.pressPhotos);
  const contact = [["Email", s.contactEmail], ["Phone", s.contactPhone], ["Based in", s.basedIn], ["Agency", s.agency]].filter(([, v]) => v);
  return (
    <World world="modeling">
      <Header world="modeling" name={s.name} />
      <main id="main" className="shell">
        <h1 className="display pt-[clamp(2rem,5vw,5rem)] text-[clamp(3.25rem,12vw,12rem)]">Press kit</h1>
        <div className="mt-[clamp(2rem,5vw,4.5rem)] grid gap-12 md:grid-cols-12">
          <div className="md:col-span-7">
            <h2 className="sr-only">Biography</h2>
            <p className="fine-sm max-w-[46ch] text-[clamp(1.375rem,2.1vw,2rem)] whitespace-pre-line">{s.pressBio || s.seoDescription}</p>
            {s.mediaKit && <a href="/press-kit" download className="btn mt-8">Download media kit, PDF {(s.mediaKit.bytes / 1048576).toFixed(1)} MB</a>}
          </div>
          <div className="md:col-span-4 md:col-start-9">
            <h2 className="mb-2 font-semibold">{fullName(s)}</h2>
            <dl>{contact.map(([k, v]) => <div key={k} className="grid grid-cols-[6rem_1fr] border-t border-line py-2.5"><dt className="text-dim">{k}</dt><dd className="break-words">{v}</dd></div>)}</dl>
            <ul className="flex flex-wrap gap-x-6 gap-y-1 border-t border-line pt-3">{s.socials.map((x) => <li key={x.url}><a href={x.url} className="link" target="_blank" rel="noopener noreferrer">{x.label}</a></li>)}</ul>
            <Link href="/book" className="link mt-6 inline-block">Send a request</Link>
          </div>
        </div>
        {photos.length > 0 && (
          <section className="pt-[clamp(4rem,9vw,8rem)]">
            <h2 className="display mb-6 text-[clamp(2.25rem,5vw,4.75rem)]">Photos for publication</h2>
            <Viewer photos={photos}><div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 md:gap-6">{photos.map((p, i) => <Tile key={p.id} photo={p} index={i} caption className="aspect-[4/5]" sizes="(min-width: 48rem) 32vw, 100vw" />)}</div></Viewer>
          </section>
        )}
      </main>
      <Footer world="modeling" />
    </World>
  );
}
