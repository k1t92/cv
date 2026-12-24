import Link from "next/link";
import { after } from "next/server";
import { Title } from "@/components/admin/auth-shell";
import { VisitsChart } from "@/components/admin/chart";
import { button, input } from "@/components/admin/styles";
import { breakdown, daysIn, dwell, METRICS, previous, purgeOld, series, shift, today, topArtists, topPhotos, totals, type Count, type Metric, type Range, type Unit } from "@/lib/analytics";
import { requireAdmin } from "@/lib/auth";

const isDay = (v?: string): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v));
const num = (n: number) => n.toLocaleString("ru-RU");
const time = (s: number) => (s < 60 ? `${Math.round(s)} с` : `${Math.floor(s / 60)} мин ${Math.round(s % 60)} с`);
const country = (c: string) => { try { return new Intl.DisplayNames("ru", { type: "region" }).of(c) ?? c; } catch { return c; } };
const DEVICE: Record<string, string> = { Desktop: "Компьютер", Mobile: "Телефон", Tablet: "Планшет" };

function Bars({ title, data, format = num, name = (s: string) => s, empty = "Пока нет данных" }: { title: string; data: Count[]; format?: (n: number) => string; name?: (s: string) => string; empty?: string }) {
  const max = Math.max(1, ...data.map((d) => d.n));
  return (
    <section>
      <h2 className="mb-3 text-lg font-bold">{title}</h2>
      {!data.length && <p className="text-dim">{empty}</p>}
      <ol className="space-y-2">{data.map((d) => (
        <li key={d.name}><span className="flex justify-between gap-4"><span className="truncate" title={name(d.name)}>{name(d.name)}</span><span className="shrink-0 tabular-nums">{format(d.n)}</span></span><span className="mt-1 block h-1.5 rounded-full bg-[#17181b12]"><i className="block h-full rounded-full bg-[#5b5f66]" style={{ width: `${(d.n / max) * 100}%` }} /></span></li>
      ))}</ol>
    </section>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  after(purgeOld);
  const q = await searchParams;
  const end = today();
  const preset = ["7", "30", "90", "365"].includes(q.days ?? "") ? Number(q.days) : 30;
  let r: Range = { from: shift(end, 1 - preset), to: end, world: q.world === "photography" || q.world === "modeling" ? q.world : "" };
  const custom = isDay(q.from) && isDay(q.to) && q.from <= q.to;
  if (custom) r = { ...r, from: q.from!, to: q.to! };
  if (daysIn(r) > 800) r.from = shift(r.to, -799);
  const n = daysIn(r);
  const unit: Unit = q.unit === "day" && n <= 120 ? "day" : q.unit === "week" || q.unit === "month" ? q.unit : n > 180 ? "month" : n > 60 ? "week" : "day";
  const metric = (q.metric && q.metric in METRICS ? q.metric : "photo_open") as Metric;
  const [t, before, points, photos, artists, galleries, pages, sources, devices, browsers, countries] = await Promise.all([
    totals(r), totals(previous(r)), series(r, unit), topPhotos(r, metric), topArtists(r), dwell(r), breakdown(r, "path", 10), breakdown(r, "source"), breakdown(r, "device"), breakdown(r, "browser"), breakdown(r, "country"),
  ]);
  const link = (p: Record<string, string>) => { const u = new URLSearchParams({ ...(custom ? { from: r.from, to: r.to } : { days: String(preset) }), world: r.world, unit, metric, ...p }); if (p.days) { u.delete("from"); u.delete("to"); u.delete("unit"); } return `?${u}`; };
  const tab = (href: string, label: string, on: boolean) => <Link key={href} href={href} scroll={false} aria-current={on || undefined} className={`flex min-h-10 items-center rounded-md px-3 font-medium ${on ? "bg-[#17181b] text-white" : "hover:bg-[#17181b12]"}`}>{label}</Link>;
  const stat = (label: string, key: keyof typeof t, format = num) => {
    const was = before[key], change = was ? Math.round(((t[key] - was) / was) * 100) : null;
    return <div key={key} className="border-t border-[#17181b2e] pt-2"><dt className="text-dim">{label}</dt><dd className="text-3xl font-bold tabular-nums">{format(t[key])}</dd><dd className="text-sm text-dim">{change === null ? "раньше данных нет" : `${change > 0 ? "+" : ""}${change}% к прошлому периоду`}</dd></div>;
  };
  const share = t.views ? Math.round(((t.views - t.anonymous) / t.views) * 100) : 0;
  return (
    <>
      <Title>Аналитика</Title>
      <div className="mb-8 flex flex-wrap items-end gap-x-6 gap-y-3">
        <nav aria-label="Период" className="flex flex-wrap gap-1">{[["7", "Неделя"], ["30", "Месяц"], ["90", "Квартал"], ["365", "Год"]].map(([d, l]) => tab(link({ days: d }), l, !custom && String(preset) === d))}</nav>
        <nav aria-label="Направление" className="flex flex-wrap gap-1">{[["", "Всё"], ["photography", "Photography"], ["modeling", "Modeling"]].map(([w, l]) => tab(link({ world: w }), l, r.world === w))}</nav>
        <form className="flex flex-wrap items-end gap-2 [&>input]:w-40"><input type="hidden" name="world" value={r.world} /><input type="hidden" name="metric" value={metric} />
          <input type="date" name="from" aria-label="С даты" defaultValue={r.from} className={input} /><input type="date" name="to" aria-label="По дату" defaultValue={r.to} className={input} /><button className={button}>Показать</button></form>
      </div>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-6 md:grid-cols-4">
        {stat("Просмотры страниц", "views")}{stat("Посетители по дням", "visitors")}{stat("Уникальные", "uniques")}{stat("Вернулись", "returning")}
        {stat("Визиты", "sessions")}{stat("Средний визит", "duration", time)}{stat("Открытия фото", "opens")}{stat("Скачивания", "downloads")}
      </dl>
      <p className="mt-4 max-w-3xl text-sm text-dim">Посетители, визиты и их длительность видны только у тех, кто согласился на статистику: это {share}% просмотров. Остальные считаются без идентификатора, поэтому реальных людей больше.</p>

      <section className="mt-10 rounded-lg bg-white p-4 md:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-bold">Просмотры страниц</h2><nav aria-label="Шаг" className="flex gap-1">{([["day", "Дни"], ["week", "Недели"], ["month", "Месяцы"]] as const).filter(([u]) => u !== "day" || n <= 120).map(([u, l]) => tab(link({ unit: u }), l, unit === u))}</nav></div>
        <VisitsChart data={points} unit={unit} />
      </section>

      <section className="mt-12">
        <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2"><h2 className="text-lg font-bold">Топ-10 фото</h2><nav aria-label="Показатель" className="flex flex-wrap gap-1">{Object.entries(METRICS).map(([k, l]) => tab(link({ metric: k }), l, metric === k))}</nav></div>
        {!photos.length && <p className="text-dim">Пока нет данных</p>}
        <ol className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">{photos.map((p) => (
          <li key={p.id}><Link href={`/admin/albums/${p.albumId}`} className="block hover:underline"><img src={`/media/${p.id}/${p.version}-480.webp`} alt="" loading="lazy" className="aspect-square w-full rounded bg-[#17181b0f] object-contain" /><span className="mt-1.5 flex justify-between gap-3"><span className="truncate">{p.title || p.owner}</span><b className="tabular-nums">{num(p.n)}</b></span></Link></li>
        ))}</ol>
      </section>

      <div className="mt-12 grid gap-x-12 gap-y-12 lg:grid-cols-2">
        <Bars title="Топ-10 артистов (страница и открытые фото)" data={artists} />
        <Bars title="Где задерживаются дольше, в среднем за просмотр" data={galleries} format={time} />
        <Bars title="Популярные страницы" data={pages} />
        <Bars title="Откуда приходят" data={sources} name={(s) => (s === "Direct" ? "Прямой заход или неизвестно" : s)} />
        <Bars title="Устройства" data={devices} name={(d) => DEVICE[d] ?? d} />
        <Bars title="Браузеры" data={browsers} />
        <Bars title="Страны" data={countries} name={country} empty="Страну определяет хостинг (Vercel или Cloudflare). Локально её нет." />
      </div>
    </>
  );
}
