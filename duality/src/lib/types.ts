import type { AlbumKind } from "@/db/schema";

export type World = "photography" | "modeling";

export type Photo = {
  id: string; title: string; description: string; alt: string; date: string | null; place: string;
  width: number; height: number; version: string; widths: number[]; blur: string;
  likes: number; downloadable: boolean; world: World;
  albumId: string; albumTitle: string; albumSlug: string; albumKind: AlbumKind; category: string;
  artistName: string | null; artistSlug: string | null;
};
export type Album = {
  id: string; slug: string; kind: AlbumKind; title: string; category: string; description: string;
  date: string | null; place: string; cover: Photo | null; photos: Photo[];
};
export type ArtistCard = { id: string; slug: string; name: string; category: string; cover: Photo | null; photoCount: number; albumCount: number };
export type Artist = { id: string; slug: string; name: string; category: string; description: string; cover: Photo | null; albums: Album[] };

export const PHOTO_KINDS: AlbumKind[] = ["event", "work"];
export const MODEL_KINDS: AlbumKind[] = ["modeling", "digitals"];
