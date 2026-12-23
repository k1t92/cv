"use client";
import { useActionState } from "react";

export function GalleryGate({ action }: { action: (s: string, f: FormData) => Promise<string> }) {
  const [error, submit, busy] = useActionState(action, "");
  return (
    <form action={submit} className="w-[min(26rem,86vw)]">
      <h1 className="display text-[clamp(2.75rem,8vw,5rem)]">Private gallery</h1>
      <label className="mt-8 block"><span className="meta">Password</span>
        <input name="password" type="password" required autoFocus autoComplete="off" className="field" aria-describedby="gate-error" /></label>
      <p id="gate-error" role="alert" className="mt-3 min-h-6 text-accent">{error}</p>
      <button className="btn mt-3" disabled={busy}>{busy ? "Opening" : "Open gallery"}</button>
    </form>
  );
}
