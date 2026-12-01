import { ChevronLeft, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { useNavigate } from "react-router";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function Card({ children, className, onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  const C = onClick ? "button" : "div";
  return (
    <C onClick={onClick} className={cx("block w-full rounded-[var(--radius-card)] bg-surface p-4 text-left ring-1 ring-white/[0.04]", onClick && "transition active:scale-[0.985] active:bg-surface-2", className)}>
      {children}
    </C>
  );
}

type Variant = "primary" | "secondary" | "ghost" | "danger";
export function Button({ variant = "secondary", size = "md", className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg" }) {
  return (
    <button
      {...p}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-2xl font-semibold transition active:scale-[0.97] disabled:opacity-40 disabled:active:scale-100",
        size === "sm" && "h-9 px-3 text-sm",
        size === "md" && "h-12 px-4 text-[15px]",
        size === "lg" && "h-14 px-6 text-base tracking-wide",
        variant === "primary" && "bg-lime text-black",
        variant === "secondary" && "bg-surface-2 text-ink ring-1 ring-white/5",
        variant === "ghost" && "text-muted hover:text-ink",
        variant === "danger" && "bg-danger/15 text-danger",
        className,
      )}
    />
  );
}

export function IconButton({ className, ...p }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...p} className={cx("grid size-10 place-items-center rounded-full bg-surface-2 text-ink transition active:scale-90", className)} />;
}

export function Page({ title, subtitle, back, right, children, className }: { title?: ReactNode; subtitle?: ReactNode; back?: boolean | string; right?: ReactNode; children: ReactNode; className?: string }) {
  const nav = useNavigate();
  return (
    <div className={cx("mx-auto w-full max-w-xl px-4 pb-32 pt-safe", className)}>
      {(title || back || right) && (
        <header className="mb-4 flex items-center gap-3 pt-2">
          {back && (
            <IconButton aria-label="Назад" onClick={() => (typeof back === "string" ? nav(back) : nav(-1))}>
              <ChevronLeft size={20} />
            </IconButton>
          )}
          <div className="min-w-0 flex-1">
            {title && <h1 className="truncate text-[28px] font-bold leading-tight tracking-tight">{title}</h1>}
            {subtitle && <p className="truncate text-sm text-muted">{subtitle}</p>}
          </div>
          {right}
        </header>
      )}
      {children}
    </div>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2 mt-6 flex items-end justify-between px-1">
      <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">{children}</h2>
      {right}
    </div>
  );
}

export function Stat({ label, value, hint, accent }: { label: string; value: ReactNode; hint?: ReactNode; accent?: boolean }) {
  return (
    <div className="rounded-2xl bg-surface p-3.5 ring-1 ring-white/[0.04]">
      <div className="text-[11px] font-medium uppercase tracking-wider text-muted">{label}</div>
      <div className={cx("mt-1 text-2xl font-bold tabular", accent && "text-lime")}>{value}</div>
      {hint && <div className="mt-0.5 truncate text-xs text-dim">{hint}</div>}
    </div>
  );
}

export function Badge({ children, tone = "default", className }: { children: ReactNode; tone?: "default" | "lime" | "warn" | "danger" | "info"; className?: string }) {
  return (
    <span className={cx(
      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
      tone === "default" && "bg-surface-3 text-muted",
      tone === "lime" && "bg-lime/15 text-lime",
      tone === "warn" && "bg-warn/15 text-warn",
      tone === "danger" && "bg-danger/15 text-danger",
      tone === "info" && "bg-info/15 text-info",
      className,
    )}>{children}</span>
  );
}

export function Segmented<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; className?: string }) {
  return (
    <div className={cx("flex rounded-xl bg-surface-2 p-1", className)}>
      {options.map((o) => (
        <button key={o.value} onClick={() => onChange(o.value)} className={cx("flex-1 rounded-lg px-2 py-1.5 text-sm font-semibold transition", value === o.value ? "bg-surface-3 text-ink shadow" : "text-muted")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="anim-fade absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div role="dialog" aria-modal="true" className="anim-sheet relative max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-[28px] bg-surface pb-safe ring-1 ring-white/5">
        <div className="sticky top-0 z-10 flex items-center gap-3 bg-surface/95 px-5 pb-2 pt-3 backdrop-blur">
          <div className="absolute left-1/2 top-1.5 h-1 w-10 -translate-x-1/2 rounded-full bg-surface-3" />
          <h3 className="min-w-0 flex-1 truncate pt-2 text-lg font-bold">{title}</h3>
          <IconButton aria-label="Закрыть" onClick={onClose} className="mt-2 size-8"><X size={16} /></IconButton>
        </div>
        <div className="px-5 pb-6">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-dim">{hint}</span>}
    </label>
  );
}

export const inputCls = "h-11 w-full rounded-xl bg-surface-2 px-3 text-ink ring-1 ring-white/5 placeholder:text-dim focus:outline-none focus:ring-2 focus:ring-lime/60";

/** Числовое поле: хранит строку во время ввода, наружу отдаёт число или null. Запятая = точка. */
export function NumInput({ value, onChange, placeholder, className, step = "any", ...rest }: { value: number | null | undefined; onChange: (v: number | null) => void; placeholder?: string; className?: string; step?: string; "aria-label"?: string; inputMode?: "decimal" | "numeric" }) {
  const [text, setText] = useState(value == null ? "" : String(value));
  const [focused, setFocused] = useState(false);
  const shown = focused ? text : value == null ? "" : String(value);
  return (
    <input
      {...rest}
      type="text"
      inputMode={rest.inputMode ?? "decimal"}
      step={step}
      value={shown}
      placeholder={placeholder}
      onFocus={(e) => { setText(value == null ? "" : String(value)); setFocused(true); requestAnimationFrame(() => e.target.select()); }}
      onBlur={() => setFocused(false)}
      onChange={(e) => {
        const t = e.target.value.replace(",", ".").replace(/[^\d.]/g, "");
        setText(t);
        if (t === "" || t === ".") onChange(null);
        else if (!Number.isNaN(Number(t))) onChange(Number(t));
      }}
      className={cx(inputCls, "tabular", className)}
    />
  );
}

export function Empty({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-[var(--radius-card)] border border-dashed border-line px-6 py-10 text-center">
      {icon && <div className="mb-3 text-dim">{icon}</div>}
      <div className="font-semibold">{title}</div>
      {text && <div className="mt-1 text-sm text-muted">{text}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// ───────── тосты
type Toast = { id: number; text: string; tone: "ok" | "error" | "pr" };
const ToastCtx = createContext<(text: string, tone?: Toast["tone"]) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, text, tone }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), tone === "error" ? 5000 : 2600);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[70] flex flex-col items-center gap-2 px-4 pt-safe">
        {items.map((t) => (
          <div key={t.id} role="status" className={cx("anim-rise mt-2 rounded-2xl px-4 py-2.5 text-sm font-semibold shadow-xl", t.tone === "ok" && "bg-surface-3 text-ink", t.tone === "error" && "bg-danger text-white", t.tone === "pr" && "bg-lime text-black")}>
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function confirmAction(text: string): boolean {
  return window.confirm(text);
}
