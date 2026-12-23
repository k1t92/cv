import Link from "next/link";
import { fullName } from "@/lib/settings-schema";
import { getSettings } from "@/lib/settings";
import type { World } from "@/lib/types";
import { CrossLink } from "./transition";

export async function Footer({ world, cta = true }: { world: World; cta?: boolean }) {
  const s = await getSettings();
  const hell = world === "photography";
  return (
    <footer className="shell mt-[clamp(6rem,14vw,13rem)] pb-24 md:pb-10">
      {cta && (
        <div className="mb-[clamp(5rem,10vw,9rem)] grid items-end gap-8 md:grid-cols-[1fr_auto]">
          <h2 className="display max-w-[14ch] text-[clamp(2.75rem,8vw,8rem)]">Let’s create something together.</h2>
          <Link href={`/book?as=${hell ? "photographer" : "model"}`} className="btn justify-self-start">Book me</Link>
        </div>
      )}
      <div className="flex flex-wrap justify-between gap-x-10 gap-y-5 border-t border-line pt-5 text-[0.9375rem]">
        <p>{fullName(s)}</p>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
          <CrossLink theme="gate" href="/" className="link">The Gate</CrossLink>
          <Link href="/press" className="link">Press kit</Link>
          {s.socials.map((x) => <a key={x.url} href={x.url} target="_blank" rel="noopener noreferrer" className="link">{x.label}</a>)}
          <Link href="/privacy" className="link">Privacy</Link>
        </nav>
      </div>
    </footer>
  );
}
