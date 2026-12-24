import type { Photo } from "@/lib/types";

type Media = Pick<Photo, "id" | "version" | "widths" | "width" | "height" | "blur" | "alt" | "title">;
export const mediaUrl = (p: Pick<Photo, "id" | "version" | "widths">, w: number, fmt: "webp" | "avif" = "webp") => {
  const width = p.widths.find((x) => x >= w) ?? p.widths.at(-1)!;
  return `/media/${p.id}/${p.version}-${width}.${fmt}`;
};

/** AVIF → WebP, right width for the slot, blurred preview until it arrives. */
export function Picture({ photo, sizes, priority, className = "", fit = "cover" }: {
  photo: Media; sizes: string; priority?: boolean; className?: string; fit?: "cover" | "contain";
}) {
  const set = (fmt: "webp" | "avif") => photo.widths.map((w) => `${mediaUrl(photo, w, fmt)} ${Math.min(w, photo.width)}w`).join(", ");
  return (
    <picture className="contents">
      <source type="image/avif" srcSet={set("avif")} sizes={sizes} />
      <source type="image/webp" srcSet={set("webp")} sizes={sizes} />
      <img
        src={mediaUrl(photo, 960)} width={photo.width} height={photo.height} alt={photo.alt || photo.title}
        loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined} decoding="async"
        className={`${fit === "cover" ? "object-cover" : "object-contain"} ${className}`}
        style={fit === "cover" ? { backgroundImage: `url(${photo.blur})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}
      />
    </picture>
  );
}
