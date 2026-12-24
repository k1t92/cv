import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlbumPage } from "@/components/album-page";
import { mediaUrl } from "@/components/picture";
import { PortfolioNav } from "@/components/portfolio-nav";
import { getAlbum, getAlbums } from "@/lib/content";

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await getAlbum("modeling", (await params).slug);
  return a ? { title: `${a.title}, model portfolio`, description: a.description || undefined, openGraph: { title: a.title, images: a.cover ? [mediaUrl(a.cover, 1600)] : undefined } } : {};
}
export default async function Page({ params }: Props) {
  const { slug } = await params;
  const [album, albums] = await Promise.all([getAlbum("modeling", slug), getAlbums("modeling")]);
  if (!album) notFound();
  return <AlbumPage album={album} world="modeling" nav={<PortfolioNav albums={albums} current={slug} />} />;
}
