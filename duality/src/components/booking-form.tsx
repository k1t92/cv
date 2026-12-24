"use client";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { submitBooking, type BookingState } from "@/app/(site)/book/actions";
import { MAX_FILE_BYTES, MAX_FILES, ROLES, type Role } from "@/lib/booking";
import { Header } from "./header";

type Attached = { id: number; name: string; token?: string; error?: string };
const THEME = { photographer: "hell", model: "heaven", other: "hell" } as const;

export function BookingPage({ initial, stamp, name, children }: { initial: Role | null; stamp: string; name: string; children: React.ReactNode }) {
  const [role, setRole] = useState<Role | null>(initial);
  const [state, action, busy] = useActionState<BookingState, FormData>(submitBooking, { status: "idle" });
  const [values, setValues] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<Attached[]>([]);
  const [fileNote, setFileNote] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const done = useRef<HTMLHeadingElement>(null);
  const next = useRef(0);
  const theme = role ? THEME[role] : "hell";
  const uploading = files.some((f) => !f.token && !f.error);

  useEffect(() => {
    if (state.status === "sent") { scrollTo({ top: 0 }); done.current?.focus(); }
    if (state.status === "error") form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state]);

  async function attach(list: FileList | null) {
    setFileNote("");
    const room = MAX_FILES - files.filter((f) => !f.error).length;
    const picked = [...(list ?? [])];
    if (picked.length > room) setFileNote(`Up to ${MAX_FILES} files, so the rest were left out.`);
    await Promise.all(picked.slice(0, room).map(async (file) => {
      const id = next.current++;
      const patch = (p: Partial<Attached>) => setFiles((all) => all.map((f) => (f.id === id ? { ...f, ...p } : f)));
      setFiles((all) => [...all, { id, name: file.name }]);
      if (file.size > MAX_FILE_BYTES) return patch({ error: "over 4 MB" });
      try {
        const res = await fetch("/api/booking/attachments", { method: "POST", body: file, headers: { "X-File-Name": encodeURIComponent(file.name), "Content-Type": "application/octet-stream" } });
        const data = await res.json();
        patch(res.ok ? { token: data.token } : { error: data.error });
      } catch { patch({ error: "upload failed" }); }
    }));
  }

  const error = (k: string) => state.errors?.[k] && <span id={`e-${k}`} className={`mt-1 block text-[0.9375rem] ${theme === "hell" ? "text-accent" : "text-[#b3190c]"}`}>{state.errors[k]}</span>;
  const bind = (k: string) => ({
    name: k, value: values[k] ?? "", "aria-invalid": state.errors?.[k] ? true : undefined, "aria-describedby": state.errors?.[k] ? `e-${k}` : undefined,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setValues((v) => ({ ...v, [k]: e.target.value })),
  });

  return (
    <div data-world={theme} data-cursor-zone className="flex min-h-dvh flex-col transition-colors duration-700">
      <Header world={theme === "hell" ? "photography" : "modeling"} name={name} />
      <main id="main" className="shell grow">
        {state.status === "sent" ? (
          <section className="grid min-h-[70svh] content-center gap-6">
            <h1 ref={done} tabIndex={-1} className="display text-[clamp(3.5rem,13vw,12rem)] outline-none">{state.name ? `Thank you, ${state.name}.` : "Thank you."}</h1>
            <p className="lead">Your request has arrived. The answer will come to the email address you left.</p>
            <Link href={theme === "hell" ? "/photography" : "/modeling"} className="btn justify-self-start">Back to the work</Link>
          </section>
        ) : (
          <form ref={form} action={action} noValidate>
            <h1 className="display max-w-[12ch] pt-[clamp(2rem,5vw,5rem)] text-[clamp(3.25rem,11vw,11rem)]">Let’s create something together.</h1>
            <fieldset className="mt-[clamp(2.5rem,6vw,5rem)]">
              <legend className="mb-4 text-lg">Book me as</legend>
              <div className="grid gap-2 md:grid-cols-3">
                {(Object.keys(ROLES) as Role[]).map((r) => (
                  <label key={r} data-world={THEME[r]} className={`relative flex min-h-24 items-end p-5 text-[clamp(1.75rem,3vw,2.75rem)] outline-offset-4 has-focus-visible:outline-2 has-focus-visible:outline-current md:min-h-40 ${THEME[r] === "hell" ? "loud bg-[#161315]! text-[#ece7e4]!" : "fine bg-white! text-[#17181b]!"} ${r === "other" ? "bg-linear-to-r! from-[#161315] from-50% to-white to-50%" : ""} ${role === r ? "shadow-[inset_0_0_0_3px_#ff3b2b]" : "shadow-[inset_0_0_0_1px_#80808066]"}`}>
                    <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} className="sr-only" />
                    {r === "other" ? <span className="flex w-full justify-between"><span className="loud">Both</span><span className="fine normal-case text-[#17181b]">Other</span></span> : ROLES[r].label}
                  </label>
                ))}
              </div>
            </fieldset>

            {role && (
              <div className="mt-14 grid gap-x-10 gap-y-8 md:grid-cols-6">
                {ROLES[role].fields.map((f) => (
                  <label key={f.name} className="block md:col-span-3 lg:col-span-2">
                    <span className="text-[0.9375rem]">{f.label}</span>
                    {f.options ? (
                      <select {...bind(f.name)} className="field"><option value="">Choose</option>{f.options.map((o) => <option key={o}>{o}</option>)}</select>
                    ) : (
                      <input type={f.type ?? "text"} required={f.required} autoComplete={f.autoComplete} maxLength={300} {...bind(f.name)} className="field" />
                    )}
                    {error(f.name)}
                  </label>
                ))}
                <label className="block md:col-span-6">
                  <span className="text-[0.9375rem]">{ROLES[role].message}</span>
                  <textarea required rows={5} maxLength={5000} {...bind("message")} className="field resize-y" />
                  {error("message")}
                </label>

                <div className="md:col-span-6">
                  <p className="text-[0.9375rem]">References (optional)</p>
                  <label className="mt-2 flex min-h-20 items-center justify-center border border-dashed border-dim px-5 text-center has-focus-visible:outline-2"
                    onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); attach(e.dataTransfer.files); }}>
                    <input type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only" onChange={(e) => { attach(e.target.files); e.target.value = ""; }} />
                    <span><span className="link">Choose files</span> or drop them here. JPG, PNG, WebP or PDF, up to 4 MB each.</span>
                  </label>
                  <ul aria-live="polite">
                    {files.map((f) => (
                      <li key={f.id} className="flex items-center justify-between gap-4 border-b border-line">
                        <span className="min-w-0 truncate">{f.name} <span className="text-dim">{f.error ?? (f.token ? "attached" : "uploading…")}</span></span>
                        <button type="button" className="link min-h-11 shrink-0" onClick={() => setFiles((a) => a.filter((x) => x.id !== f.id))}>Remove</button>
                        {f.token && <input type="hidden" name="file" value={f.token} />}
                      </li>
                    ))}
                  </ul>
                  {fileNote && <p className="mt-2">{fileNote}</p>}
                </div>

                <div className="md:col-span-6">
                  <label className="flex max-w-[65ch] gap-3">
                    <input type="checkbox" name="consent" className="mt-1 size-5 shrink-0 accent-current" aria-invalid={state.errors?.consent ? true : undefined} aria-describedby={state.errors?.consent ? "e-consent" : undefined} />
                    <span>I agree that these details are stored and used to answer my request. <Link href="/privacy" className="link" target="_blank">Privacy policy</Link></span>
                  </label>
                  {error("consent")}
                </div>
                <div aria-hidden className="absolute -left-[999rem]"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
                <input type="hidden" name="stamp" value={stamp} />
                <div className="flex flex-wrap items-center gap-6 md:col-span-6">
                  <button className="btn" disabled={busy || uploading}>{busy ? "Sending" : uploading ? "Uploading files" : "Send request"}</button>
                  <p role="alert">{state.status === "error" && state.message}</p>
                </div>
              </div>
            )}
          </form>
        )}
      </main>
      {children}
    </div>
  );
}
