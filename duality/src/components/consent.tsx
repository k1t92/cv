"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { readConsent, type Consent } from "@/lib/track";

async function save(value: Exclude<Consent, null>) {
  await fetch("/api/consent", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ value }) });
}

/**
 * Both answers cost one click and look the same; nothing optional is stored before "Allow".
 * That is why the question can wait until the first look at the photos: it appears on scroll, or after 12 seconds.
 */
export function ConsentBanner() {
  const [show, setShow] = useState(false);
  const path = usePathname();
  useEffect(() => {
    if (path === "/" || readConsent() !== null) return setShow(false);
    const ask = () => setShow(readConsent() === null);
    const scrolled = () => { if (scrollY > innerHeight * 0.4) ask(); };
    const timer = setTimeout(ask, 12_000);
    addEventListener("scroll", scrolled, { passive: true });
    return () => { clearTimeout(timer); removeEventListener("scroll", scrolled); };
  }, [path]);
  if (!show) return null;
  const answer = (v: "all" | "anon") => { setShow(false); save(v); };
  return (
    <aside aria-label="Cookie choice" data-world="hell" className="fixed inset-x-3 bottom-3 z-50 bg-panel! p-5 text-[0.9375rem] shadow-[0_0_0_1px_#ece7e42b] md:right-auto md:left-6 md:bottom-6 md:max-w-sm">
      <p>May this site remember your browser to tell new visitors from returning ones? No ads, no third parties. <Link href="/privacy" className="link">Privacy</Link></p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {(["anon", "all"] as const).map((v) => (
          <button key={v} type="button" onClick={() => answer(v)} className="min-h-11 bg-fg font-semibold text-black hover:bg-white">{v === "all" ? "Allow" : "Decline"}</button>
        ))}
      </div>
    </aside>
  );
}

const OPTIONS = [
  ["all", "Full statistics", "A random ID in a cookie tells new and returning visits apart."],
  ["anon", "Anonymous counters only", "Page views are counted without any ID or cookie."],
  ["off", "Nothing at all", "Your visit is not counted in any way."],
] as const;

export function ConsentSettings() {
  const [value, setValue] = useState<Consent>(null);
  useEffect(() => setValue(readConsent() ?? "anon"), []);
  return (
    <fieldset className="my-8 border-y border-line">
      <legend className="sr-only">Statistics</legend>
      {OPTIONS.map(([v, title, text]) => (
        <label key={v} className="flex gap-4 border-b border-line py-4 last:border-0">
          <input type="radio" name="consent" className="mt-1.5 size-4 accent-current" checked={value === v} onChange={() => { setValue(v); save(v); }} />
          <span><span className="font-semibold">{title}</span><br /><span className="text-dim">{text}</span></span>
        </label>
      ))}
    </fieldset>
  );
}
