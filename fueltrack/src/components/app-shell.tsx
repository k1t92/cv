"use client";

import { BookOpen, LayoutDashboard, Package, Plus, Settings as SettingsIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { AddFoodSheet } from "./add-food-sheet";
import { useApp } from "./app-provider";
import { Logo } from "./login";
import { cx } from "./ui";

const NAV = [
  { href: "/", label: "Главная", icon: LayoutDashboard },
  { href: "/diary", label: "Дневник", icon: BookOpen },
  { href: "/products", label: "Продукты", icon: Package },
  { href: "/settings", label: "Настройки", icon: SettingsIcon },
];

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { date } = useApp();
  const [adding, setAdding] = useState(false);
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <div className="min-h-dvh md:flex">
      {/* боковая навигация (компьютер) */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-border bg-surface px-3 py-5 md:flex">
        <div className="mb-6 flex items-center gap-2.5 px-2">
          <Logo size={32} />
          <span className="text-[15px] font-semibold">FuelTrack</span>
        </div>
        <button
          onClick={() => setAdding(true)}
          className="mb-4 flex h-10 items-center justify-center gap-2 rounded-xl bg-accent text-sm font-medium text-accent-fg hover:brightness-95"
        >
          <Plus size={18} /> Добавить еду
        </button>
        <nav className="flex flex-col gap-0.5">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={cx(
                "flex h-10 items-center gap-3 rounded-xl px-3 text-sm transition-colors",
                active(href) ? "bg-surface-2 font-medium text-text" : "text-muted hover:bg-surface-2 hover:text-text",
              )}
            >
              <Icon size={18} /> {label}
            </Link>
          ))}
        </nav>
        <p className="mt-auto px-3 text-xs text-muted">Рецепты, меню, закупки, заготовки и холодильник появятся на следующих этапах.</p>
      </aside>

      <main className="min-w-0 flex-1 pb-28 md:pb-10">
        <div className="pt-safe mx-auto w-full max-w-5xl px-4 py-4 md:px-8 md:py-8">{children}</div>
      </main>

      {/* нижняя навигация (телефон) */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 backdrop-blur md:hidden">
        <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center">
          {NAV.slice(0, 2).map((n) => <NavItem key={n.href} {...n} active={active(n.href)} />)}
          <div className="flex justify-center">
            <button
              onClick={() => setAdding(true)}
              aria-label="Добавить еду"
              className="-mt-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-accent-fg shadow-lg active:scale-95"
            >
              <Plus size={26} />
            </button>
          </div>
          {NAV.slice(2).map((n) => <NavItem key={n.href} {...n} active={active(n.href)} />)}
        </div>
      </nav>

      <AddFoodSheet open={adding} onClose={() => setAdding(false)} date={date} />
    </div>
  );
}

function NavItem({ href, label, icon: Icon, active }: (typeof NAV)[number] & { active: boolean }) {
  return (
    <Link href={href} className={cx("flex flex-col items-center gap-0.5 text-[11px]", active ? "text-accent" : "text-muted")}>
      <Icon size={22} strokeWidth={active ? 2.2 : 1.8} />
      {label}
    </Link>
  );
}
