import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlbumPage } from "@/components/album-page";
import { mediaUrl } from "@/components/picture";
import { getAlbum } from "@/lib/content";

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await getAlbum("work", (await params).slug);
  return a ? { title: a.title, description: a.description || undefined, openGraph: { title: a.title, images: a.cover ? [mediaUrl(a.cover, 1600)] : undefined } } : {};
}
export default async function Page({ params }: Props) {
  const album = await getAlbum("work", (await params).slug);
  if (!album) notFound();
  return <AlbumPage album={album} world="photography" />;
}
