import Link from "next/link";
import type { Album } from "@/lib/types";

export function PortfolioNav({ albums, current }: { albums: Album[]; current?: string }) {
  if (albums.length < 2) return null;
  const item = (href: string, label: string, on: boolean) => (
    <Link key={href} href={href} aria-current={on ? "page" : undefined} className={`fine-sm py-2 text-[1.375rem] ${on ? "italic underline decoration-1 underline-offset-8" : "text-dim hover:text-fg"}`}>{label}</Link>
  );
  return (
    <nav aria-label="Portfolio categories" className="flex flex-wrap gap-x-7">
      {item("/modeling/portfolio", "Everything", !current)}
      {albums.map((a) => item(`/modeling/portfolio/${a.slug}`, a.title, a.slug === current))}
    </nav>
  );
}
