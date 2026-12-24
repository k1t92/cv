import type { MetadataRoute } from "next";
import { mediaUrl } from "@/components/picture";
import { getAlbums, getArtists } from "@/lib/content";
import { siteUrl } from "@/lib/env";
import type { Photo } from "@/lib/types";

export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [artists, work, model] = await Promise.all([getArtists(), getAlbums("work"), getAlbums("modeling")]);
  const page = (path: string, cover?: Photo | null) => ({ url: siteUrl() + path, images: cover ? [siteUrl() + mediaUrl(cover, 1600)] : undefined });
  return [
    ...["/", "/photography", "/photography/about", "/modeling", "/modeling/portfolio", "/modeling/digitals", "/modeling/about", "/book", "/press", "/privacy"].map((p) => page(p)),
    ...artists.map((a) => page(`/photography/artists/${a.slug}`, a.cover)),
    ...work.map((a) => page(`/photography/work/${a.slug}`, a.cover)), ...model.map((a) => page(`/modeling/portfolio/${a.slug}`, a.cover)),
  ];
}
