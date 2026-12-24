import type { Metadata } from "next";
import { AlbumPage } from "@/components/album-page";
import { PortfolioNav } from "@/components/portfolio-nav";
import { getAlbums } from "@/lib/content";
import type { Photo } from "@/lib/types";

export const metadata: Metadata = { title: "Model portfolio" };

export default async function Page() {
  const albums = await getAlbums("modeling");
  // Alternate between categories so the overview reads as one edit rather than three lists.
  const longest = Math.max(0, ...albums.map((a) => a.photos.length));
  const photos: Photo[] = Array.from({ length: longest }, (_, i) => albums.flatMap((a) => a.photos[i] ?? [])).flat();
  return (
    <AlbumPage world="modeling" nav={<PortfolioNav albums={albums} />}
      album={{ id: "all", slug: "", kind: "modeling", title: "Portfolio", category: "", description: "", date: null, place: "", cover: photos[0] ?? null, photos }} />
  );
}
