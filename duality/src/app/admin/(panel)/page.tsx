import { count, eq, sql } from "drizzle-orm";
import Link from "next/link";
import { DemoButton } from "@/components/admin/forms";
import { Title } from "@/components/admin/auth-shell";
import { artists, bookingRequests, db, photos } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { bookingInbox, mailConfigured } from "@/lib/mail";
import { getSettings } from "@/lib/settings";

export default async function Page() {
  await requireAdmin();
  const [s, [p], [a], [b]] = await Promise.all([
    getSettings(),
    db.select({ all: count(), demo: sql<number>`(count(*) filter (where ${photos.demo}))::int`, bytes: sql<number>`coalesce(sum(${photos.bytes}), 0)::float` }).from(photos),
    db.select({ n: count() }).from(artists),
    db.select({ fresh: count() }).from(bookingRequests).where(eq(bookingRequests.status, "new")),
  ]);
  const placeholder = (...v: string[]) => v.some((x) => /^\[.*\]$/.test(x.trim()));
  const steps = [
    { ok: !placeholder(s.surname, s.contactEmail), text: "Впиши фамилию и контактный email", href: "/admin/settings" },
    { ok: p.all - p.demo > 0, text: "Добавь первого артиста и загрузи свои фото", href: "/admin/photography" },
    { ok: !placeholder(s.photoAbout, s.modelAbout, s.pressBio), text: "Напиши тексты о себе", href: "/admin/settings" },
    { ok: !placeholder(s.height, s.clothing, s.shoes, s.eyes, s.hair, s.agency), text: "Заполни параметры модели", href: "/admin/modeling" },
    { ok: !placeholder(s.legalName, s.legalContact), text: "Укажи данные для Privacy Policy", href: "/admin/settings" },
    { ok: mailConfigured() && !!bookingInbox(), text: "Подключи почту для заявок (переменные окружения, см. README)", href: "/admin/bookings" },
  ];
  return (
    <>
      <Title>Обзор</Title>
      <p className="text-lg">На сайте {p.all} фото и артистов: {a.n}. Оригиналы занимают {(p.bytes / 1073741824).toFixed(2)} ГБ. {b.fresh ? <Link href="/admin/bookings" className="font-semibold underline underline-offset-4">Новых заявок: {b.fresh}</Link> : "Новых заявок нет."}</p>
      {steps.some((x) => !x.ok) && (
        <section className="mt-8 max-w-2xl">
          <h2 className="mb-2 text-xl font-bold">Что осталось сделать до запуска</h2>
          <ul className="divide-y divide-[#17181b1f] border-y border-[#17181b1f]">
            {steps.map((x) => <li key={x.text}>{x.ok ? <span className="flex min-h-12 items-center text-dim line-through">{x.text}</span> : <Link href={x.href} className="flex min-h-12 items-center justify-between font-medium hover:underline">{x.text}<span aria-hidden>→</span></Link>}</li>)}
          </ul>
        </section>
      )}
      {p.demo > 0 && (
        <section className="mt-10 max-w-2xl">
          <h2 className="mb-1 text-xl font-bold">Демо-контент</h2>
          <p className="mb-4 text-dim">Сейчас на сайте {p.demo} временных изображений с надписью Placeholder. Когда загрузишь свои, удали их одной кнопкой.</p>
          <DemoButton />
        </section>
      )}
    </>
  );
}
