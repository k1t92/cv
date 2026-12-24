"use client";
import { useActionState, useState } from "react";
import { deleteAlbum, deleteArtist, deleteBooking, removeDemo, removeMediaKit, setBookingStatus, updateAlbum, updateArtist, updateSettings } from "@/app/admin/actions";
import type { FormState } from "@/app/admin/auth-actions";
import type { Settings } from "@/lib/settings-schema";
import { button, danger, Field, input, quiet, Switch, useAct, useToast } from "./ui";
import { uploadFile } from "./uploader";

export function NewItem({ action, hidden = {}, name, label, placeholder }: { action: (f: FormData) => Promise<void>; hidden?: Record<string, string>; name: string; label: string; placeholder: string }) {
  return (
    <form action={action} className="mt-4 flex max-w-xl gap-2">
      {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <input name={name} required maxLength={120} placeholder={placeholder} aria-label={label} className={input} />
      <button className={`${button} shrink-0`}>{label}</button>
    </form>
  );
}

type Values = Record<string, string | boolean>;
function useForm<T extends Values>(initial: T) {
  const [v, setV] = useState(initial);
  const bind = (k: keyof T & string) => ({ value: v[k] as string, className: input, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV((o) => ({ ...o, [k]: e.target.value })) });
  const flip = (k: keyof T & string) => ({ checked: v[k] as boolean, onChange: (x: boolean) => setV((o) => ({ ...o, [k]: x })) });
  return { v, setV, bind, flip };
}

export function ArtistForm({ id, initial, categories, photoCount }: { id: string; initial: { name: string; slug: string; category: string; description: string; published: boolean }; categories: string[]; photoCount: number }) {
  const { v, bind, flip } = useForm(initial);
  const [act, busy] = useAct();
  return (
    <form className="grid max-w-3xl gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); act(() => updateArtist(id, v)); }}>
      <Field label="Имя"><input required {...bind("name")} /></Field>
      <Field label="Категория" hint="Выбери или впиши новую"><input list="cats" {...bind("category")} /><datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist></Field>
      <div className="sm:col-span-2"><Field label="Описание"><textarea rows={3} {...bind("description")} /></Field></div>
      <Field label="Адрес страницы" hint={`/photography/artists/${v.slug}`}><input {...bind("slug")} /></Field>
      <div className="self-center"><Switch label="Показывать на сайте" {...flip("published")} /></div>
      <div className="flex gap-2 sm:col-span-2">
        <button className={button} disabled={busy}>Сохранить</button>
        <button type="button" className={danger} disabled={busy} onClick={() => confirm(`Удалить артиста, все его события и фото (${photoCount}) навсегда?`) && deleteArtist(id)}>Удалить артиста</button>
      </div>
    </form>
  );
}

type AlbumValues = { title: string; slug: string; category: string; description: string; date: string; place: string; published: boolean; allowDownload: boolean; expiresAt: string; password: string };
export function AlbumForm({ id, kind, initial, categories, url, hasPassword, photoCount }: { id: string; kind: string; initial: AlbumValues; categories: string[]; url: string; hasPassword: boolean; photoCount: number }) {
  const { v, setV, bind, flip } = useForm(initial);
  const [act, busy] = useAct();
  const secret = kind === "private";
  return (
    <form className="grid max-w-3xl gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); act(() => updateAlbum(id, v), "Сохранено", () => setV((o) => ({ ...o, password: "" }))); }}>
      <Field label="Название"><input required {...bind("title")} /></Field>
      {!secret && <Field label="Категория" hint="Выбери или впиши новую"><input list="cats" {...bind("category")} /><datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist></Field>}
      <Field label="Дата"><input type="date" {...bind("date")} /></Field>
      <Field label="Место"><input placeholder="Клуб, город" {...bind("place")} /></Field>
      <div className="sm:col-span-2"><Field label="Описание"><textarea rows={2} {...bind("description")} /></Field></div>
      {secret && <>
        <Field label={hasPassword ? "Новый пароль" : "Пароль"} hint={hasPassword ? "Пусто: оставить прежний. Новый пароль закроет доступ всем, кто вошёл раньше" : "От 8 символов"}><input autoComplete="off" {...bind("password")} /></Field>
        <Field label="Открыта до" hint="Пусто: без срока"><input type="date" {...bind("expiresAt")} /></Field>
      </>}
      <Field label="Адрес" hint={url.replace(initial.slug, v.slug)}><input {...bind("slug")} /></Field>
      <div className="self-center">
        <Switch label={secret ? "Галерея открыта по паролю" : "Показывать на сайте"} {...flip("published")} />
        {secret && <Switch label="Можно скачивать оригиналы" {...flip("allowDownload")} />}
      </div>
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <button className={button} disabled={busy}>Сохранить</button>
        <button type="button" className={danger} disabled={busy} onClick={() => confirm(`Удалить альбом и все его фото (${photoCount}) навсегда?`) && deleteAlbum(id)}>Удалить альбом</button>
      </div>
    </form>
  );
}

type Key = { [K in keyof Settings]: Settings[K] extends string ? K : never }[keyof Settings];
export function SettingsForm({ initial, groups }: { initial: Settings; groups: { title: string; note?: string; fields: [Key, string, "long"?][] }[] }) {
  const [v, setV] = useState(initial);
  const [act, busy] = useAct();
  const all = groups.flatMap((g) => g.fields.map(([k]) => k));
  return (
    <form onSubmit={(e) => { e.preventDefault(); act(() => updateSettings(Object.fromEntries(all.map((k) => [k, v[k]])) as Partial<Settings>)); }}>
      {groups.map((g) => (
        <section key={g.title} className="mb-10">
          <h2 className="mb-1 text-xl font-bold">{g.title}</h2>
          {g.note && <p className="mb-4 max-w-2xl text-dim">{g.note}</p>}
          <div className="mt-4 grid max-w-3xl gap-4 sm:grid-cols-2">
            {g.fields.map(([k, label, long]) => (
              <div key={k} className={long ? "sm:col-span-2" : ""}>
                <Field label={label}>{long ? <textarea rows={4} className={input} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} /> : <input className={input} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />}</Field>
              </div>
            ))}
          </div>
        </section>
      ))}
      <button className={button} disabled={busy}>Сохранить</button>
    </form>
  );
}

export function SocialsForm({ initial }: { initial: Settings["socials"] }) {
  const [list, setList] = useState(initial);
  const [act, busy] = useAct();
  const edit = (i: number, p: Partial<Settings["socials"][number]>) => setList((l) => l.map((x, n) => (n === i ? { ...x, ...p } : x)));
  return (
    <form className="max-w-3xl space-y-2" onSubmit={(e) => { e.preventDefault(); act(() => updateSettings({ socials: list })); }}>
      {list.map((s, i) => (
        <div key={i} className="flex flex-wrap gap-2 sm:flex-nowrap">
          <input aria-label="Название" placeholder="Instagram" className={`${input} sm:max-w-44`} value={s.label} onChange={(e) => edit(i, { label: e.target.value })} />
          <input aria-label="Ссылка" placeholder="https://" className={input} value={s.url} onChange={(e) => edit(i, { url: e.target.value })} />
          <button type="button" className={danger} onClick={() => setList((l) => l.filter((_, n) => n !== i))}>Убрать</button>
        </div>
      ))}
      <div className="flex gap-2 pt-2"><button className={button} disabled={busy}>Сохранить</button><button type="button" className={quiet} onClick={() => setList((l) => [...l, { label: "", url: "" }])}>Добавить ссылку</button></div>
    </form>
  );
}

export function DownloadsForm({ initial }: { initial: Settings["downloads"] }) {
  const [act, busy] = useAct();
  return (
    <fieldset disabled={busy} className="space-y-2"><legend className="sr-only">Скачивание оригиналов</legend>
      {([["all", "Разрешить для всех фото"], ["selected", "Только для отмеченных фото"], ["none", "Запретить для всех"]] as const).map(([k, label]) => (
        <label key={k} className="flex min-h-9 items-center gap-3"><input type="radio" name="dl" defaultChecked={initial === k} onChange={() => act(() => updateSettings({ downloads: k }))} className="size-5 accent-[#17181b]" />{label}</label>
      ))}
    </fieldset>
  );
}

export function MediaKitForm({ kit }: { kit: Settings["mediaKit"] }) {
  const [act, busy] = useAct();
  const [note, setNote] = useState("");
  const toast = useToast();
  async function send(file?: File) {
    if (!file) return;
    try { await uploadFile("kit", undefined, file, (p) => setNote(`Загрузка ${Math.round(p * 100)}%`)); act(async () => ({ ok: true }), "PDF загружен"); } catch (e) { toast((e as Error).message, true); }
    setNote("");
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      {kit && <a href="/press-kit" className="underline underline-offset-4">{kit.name}</a>}
      <label className={`${quiet} has-focus-visible:outline-2`}><input type="file" accept="application/pdf" className="sr-only" onChange={(e) => send(e.target.files?.[0])} />{note || (kit ? "Заменить PDF" : "Загрузить PDF")}</label>
      {kit && <button type="button" className={danger} disabled={busy} onClick={() => confirm("Убрать PDF с сайта?") && act(removeMediaKit, "Убрано")}>Убрать</button>}
    </div>
  );
}

export function DemoButton() {
  const [act, busy] = useAct();
  return <button type="button" className={quiet} disabled={busy} onClick={() => confirm("Удалить все демо-фото, демо-артистов и демо-альбомы? Твои фотографии останутся.") && act(removeDemo, "Демо-контент удалён")}>{busy ? "Удаляю" : "Удалить демо-контент"}</button>;
}

export function BookingControls({ id, status }: { id: string; status: string }) {
  const [act, busy] = useAct();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select aria-label="Статус заявки" defaultValue={status} disabled={busy} onChange={(e) => act(() => setBookingStatus(id, e.target.value))} className={`${input} max-w-44`}>
        <option value="new">Новая</option><option value="in_progress">В работе</option><option value="completed">Завершена</option>
      </select>
      <button type="button" className={danger} disabled={busy} onClick={() => confirm("Удалить заявку и вложения навсегда?") && act(() => deleteBooking(id), "Удалено")}>Удалить</button>
    </div>
  );
}

export function AuthForm({ action, submit, fields, hidden = {} }: { action: (s: FormState, f: FormData) => Promise<FormState>; submit: string; fields: { name: string; label: string; type: string; autoComplete: string }[]; hidden?: Record<string, string> }) {
  const [state, run, busy] = useActionState(action, {});
  return (
    <form action={run} className="max-w-md space-y-4">
      {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {fields.map((f) => <Field key={f.name} label={f.label}><input required name={f.name} type={f.type} autoComplete={f.autoComplete} className={input} minLength={f.autoComplete === "new-password" ? 12 : undefined} /></Field>)}
      <p role="alert" className={state.error ? "text-[#b3190c]" : ""}>{state.error ?? state.ok}</p>
      <button className={button} disabled={busy}>{submit}</button>
    </form>
  );
}
