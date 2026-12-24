"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [["/admin", "Обзор"], ["/admin/photography", "Фотография"], ["/admin/modeling", "Моделинг"], ["/admin/featured", "Selected Works"], ["/admin/private", "Закрытые"], ["/admin/bookings", "Заявки"], ["/admin/analytics", "Аналитика"], ["/admin/settings", "Настройки"]];
export function AdminNav({ fresh }: { fresh: number }) {
  const path = usePathname();
  return (
    <nav aria-label="Разделы админки" className="-mx-1 flex gap-1 overflow-x-auto lg:flex-col">
      {LINKS.map(([href, label]) => {
        const on = href === "/admin" ? path === href : path.startsWith(href);
        return <Link key={href} href={href} aria-current={on ? "page" : undefined} className={`flex min-h-11 shrink-0 items-center justify-between gap-3 rounded-md px-3 font-medium ${on ? "bg-[#17181b] text-white" : "hover:bg-[#17181b12]"}`}>{label}{href.endsWith("bookings") && fresh > 0 && <span className="rounded-full bg-[#d43a2a] px-2 text-sm text-white">{fresh}</span>}</Link>;
      })}
      <a href="/" target="_blank" className="flex min-h-11 shrink-0 items-center px-3 text-dim hover:underline">Открыть сайт</a>
    </nav>
  );
}
