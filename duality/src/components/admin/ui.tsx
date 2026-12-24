"use client";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useRef, useState, useTransition } from "react";
import type { Result } from "@/app/admin/actions";

const Toast = createContext<(text: string, bad?: boolean) => void>(() => {});
export const useToast = () => useContext(Toast);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const box = useRef<HTMLDivElement>(null);
  const show = useCallback((text: string, bad?: boolean) => {
    clearTimeout(timer.current);
    setMsg({ text, bad });
    // Re-entering the top layer puts the message above an open photo panel.
    box.current?.hidePopover(); box.current?.showPopover();
    timer.current = setTimeout(() => setMsg(null), bad ? 7000 : 2500);
  }, []);
  return (
    <Toast value={show}>
      {children}
      <div ref={box} popover="manual" role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-auto bottom-5 m-auto w-fit max-w-[92vw] bg-transparent">
        {msg && <p className={`rounded-md px-4 py-3 text-white shadow-lg ${msg.bad ? "bg-[#b3190c]" : "bg-[#17181b]"}`}>{msg.text}</p>}
      </div>
    </Toast>
  );
}

/** Runs a server action, reports the outcome, refreshes the page data. */
export function useAct() {
  const toast = useToast();
  const router = useRouter();
  const [busy, start] = useTransition();
  const act = useCallback((run: () => Promise<Result>, ok = "Сохранено", after?: () => void) =>
    start(async () => {
      try {
        const r = await run();
        if (!r.ok) return toast(r.error, true);
        toast(ok); after?.(); router.refresh();
      } catch { toast("Не получилось сохранить. Проверь интернет и попробуй ещё раз", true); }
    }), [router, toast]);
  return [act, busy] as const;
}

export { button, danger, input, quiet } from "./styles";

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return <label className="block min-w-0"><span className="mb-1.5 block font-medium">{label}</span>{children}{hint && <span className="mt-1 block text-sm text-dim">{hint}</span>}</label>;
}
export function Switch({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className={`flex items-start gap-3 py-1.5 ${disabled ? "opacity-50" : ""}`}>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)}
        className="relative mt-0.5 h-6 w-10 shrink-0 appearance-none rounded-full bg-[#17181b4d] transition-colors before:absolute before:top-0.5 before:left-0.5 before:size-5 before:rounded-full before:bg-white before:transition-transform checked:bg-[#17181b] checked:before:translate-x-4" />
      <span><span className="font-medium">{label}</span>{hint && <span className="block text-sm text-dim">{hint}</span>}</span>
    </label>
  );
}
