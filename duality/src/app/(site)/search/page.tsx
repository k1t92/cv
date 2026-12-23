import type { Metadata } from "next";
import Form from "next/form";
import { Footer } from "@/components/footer";
import { Masonry } from "@/components/gallery";
import { Header } from "@/components/header";
import { World } from "@/components/world";
import { getCategories, searchPhotos } from "@/lib/content";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Search", robots: { index: false } };
const day = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) ? v : "");

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await searchParams;
  const str = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 100) : "");
  const world = p.world === "photography" || p.world === "modeling" ? p.world : null;
  const query = { q: str(p.q), world, category: str(p.category), from: day(str(p.from)), to: day(str(p.to)) };
  const [s, categories, results] = await Promise.all([getSettings(), getCategories(), searchPhotos(query)]);
  const theme = world ?? "photography";
  const active = query.q || query.category || query.from || query.to;
  return (
    <World world={theme}>
      <Header world={theme} name={s.name} />
      <main id="main" className="shell">
        <h1 className="sr-only">Search photos</h1>
        <Form action="/search" className="pt-[clamp(2rem,5vw,5rem)]">
          <input name="q" type="search" defaultValue={query.q} placeholder="Artist, place, date" aria-label="Search by artist, place, date or category"
            className="field display text-[clamp(2.25rem,8vw,7rem)]!" />
          <div className="mt-6 grid grid-cols-2 items-end gap-x-6 gap-y-5 md:grid-cols-[repeat(4,1fr)_auto]">
            <label><span className="meta">World</span><select name="world" defaultValue={world ?? ""} className="field"><option value="">Both</option><option value="photography">Photography</option><option value="modeling">Modeling</option></select></label>
            <label><span className="meta">Category</span><select name="category" defaultValue={query.category} className="field"><option value="">Any</option>{categories.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label><span className="meta">From</span><input type="date" name="from" defaultValue={query.from} className="field" /></label>
            <label><span className="meta">To</span><input type="date" name="to" defaultValue={query.to} className="field" /></label>
            <button className="btn">Search</button>
          </div>
        </Form>
        <p className="my-8" role="status">{results.length ? `${results.length === 200 ? "First 200" : results.length} ${results.length === 1 ? "photo" : "photos"}${active ? " found" : ", newest first"}` : "Nothing matches. Try a shorter name or remove a filter."}</p>
        <Masonry key={JSON.stringify(query)} photos={results} gap={theme === "photography" ? "8px" : "20px"} />
      </main>
      <Footer world={theme} />
    </World>
  );
}
