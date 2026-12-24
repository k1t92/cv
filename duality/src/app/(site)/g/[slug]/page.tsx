import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { Masonry } from "@/components/gallery";
import { GalleryGate } from "@/components/gallery-gate";
import { World } from "@/components/world";
import { albums, db, photos } from "@/db";
import { hasGalleryAccess } from "@/lib/access";
import { present, selectPhotos } from "@/lib/content";
import { openGallery } from "./actions";

export const metadata: Metadata = { title: "Private gallery", robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [album] = await db.select().from(albums).where(and(eq(albums.slug, slug), eq(albums.kind, "private")));
  // Same screen whether the gallery is locked, expired or never existed.
  if (!album || !(await hasGalleryAccess(album)))
    return <World world="photography"><main id="main" className="shell grid place-content-center"><GalleryGate action={openGallery.bind(null, slug)} /></main></World>;
  const list = await present(await selectPhotos(and(eq(photos.albumId, album.id), eq(photos.published, true))!));
  return (
    <World world="photography">
      <main id="main" className="shell pb-24">
        <h1 className="display pt-[clamp(2.5rem,6vw,6rem)] text-[clamp(3rem,10vw,9.5rem)]">{album.title}</h1>
        <p className="lead mt-4 mb-10">{album.description}</p>
        {list.length ? <Masonry photos={list} gap="8px" social={false} /> : <p>No photos here yet.</p>}
      </main>
    </World>
  );
}
