"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { reorder } from "@/app/admin/actions";
import { useAct } from "./ui";
import { Grip, Sortable, useSortItem } from "./sortable";

export type Item = { id: string; href: string; title: string; note: string; image: string | null; published: boolean };

export function SortableList({ what, items: initial, empty }: { what: "artists" | "albums"; items: Item[]; empty: string }) {
  const [items, setItems] = useState(initial);
  const [act] = useAct();
  useEffect(() => setItems(initial), [initial]);
  if (!items.length) return <p className="rounded-md border border-dashed border-[#17181b40] p-5 text-dim">{empty}</p>;
  return (
    <Sortable items={items} onChange={(next) => { setItems(next); act(() => reorder(what, next.map((i) => i.id)), "Порядок сохранён"); }}>
      <ul className="divide-y divide-[#17181b1f] border-y border-[#17181b1f]">{items.map((i) => <Row key={i.id} item={i} />)}</ul>
    </Sortable>
  );
}
function Row({ item }: { item: Item }) {
  const { ref, handle, style } = useSortItem(item.id);
  return (
    <li ref={ref} style={style} className="flex items-center gap-2 bg-[#fafafa]">
      <button type="button" {...handle} className="grid size-11 shrink-0 cursor-grab touch-none place-items-center text-dim">{<Grip />}</button>
      <Link href={item.href} className="flex min-w-0 flex-1 items-center gap-4 py-2.5 hover:underline">
        <span className="size-14 shrink-0 overflow-hidden rounded bg-[#17181b14]">{item.image && <img src={item.image} alt="" className="size-full object-cover" />}</span>
        <span className="min-w-0"><span className="block truncate font-semibold">{item.title}</span><span className="block truncate text-sm text-dim">{item.note}{!item.published && " · скрыто"}</span></span>
      </Link>
    </li>
  );
}
