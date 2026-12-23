import { asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Footer } from "@/components/footer";
import { Masonry } from "@/components/gallery";
import { Header } from "@/components/header";
import { World } from "@/components/world";
import { db, favoriteCollectionItems as items } from "@/db";
import { getPhotosByIds } from "@/lib/content";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "A shared collection", robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rows = await db.select({ id: items.photoId }).from(items).where(eq(items.collectionId, id)).orderBy(asc(items.position));
  const photos = await getPhotosByIds(rows.map((r) => r.id));
  if (!photos.length) notFound();
  return (
    <World world="photography">
      <Header world="photography" name={(await getSettings()).name} />
      <main id="main" className="shell">
        <h1 className="display pt-[clamp(2rem,5vw,5rem)] text-[clamp(3rem,10vw,9.5rem)]">A shared collection</h1>
        <p className="lead mt-4 mb-10">{photos.length} {photos.length === 1 ? "photo" : "photos"} someone picked for you.</p>
        <Masonry photos={photos} gap="8px" />
      </main>
      <Footer world="photography" />
    </World>
  );
}
