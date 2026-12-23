"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useIdList } from "@/lib/local-set";

export function BasketButton() {
  const { ids } = useIdList("erik:collection");
  const path = usePathname();
  if (!ids.length || path === "/" || path === "/collection") return null;
  return (
    <Link href="/collection" data-world="hell" aria-label={`Your collection, ${ids.length} photos`}
      className="fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 flex min-h-12 items-center gap-3 rounded-full bg-[#ff3b2b]! pr-2 pl-5 font-semibold text-black! md:right-6 md:bottom-6">
      Collection
      <span key={ids.length} className="heart-pop grid size-8 place-items-center rounded-full bg-black text-sm text-white tabular-nums">{ids.length}</span>
    </Link>
  );
}
