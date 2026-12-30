import { Camera, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Button, Card, Field, NumInput, Page, SectionTitle, Segmented, Sheet, Stat, confirmAction, inputCls, useToast } from "@/components/ui";
import { db, saveSettings, uid } from "@/lib/db";
import { useSettings } from "@/lib/hooks";
import { fmtDate, isoDate } from "@/lib/logic";
import type { BodyEntry, Photo } from "@/lib/types";
import { LineSeries, RANGES_EXPORT as RANGES, since, type Range } from "./Progress";

type K = "weight" | "chest" | "waist" | "arm" | "thigh";
const LABEL: Record<K, string> = { weight: "Вес", chest: "Грудь", waist: "Талия", arm: "Рука", thigh: "Бедро" };
const UNIT: Record<K, string> = { weight: "кг", chest: "см", waist: "см", arm: "см", thigh: "см" };

async function compress(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob((b) => res(b ?? file), "image/jpeg", 0.82));
}

function PhotoThumb({ p, onOpen }: { p: Photo; onOpen: (url: string) => void }) {
  const [url, setUrl] = useState("");
  useEffect(() => { const u = URL.createObjectURL(p.blob); setUrl(u); return () => URL.revokeObjectURL(u); }, [p.blob]);
  return (
    <button onClick={() => onOpen(url)} className="relative aspect-[3/4] overflow-hidden rounded-xl bg-surface-2">
      {url && <img src={url} alt={`Фото ${p.date}`} className="h-full w-full object-cover" />}
      <span className="absolute bottom-1 left-1 rounded bg-black/70 px-1.5 text-[10px] font-semibold">{fmtDate(new Date(p.date + "T12:00").getTime(), { day: "numeric", month: "short", year: "2-digit" })}</span>
    </button>
  );
}

export default function Body() {
  const toast = useToast();
  const settings = useSettings();
  const entries = useLiveQuery(() => db.body.orderBy("date").reverse().toArray()) ?? [];
  const photos = useLiveQuery(() => db.photos.orderBy("date").reverse().toArray()) ?? [];
  const [k, setK] = useState<K>("weight");
  const [range, setRange] = useState<Range>("all");
  const [form, setForm] = useState<Partial<BodyEntry> | null>(null);
  const [view, setView] = useState<{ url: string; id: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const latest = (key: K) => entries.find((e) => e[key] != null)?.[key];
  const w = latest("weight");
  const bmi = w && settings.heightCm ? w / (settings.heightCm / 100) ** 2 : null;
  const data = useMemo(() => entries.filter((e) => e[k] != null && new Date(e.date).getTime() >= since(range)).slice().reverse()
    .map((e) => ({ label: fmtDate(new Date(e.date + "T12:00").getTime()), value: e[k] as number })), [entries, k, range]);
  const first = data[0]?.value, last = data[data.length - 1]?.value;

  async function saveEntry() {
    if (!form?.date) return;
    const e: BodyEntry = { id: form.id ?? uid(), date: form.date, weight: form.weight ?? undefined, chest: form.chest ?? undefined, waist: form.waist ?? undefined, arm: form.arm ?? undefined, thigh: form.thigh ?? undefined, note: form.note?.trim() || undefined, updatedAt: Date.now() };
    if ([e.weight, e.chest, e.waist, e.arm, e.thigh].every((x) => x == null)) return toast("Заполни хотя бы одно поле", "error");
    await db.body.put(e);
    setForm(null);
    toast("Сохранено");
  }

  return (
    <Page back title="Body Tracking" right={<Button size="sm" variant="primary" onClick={() => setForm({ date: isoDate(), weight: w })}><Plus size={16} />Запись</Button>}>
      <div className="grid grid-cols-3 gap-2.5">
        <Stat label="Вес" value={w ?? "—"} hint="кг" accent />
        <Stat label="Рост" value={settings.heightCm ?? "—"} hint="см" />
        <Stat label="ИМТ" value={bmi ? bmi.toFixed(1) : "—"} hint={settings.heightCm ? undefined : "укажи рост"} />
      </div>
      <Card className="mt-2.5">
        <Field label="Рост, см (профиль)"><NumInput value={settings.heightCm} onChange={(v) => saveSettings({ heightCm: v ?? undefined })} /></Field>
      </Card>

      <SectionTitle>Графики</SectionTitle>
      <Card>
        <Segmented value={k} onChange={setK} options={(Object.keys(LABEL) as K[]).map((x) => ({ value: x, label: LABEL[x] }))} />
        <Segmented className="mt-2" value={range} onChange={setRange} options={RANGES} />
        <div className="mt-3"><LineSeries data={data} unit={UNIT[k]} /></div>
        {data.length > 1 && first != null && last != null && <p className="mt-2 text-center text-sm text-muted">Изменение за период: <b className="text-ink">{last - first > 0 ? "+" : ""}{(last - first).toFixed(1)} {UNIT[k]}</b></p>}
      </Card>

      <SectionTitle right={<button onClick={() => file.current?.click()} className="flex items-center gap-1 text-xs font-semibold text-lime"><Camera size={14} />Добавить</button>}>Фото прогресса</SectionTitle>
      <input ref={file} type="file" accept="image/*" multiple hidden onChange={async (e) => {
        const files = [...(e.target.files ?? [])];
        for (const f of files) await db.photos.add({ id: uid(), date: isoDate(f.lastModified || Date.now()), blob: await compress(f), createdAt: Date.now() });
        if (files.length) toast(`Фото добавлено: ${files.length}`);
        e.target.value = "";
      }} />
      {photos.length ? (
        <div className="grid grid-cols-3 gap-2">{photos.map((p) => <PhotoThumb key={p.id} p={p} onOpen={(url) => setView({ url, id: p.id })} />)}</div>
      ) : (
        <Card onClick={() => file.current?.click()}><div className="flex items-center gap-3 text-sm text-muted"><Camera size={18} className="text-lime" />Фото хранятся только на устройстве и попадают в резервную копию.</div></Card>
      )}

      <SectionTitle>Записи</SectionTitle>
      <Card className="divide-y divide-line p-0">
        {entries.length === 0 && <p className="p-4 text-sm text-muted">Записей нет.</p>}
        {entries.map((e) => (
          <button key={e.id} onClick={() => setForm(e)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
            <span className="w-16 text-sm text-muted">{fmtDate(new Date(e.date + "T12:00").getTime())}</span>
            <span className="flex-1 text-sm tabular">{(Object.keys(LABEL) as K[]).filter((x) => e[x] != null).map((x) => `${LABEL[x]} ${e[x]}`).join(" · ")}</span>
          </button>
        ))}
      </Card>

      <Sheet open={!!form} onClose={() => setForm(null)} title={form?.id ? "Изменить запись" : "Новая запись"}>
        {form && (
          <div className="space-y-3">
            <Field label="Дата"><input type="date" className={inputCls} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              {(Object.keys(LABEL) as K[]).map((x) => <Field key={x} label={`${LABEL[x]}, ${UNIT[x]}`}><NumInput value={form[x] ?? null} onChange={(v) => setForm({ ...form, [x]: v ?? undefined })} /></Field>)}
            </div>
            <Field label="Заметка"><input className={inputCls} value={form.note ?? ""} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
            <Button variant="primary" className="w-full" onClick={saveEntry}>Сохранить</Button>
            {form.id && <Button variant="danger" className="w-full" onClick={async () => { if (confirmAction("Удалить запись?")) { await db.body.delete(form.id!); setForm(null); } }}><Trash2 size={16} />Удалить</Button>}
          </div>
        )}
      </Sheet>

      <Sheet open={!!view} onClose={() => setView(null)} title="Фото">
        {view && <>
          <img src={view.url} alt="Фото прогресса" className="w-full rounded-xl" />
          <Button variant="danger" className="mt-3 w-full" onClick={async () => { if (confirmAction("Удалить фото?")) { await db.photos.delete(view.id); setView(null); } }}><Trash2 size={16} />Удалить фото</Button>
        </>}
      </Sheet>
    </Page>
  );
}
