"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import type { World } from "@/lib/types";
import { CrossLink } from "./transition";

const NAV = {
  photography: [["Artists", "/photography#artists"], ["About", "/photography/about"], ["Press", "/press"], ["Search", "/search?world=photography"]],
  modeling: [["Portfolio", "/modeling/portfolio"], ["Digitals", "/modeling/digitals"], ["About", "/modeling/about"], ["Press", "/press"], ["Search", "/search?world=modeling"]],
} as const;

export function Header({ world, name, overlay }: { world: World; name: string; overlay?: boolean }) {
  const menu = useRef<HTMLDialogElement>(null);
  const path = usePathname();
  const hell = world === "photography";
  const other = hell ? { href: "/modeling", theme: "heaven", label: "Modeling" } as const : { href: "/photography", theme: "hell", label: "Photography" } as const;
  useEffect(() => { menu.current?.close(); }, [path]);
  const book = `/book?as=${hell ? "photographer" : "model"}`;

  return (
    <header className={`shell z-30 flex min-h-18 items-center justify-between gap-6 text-[0.9375rem] ${overlay ? "absolute inset-x-0 top-0" : "relative"}`}>
      <Link href={`/${world}`} className={`shrink-0 py-3 ${hell ? "font-[800] uppercase [font-stretch:125%]" : "fine-sm text-[1.3rem]"}`}>
        {name} <span className="opacity-60">/</span> {hell ? "Photography" : "Model"}
      </Link>
      <nav aria-label="Main" className="hidden items-center gap-x-7 lg:flex">
        <CrossLink theme="gate" href="/" className="link py-3 decoration-transparent!">The Gate</CrossLink>
        {NAV[world].map(([label, href]) => (
          <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className="link py-3 decoration-transparent! aria-[current]:decoration-current!">{label}</Link>
        ))}
        <CrossLink theme={other.theme} href={other.href} className="link py-3 decoration-transparent!">{other.label}</CrossLink>
        <Link href={book} className={`px-4 py-2 font-semibold ${hell ? "bg-accent text-black" : "rounded-full bg-fg text-bg"}`}>Book me</Link>
      </nav>
      <button type="button" className="-mr-2 min-h-11 px-2 font-semibold lg:hidden" onClick={() => menu.current?.showModal()}>Menu</button>

      <dialog ref={menu} aria-label="Menu" onClick={(e) => (e.target as Element).closest("a") && menu.current?.close()}
        className="m-0 h-dvh w-screen bg-bg text-fg transition-opacity duration-300 starting:opacity-0">
        <div className="shell flex min-h-full flex-col pb-8">
          <div className="flex min-h-18 items-center justify-end">
            <button type="button" className="-mr-2 min-h-11 px-2 font-semibold" onClick={() => menu.current?.close()}>Close</button>
          </div>
          <nav aria-label="Mobile" className="display mt-auto flex flex-col gap-1 text-[clamp(2.75rem,15vw,5rem)]">
            {NAV[world].map(([label, href]) => <Link key={href} href={href}>{label}</Link>)}
            <Link href={book} className="text-accent">Book me</Link>
          </nav>
          <div className="mt-10 flex justify-between border-t border-line pt-4">
            <CrossLink theme="gate" href="/" className="py-2">Back to the Gate</CrossLink>
            <CrossLink theme={other.theme} href={other.href} className="py-2">{other.label}</CrossLink>
          </div>
        </div>
      </dialog>
    </header>
  );
}
