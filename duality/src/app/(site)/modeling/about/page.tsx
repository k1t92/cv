import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { Measurements } from "@/components/measurements";
import { Picture } from "@/components/picture";
import { World } from "@/components/world";
import { getFeatured } from "@/lib/content";
import { getSite } from "@/lib/settings";
import { fullName } from "@/lib/settings-schema";

export const metadata: Metadata = { title: "About the model" };

export default async function Page() {
  const [s, featured] = await Promise.all([getSite(), getFeatured("modeling")]);
  const image = featured[1] ?? featured[0];
  const contact = [["Agency", s.agency], ["Agency contact", s.agencyContact], ["Based in", s.basedIn], ["Email", s.contactEmail], ["Phone", s.contactPhone]].filter(([, v]) => v);
  return (
    <World world="modeling">
      <Header world="modeling" name={s.name} />
      <main id="main" className="shell">
        <h1 className="display pt-[clamp(2.5rem,7vw,7rem)] text-[clamp(3.25rem,12vw,12rem)]">{fullName(s)}</h1>
        <div className="mt-[clamp(2.5rem,6vw,6rem)] grid gap-12 md:grid-cols-12">
          <div className="md:col-span-5 md:col-start-2">
            <p className="fine-sm max-w-[42ch] text-[clamp(1.375rem,2vw,1.875rem)] whitespace-pre-line">{s.modelAbout || s.modelIntro}</p>
            <div className="mt-12"><Measurements s={s} /></div>
            <dl className="mt-10">
              {contact.map(([k, v]) => <div key={k} className="grid grid-cols-[9rem_1fr] border-t border-line py-2.5"><dt className="text-dim">{k}</dt><dd className="break-words">{v}</dd></div>)}
            </dl>
            <Link href="/modeling/digitals" className="link mt-8 inline-block">See digitals</Link>
          </div>
          {image && <div className="aspect-[3/4] overflow-hidden md:col-span-5 md:col-start-8"><Picture photo={image} sizes="(min-width: 48rem) 42vw, 100vw" priority className="size-full" /></div>}
        </div>
      </main>
      <Footer world="modeling" />
    </World>
  );
}
