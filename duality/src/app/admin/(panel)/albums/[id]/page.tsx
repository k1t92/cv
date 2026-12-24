import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlbumEditor } from "@/components/admin/album-editor";
import { Title } from "@/components/admin/auth-shell";
import { AlbumForm } from "@/components/admin/forms";
import { Uploader } from "@/components/admin/uploader";
import { albums, artists, db, photos } from "@/db";
import { albumOptions, allCategories } from "@/lib/admin-data";
import { requireAdmin } from "@/lib/auth";
import { siteUrl } from "@/lib/env";
import { looksLikeThumbnail } from "@/lib/raw";
import { getSettings } from "@/lib/settings";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [row] = /^[0-9a-f-]{36}$/.test(id) ? await db.select({ a: albums, artist: artists }).from(albums).leftJoin(artists, eq(artists.id, albums.artistId)).where(eq(albums.id, id)) : [];
  if (!row) notFound();
  const { a, artist } = row;
  const [list, options, categories, s] = await Promise.all([
    db.select().from(photos).where(eq(photos.albumId, id)).orderBy(asc(photos.position), asc(photos.createdAt)), albumOptions(), allCategories(), getSettings(),
  ]);
  const model = a.kind === "modeling" || a.kind === "digitals";
  const back = artist ? [`/admin/artists/${artist.id}`, artist.name] : a.kind === "work" ? ["/admin/photography", "Фотография"] : a.kind === "private" ? ["/admin/private", "Закрытые галереи"] : ["/admin/modeling", "Моделинг"];
  const path = { event: `/photography/artists/${artist?.slug}?event=${a.slug}`, work: `/photography/work/${a.slug}`, modeling: `/modeling/portfolio/${a.slug}`, digitals: `/modeling/digitals#${a.slug}`, private: `/g/${a.slug}` }[a.kind];
  return (
    <>
      <p className="mb-2"><Link href={back[0]} className="underline underline-offset-4">{back[1]}</Link></p>
      <Title side={<a href={path} target="_blank" className="underline underline-offset-4">Открыть на сайте</a>}>{a.title}</Title>
      {a.kind === "private" && <p className="mb-5 max-w-2xl">{a.passwordHash ? <>Отправь клиенту ссылку <b className="break-all select-all">{siteUrl()}{path}</b> и пароль, лучше разными сообщениями.</> : "Галерея закрыта для всех. Задай пароль ниже и включи доступ."}</p>}
      <Uploader albumId={id} />
      <div className="mt-6">
        <AlbumEditor albumId={id} kind={a.kind} albums={options} downloads={s.downloads} hasArtist={!!artist}
          roles={{ albumCover: a.coverPhotoId, artistCover: artist?.coverPhotoId ?? null, hero: model ? s.modelHero : s.photoHero, press: s.pressPhotos }}
          photos={list.map((p) => ({
            id: p.id, title: p.title, description: p.description, alt: p.alt, date: p.date, place: p.place, published: p.published, featured: p.featured, allowDownload: p.allowDownload,
            width: p.width, height: p.height, bytes: p.bytes, originalName: p.originalName, likes: p.likes, hasGps: p.hasGps, broken: looksLikeThumbnail(p),
            thumb: `/media/${p.id}/${p.version}-480.webp`, preview: `/media/${p.id}/${p.version}-${p.widths.at(1) ?? 480}.webp`,
          }))} />
      </div>
      <h2 className="mt-14 mb-4 text-xl font-bold">Об альбоме</h2>
      <AlbumForm key={a.slug} id={id} kind={a.kind} categories={categories} url={siteUrl() + path} hasPassword={!!a.passwordHash} photoCount={list.length}
        initial={{ title: a.title, slug: a.slug, category: a.category, description: a.description, date: a.date ?? "", place: a.place, published: a.published, allowDownload: a.allowDownload, expiresAt: a.expiresAt ?? "", password: "" }} />
    </>
  );
}
