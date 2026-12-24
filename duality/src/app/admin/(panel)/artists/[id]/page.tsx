import { count, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createAlbum } from "@/app/admin/actions";
import { Title } from "@/components/admin/auth-shell";
import { ArtistForm, NewItem } from "@/components/admin/forms";
import { SortableList } from "@/components/admin/list";
import { artists, db, albums, photos } from "@/db";
import { albumItems, allCategories } from "@/lib/admin-data";
import { requireAdmin } from "@/lib/auth";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [a] = /^[0-9a-f-]{36}$/.test(id) ? await db.select().from(artists).where(eq(artists.id, id)) : [];
  if (!a) notFound();
  const [items, categories, photoCount] = await Promise.all([albumItems({ artistId: id }), allCategories(), 
    db.select({ n: count() }).from(photos).innerJoin(albums, eq(albums.id, photos.albumId)).where(eq(albums.artistId, id)).then((r) => r[0].n),
  ]);
  return (
    <>
      <p className="mb-2"><Link href="/admin/photography" className="underline underline-offset-4">Фотография</Link></p>
      <Title side={<a href={`/photography/artists/${a.slug}`} target="_blank" className="underline underline-offset-4">Открыть на сайте</a>}>{a.name}</Title>
      <h2 className="mb-1 text-xl font-bold">События</h2>
      <p className="mb-3 text-dim">Концерт, бэкстейдж, портреты. Открой событие, чтобы загрузить фото.</p>
      <SortableList what="albums" items={items} empty="Добавь первое событие, например «Концерт 2026»." />
      <NewItem action={createAlbum} hidden={{ kind: "event", artistId: id }} name="title" label="Добавить событие" placeholder="Concert 2026" />
      <h2 className="mt-12 mb-4 text-xl font-bold">Об артисте</h2>
      <ArtistForm key={a.slug} id={id} initial={{ name: a.name, slug: a.slug, category: a.category, description: a.description, published: a.published }} categories={categories} photoCount={photoCount} />
    </>
  );
}
