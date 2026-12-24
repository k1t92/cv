"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { flagPhotos, movePhotos, removePhotos, reorder, setRole, updatePhoto } from "@/app/admin/actions";
import { Grip, Sortable, useSortItem } from "./sortable";
import { button, danger, Field, input, quiet, Switch, useAct, useToast } from "./ui";
import { uploadFile } from "./uploader";

export type AdminPhoto = {
  id: string; title: string; description: string; alt: string; date: string | null; place: string; published: boolean; featured: boolean; allowDownload: boolean;
  width: number; height: number; bytes: number; originalName: string; likes: number; hasGps: boolean; broken: boolean; thumb: string; preview: string;
};
type Props = {
  kind: string; photos: AdminPhoto[]; albums: { id: string; label: string }[]; albumId: string; downloads: string; hasArtist: boolean;
  roles: { albumCover: string | null; artistCover: string | null; hero: string | null; press: string[] };
};

export function AlbumEditor({ photos: initial, albums, albumId, kind, roles, downloads, hasArtist }: Props) {
  const [photos, setPhotos] = useState(initial);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [openId, setOpenId] = useState<string | null>(null);
  const [act, busy] = useAct();
  useEffect(() => { setPhotos(initial); setPicked((p) => new Set([...p].filter((id) => initial.some((x) => x.id === id)))); }, [initial]);
  const list = useMemo(() => photos.filter((p) => picked.has(p.id)).map((p) => p.id), [photos, picked]);
  const open = photos.find((p) => p.id === openId);
  const toggle = (id: string) => setPicked((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; });
  const clear = () => setPicked(new Set());
  if (!photos.length) return <p className="text-dim">В альбоме пока нет фотографий.</p>;

  return (
    <>
      <Repair ids={photos.filter((p) => p.broken).map((p) => p.id)} />
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1">
        <p className="text-dim">Нажми на фото, чтобы изменить его. Тяни за точки, чтобы поменять порядок.</p>
        <button type="button" className="min-h-11 font-medium underline underline-offset-4" onClick={() => (list.length === photos.length ? clear() : setPicked(new Set(photos.map((p) => p.id))))}>{list.length === photos.length ? "Снять выделение" : "Выделить все"}</button>
      </div>
      <Sortable grid items={photos} onChange={(next) => { setPhotos(next); act(() => reorder("photos", next.map((p) => p.id)), "Порядок сохранён"); }}>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {photos.map((p) => <Card key={p.id} photo={p} picked={picked.has(p.id)} toggle={() => toggle(p.id)} open={() => setOpenId(p.id)}
            tags={[roles.albumCover === p.id && "Обложка", p.featured && kind !== "private" && "Selected", roles.hero === p.id && "Главное фото", roles.press.includes(p.id) && "Press"].filter(Boolean) as string[]} />)}
        </ul>
      </Sortable>

      {list.length > 0 && (
        <div className="sticky bottom-3 z-30 mt-5 flex flex-wrap items-center gap-2 rounded-lg bg-[#17181b] p-3 text-white">
          <span className="mr-2 font-semibold">Выбрано: {list.length}</span>
          {([["Опубликовать", { published: true }], ["Скрыть", { published: false }], ...(kind === "private" ? [] : [["В Selected", { featured: true }], ["Убрать из Selected", { featured: false }], ["Разрешить скачивание", { allowDownload: true }], ["Запретить", { allowDownload: false }]])] as [string, object][]).map(([label, data]) => (
            <button key={label} type="button" disabled={busy} className="min-h-11 rounded px-3 hover:bg-white/15" onClick={() => act(() => flagPhotos(list, data))}>{label}</button>
          ))}
          <select aria-label="Перенести в альбом" disabled={busy} value="" className="min-h-11 max-w-60 rounded bg-white/15 px-3 [&>option]:text-black"
            onChange={(e) => { const to = e.target.value; if (to) act(() => movePhotos(list, to), "Перенесено", clear); }}>
            <option value="">Перенести в…</option>{albums.filter((a) => a.id !== albumId).map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
          </select>
          <button type="button" disabled={busy} className="min-h-11 rounded px-3 text-[#ff9a8f] hover:bg-white/15" onClick={() => confirm(`Удалить фото (${list.length}) навсегда вместе с оригиналами?`) && act(() => removePhotos(list), "Удалено", clear)}>Удалить</button>
          <button type="button" className="ml-auto min-h-11 rounded px-3 hover:bg-white/15" onClick={clear}>Отмена</button>
        </div>
      )}
      {open && <PhotoPanel key={open.id} photo={open} close={() => setOpenId(null)} {...{ albums, albumId, kind, roles, downloads, hasArtist }} />}
    </>
  );
}

/** Photos whose previews were built from the thumbnail inside a RAW file. */
function Repair({ ids }: { ids: string[] }) {
  const [left, setLeft] = useState(0);
  const router = useRouter();
  const toast = useToast();
  if (!ids.length) return null;
  async function run() {
    let failed = 0;
    for (const [i, id] of ids.entries()) {
      setLeft(ids.length - i);
      const res = await fetch(`/api/admin/photos/${id}/rebuild`, { method: "POST" }).catch(() => null);
      if (!res?.ok) failed++;
    }
    setLeft(0);
    toast(failed ? `Не получилось исправить: ${failed}` : "Готово, фото в полном качестве", failed > 0);
    router.refresh();
  }
  return (
    <div className="mb-5 flex flex-wrap items-center gap-3 rounded-lg bg-[#fff1d6] p-4">
      <p className="max-w-xl flex-1 basis-64">Низкое качество на сайте у {ids.length} фото: вместо снимка из RAW взята миниатюра. Оригиналы целы, загружать заново не нужно.</p>
      <button type="button" className={button} disabled={left > 0} onClick={run}>{left ? `Осталось: ${left}. Не закрывай страницу` : "Исправить качество"}</button>
    </div>
  );
}

function Card({ photo, picked, toggle, open, tags }: { photo: AdminPhoto; picked: boolean; toggle: () => void; open: () => void; tags: string[] }) {
  const { ref, handle, style } = useSortItem(photo.id);
  return (
    <li ref={ref} style={style} className={`relative rounded-md bg-white ${picked ? "outline-3 outline-[#17181b]" : ""}`}>
      <button type="button" onClick={open} aria-label={`Изменить: ${photo.title || photo.originalName}`} className={`block aspect-square w-full overflow-hidden rounded-t-md bg-[#17181b0f] ${photo.published ? "" : "opacity-35"}`}>
        <img src={photo.thumb} alt="" loading="lazy" className="size-full object-contain" />
      </button>
      <label className="absolute top-0 left-0 grid size-11 place-items-center"><input type="checkbox" checked={picked} onChange={toggle} className="size-5 accent-[#17181b]" aria-label="Выбрать фото" /></label>
      <button type="button" {...handle} className="absolute top-1.5 right-1.5 grid size-9 cursor-grab touch-none place-items-center rounded bg-white/90"><Grip /></button>
      <div className="px-2.5 py-2 text-sm">
        <p className="truncate">{photo.title || <span className="text-dim">Без названия</span>}</p>
        <p className="min-h-5 truncate text-dim">{[!photo.published && "Скрыто", ...tags].filter(Boolean).join(" · ")}</p>
      </div>
    </li>
  );
}

function PhotoPanel({ photo, close, albums, albumId, kind, roles, downloads, hasArtist }: { photo: AdminPhoto; close: () => void } & Omit<Props, "photos">) {
  const ref = useRef<HTMLDialogElement>(null);
  const [form, setForm] = useState({ title: photo.title, description: photo.description, alt: photo.alt, date: photo.date ?? "", place: photo.place });
  const [act, busy] = useAct();
  const toast = useToast();
  const [replacing, setReplacing] = useState("");
  useEffect(() => ref.current!.showModal(), []);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const open = kind !== "private";
  const model = kind === "modeling" || kind === "digitals";
  const role = (r: Parameters<typeof setRole>[1], label: string, on: boolean) =>
    <button type="button" disabled={busy || (on && r !== "press")} className={quiet} onClick={() => act(() => setRole(photo.id, r))}>{on ? "✓ " : ""}{label}</button>;
  async function replace(file?: File) {
    if (!file) return;
    try {
      await uploadFile("replace", photo.id, file, (p, proc) => setReplacing(proc ? "Готовлю превью" : `Загрузка ${Math.round(p * 100)}%`));
      act(async () => ({ ok: true }), "Файл заменён", close);
    } catch (e) { toast((e as Error).message, true); }
    setReplacing("");
  }
  return (
    <dialog ref={ref} onClose={close} onClick={(e) => e.target === ref.current && ref.current.close()} aria-label="Фотография"
      className="my-0 mr-0 ml-auto h-dvh w-[min(34rem,100vw)] bg-[#fafafa] text-[#17181b] backdrop:bg-black/50">
      <div className="flex min-h-full flex-col gap-5 p-5">
        <div className="flex items-center justify-between"><h2 className="text-xl font-bold">Фотография</h2><button type="button" className={quiet} onClick={() => ref.current?.close()}>Закрыть</button></div>
        <img src={photo.preview} alt="" className="max-h-72 w-full bg-[#17181b14] object-contain" />
        <p className="text-sm break-words text-dim">{photo.originalName} · {photo.width}×{photo.height} · {(photo.bytes / 1048576).toFixed(1)} МБ · лайков: {photo.likes}</p>
        {photo.hasGps && <p className="rounded-md bg-[#fff1d6] p-3 text-sm">В оригинале есть GPS-координаты съёмки. Их увидит каждый, кто скачает файл. Чтобы убрать, экспортируй фото без геоданных и замени файл.</p>}
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); act(() => updatePhoto(photo.id, form)); }}>
          <Field label="Название"><input className={input} value={form.title} onChange={set("title")} maxLength={200} /></Field>
          <Field label="Описание"><textarea className={input} rows={3} value={form.description} onChange={set("description")} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Дата съёмки" hint="Пусто: как у альбома"><input type="date" className={input} value={form.date} onChange={set("date")} /></Field>
            <Field label="Место" hint="Пусто: как у альбома"><input className={input} value={form.place} onChange={set("place")} /></Field>
          </div>
          <Field label="Что на фото" hint="Для незрячих посетителей и поиска Google"><input className={input} value={form.alt} onChange={set("alt")} /></Field>
          <button className={button} disabled={busy}>Сохранить</button>
        </form>
        <div className="border-t border-[#17181b1f] pt-4">
          <Switch label="Показывать на сайте" checked={photo.published} disabled={busy} onChange={(published) => act(() => flagPhotos([photo.id], { published }))} />
          {open && <Switch label="В блоке Selected Works" checked={photo.featured} disabled={busy} onChange={(featured) => act(() => flagPhotos([photo.id], { featured }))} />}
          {open && <Switch label="Можно скачать оригинал" checked={photo.allowDownload} disabled={busy || downloads !== "selected"} onChange={(allowDownload) => act(() => flagPhotos([photo.id], { allowDownload }))}
            hint={downloads === "all" ? "В настройках скачивание разрешено для всех фото" : downloads === "none" ? "В настройках скачивание выключено для всех фото" : undefined} />}
        </div>
        <div className="flex flex-wrap gap-2">
          {role("albumCover", "Обложка альбома", roles.albumCover === photo.id)}
          {hasArtist && role("artistCover", "Обложка артиста", roles.artistCover === photo.id)}
          {open && role(model ? "modelHero" : "photoHero", model ? "Главное фото Heaven" : "Главное фото Hell", roles.hero === photo.id)}
          {open && role("press", "В Press Kit", roles.press.includes(photo.id))}
        </div>
        <Field label="Альбом"><select className={input} value={albumId} disabled={busy} onChange={(e) => { const to = e.target.value; act(() => movePhotos([photo.id], to), "Перенесено", close); }}>{albums.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</select></Field>
        <div className="mt-auto flex flex-wrap gap-2 border-t border-[#17181b1f] pt-4">
          <label className={`${quiet} has-focus-visible:outline-2`}><input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp,image/tiff,image/avif,.nef,.arw,.cr2,.dng" onChange={(e) => replace(e.target.files?.[0])} />{replacing || "Заменить файл"}</label>
          <a className={quiet} href={`/download/${photo.id}?original`}>Скачать оригинал</a>
          <button type="button" className={danger} disabled={busy} onClick={() => confirm("Удалить фото навсегда вместе с оригиналом?") && act(() => removePhotos([photo.id]), "Удалено", close)}>Удалить</button>
        </div>
      </div>
    </dialog>
  );
}
