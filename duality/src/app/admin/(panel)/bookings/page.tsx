import { desc, eq, inArray } from "drizzle-orm";
import Link from "next/link";
import { Title } from "@/components/admin/auth-shell";
import { BookingControls } from "@/components/admin/forms";
import { quiet } from "@/components/admin/styles";
import { BOOKING_STATUSES, bookingAttachments, bookingRequests as b, db } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { mailConfigured } from "@/lib/mail";

const ROLE = { photographer: "Фотограф", model: "Модель", other: "Оба / другое" };
const FILTER = { "": "Все", new: "Новые", in_progress: "В работе", completed: "Завершённые" };

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireAdmin();
  const wanted = (await searchParams).status;
  const status = BOOKING_STATUSES.find((s) => s === wanted);
  const list = await db.select().from(b).where(status ? eq(b.status, status) : undefined).orderBy(desc(b.createdAt)).limit(300);
  const files = list.length ? await db.select().from(bookingAttachments).where(inArray(bookingAttachments.bookingId, list.map((x) => x.id))) : [];
  const ready = mailConfigured() && process.env.BOOKING_TO;
  return (
    <>
      <Title>Заявки</Title>
      {!ready && <p className="mb-6 max-w-2xl rounded-md bg-[#fff1d6] p-4">Письма пока не отправляются: заявки сохраняются только здесь. Задай MAIL_FROM, BOOKING_TO и ключ Resend или SMTP в переменных окружения (см. README).</p>}
      <nav aria-label="Фильтр" className="mb-6 flex flex-wrap gap-1">
        {Object.entries(FILTER).map(([k, label]) => <Link key={k} href={k ? `?status=${k}` : "?"} className={`flex min-h-11 items-center rounded-md px-3 font-medium ${(status ?? "") === k ? "bg-[#17181b] text-white" : "hover:bg-[#17181b12]"}`}>{label}</Link>)}
      </nav>
      {!list.length && <p className="text-dim">Здесь пусто.</p>}
      <ul className="max-w-4xl divide-y divide-[#17181b2e] border-y border-[#17181b2e]">
        {list.map((x) => (
          <li key={x.id} className="py-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold">{x.name}{x.company && `, ${x.company}`}</h2>
                <p className="text-dim">{ROLE[x.role]} · {x.createdAt.toLocaleString("ru-RU", { dateStyle: "long", timeStyle: "short", timeZone: process.env.ANALYTICS_TZ || "Europe/Warsaw" })}{x.emailStatus === "failed" && <b className="text-[#b3190c]"> · письмо не ушло</b>}</p>
              </div>
              <BookingControls key={x.status} id={x.id} status={x.status} />
            </div>
            <dl className="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-[12rem_1fr]">{Object.entries(x.details).map(([k, v]) => <div key={k} className="contents"><dt className="text-dim">{k}</dt><dd className="break-words">{v}</dd></div>)}</dl>
            <p className="mt-3 max-w-[70ch] break-words whitespace-pre-line">{x.message}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <a href={`mailto:${encodeURIComponent(x.email).replace("%40", "@")}?subject=${encodeURIComponent("Re: your booking request")}`} className={quiet}>Ответить: {x.email}</a>
              {files.filter((f) => f.bookingId === x.id).map((f) => <a key={f.id} href={`/api/admin/attachments/${f.id}`} className={quiet}>{f.name}</a>)}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
