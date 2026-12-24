"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { flagPhotos, reorder } from "@/app/admin/actions";
import { Grip, Sortable, useSortItem } from "./sortable";
import { quiet, useAct } from "./ui";

export type FeaturedItem = { id: string; title: string; owner: string; href: string; image: string; shown: boolean };
const PAGE = 60;

export function FeaturedEditor({ chosen, rest }: { chosen: FeaturedItem[]; rest: FeaturedItem[] }) {
  const [items, setItems] = useState(chosen);
  const [act, busy] = useAct();
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => setItems(chosen), [chosen]);
  const flag = (id: string, featured: boolean) => act(() => flagPhotos([id], { featured }), featured ? "Добавлено" : "Убрано");
  return (
    <>
      {items.length ? (
        <Sortable grid items={items} onChange={(next) => { setItems(next); act(() => reorder("featured", next.map((i) => i.id)), "Порядок сохранён"); }}>
          <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {items.map((i, n) => <Card key={i.id} item={i} n={n + 1} busy={busy} remove={() => flag(i.id, false)} />)}
          </ol>
        </Sortable>
      ) : <p className="rounded-md border border-dashed border-[#17181b40] p-5 text-dim">{rest.length ? "Пока ничего не выбрано. Добавь фото ниже." : "Сначала загрузи фото в этот раздел."}</p>}
      {rest.length > 0 && (
        <details className="mt-4">
          <summary className={quiet}>Добавить фото ({rest.length})</summary>
          <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-8">
            {rest.slice(0, limit).map((i) => (
              <li key={i.id}>
                <button type="button" disabled={busy} onClick={() => flag(i.id, true)} aria-label={`Добавить: ${i.title}, ${i.owner}`} title={`${i.title}, ${i.owner}`}
                  className={`block aspect-square w-full overflow-hidden rounded bg-[#17181b0f] hover:outline-3 hover:outline-[#17181b] ${i.shown ? "" : "opacity-35"}`}>
                  <img src={i.image} alt="" loading="lazy" className="size-full object-cover" />
                </button>
              </li>
            ))}
          </ul>
          {rest.length > limit && <button type="button" className={`${quiet} mt-3`} onClick={() => setLimit(limit + PAGE)}>Показать ещё</button>}
        </details>
      )}
    </>
  );
}

function Card({ item, n, busy, remove }: { item: FeaturedItem; n: number; busy: boolean; remove: () => void }) {
  const { ref, handle, style } = useSortItem(item.id);
  return (
    <li ref={ref} style={style} className="relative rounded-md bg-white">
      <Link href={item.href} className={`block aspect-square overflow-hidden rounded-t-md bg-[#17181b0f] ${item.shown ? "" : "opacity-35"}`} aria-label={`Открыть альбом: ${item.owner}`}>
        <img src={item.image} alt="" loading="lazy" className="size-full object-contain" />
      </Link>
      <button type="button" {...handle} className="absolute top-1.5 right-1.5 grid size-9 cursor-grab touch-none place-items-center rounded bg-white/90"><Grip /></button>
      <div className="px-2.5 pt-2 text-sm">
        <p className="truncate"><span className="text-dim tabular-nums">{n}.</span> {item.title}</p>
        <p className="truncate text-dim">{item.shown ? item.owner : "Скрыто, на сайте не видно"}</p>
        <button type="button" disabled={busy} onClick={remove} className="min-h-11 font-medium underline underline-offset-4">Убрать</button>
      </div>
    </li>
  );
}
