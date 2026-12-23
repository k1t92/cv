"use client";
import { useState } from "react";
import type { Point } from "@/lib/analytics";

const KEYS = [["photography", "Photography", "#d43a2a"], ["modeling", "Modeling", "#3f78b5"], ["other", "Общие страницы", "#a7aab0"]] as const;
const nice = (n: number) => { const p = 10 ** Math.floor(Math.log10(Math.max(n, 1))); return ([1, 2, 5, 10].find((k) => k * p >= n) ?? 10) * p; };

export function VisitsChart({ data, unit }: { data: Point[]; unit: "day" | "week" | "month" }) {
  const [at, setAt] = useState<number | null>(null);
  const top = Math.max(4, nice(Math.max(...data.map((d) => d.photography + d.modeling + d.other))));
  const label = (d: string) => new Date(`${d}T12:00Z`).toLocaleDateString("ru-RU", unit === "month" ? { month: "short", year: "numeric", timeZone: "UTC" } : { day: "numeric", month: "short", timeZone: "UTC" });
  const every = Math.ceil(data.length / 7);
  const now = at === null ? null : data[at];
  return (
    <figure>
      <figcaption className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">{KEYS.map(([k, n, c]) => <span key={k} className="flex items-center gap-2"><i className="size-3 rounded-sm" style={{ background: c }} />{n}</span>)}</figcaption>
      <div className="relative grid grid-cols-[2.5rem_1fr]" onPointerLeave={() => setAt(null)}>
        <div className="relative h-60 text-right text-sm text-dim">{[1, 0.5, 0].map((f) => <span key={f} className="absolute right-2 -translate-y-1/2" style={{ top: `${(1 - f) * 100}%` }}>{Math.round(top * f)}</span>)}</div>
        <div className="relative h-60">
          {[0, 50, 100].map((t) => <i key={t} className="absolute inset-x-0 h-px bg-[#17181b1a]" style={{ top: `${t}%` }} />)}
          <div className="absolute inset-0 flex">
            {data.map((d, i) => {
              const parts = KEYS.filter(([k]) => d[k] > 0);
              return (
                <button key={d.d} type="button" onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} aria-label={`${label(d.d)}: ${KEYS.map(([k, n]) => `${n} ${d[k]}`).join(", ")}`}
                  className={`flex min-w-0 flex-1 cursor-default flex-col-reverse items-center gap-0.5 ${at === i ? "bg-[#17181b0d]" : ""}`}>
                  {parts.map(([k, , c], n) => <i key={k} className={`w-[70%] max-w-6 ${n === parts.length - 1 ? "rounded-t" : ""}`} style={{ height: `${(d[k] / top) * 100}%`, background: c }} />)}
                </button>
              );
            })}
          </div>
          {now && (
            <div className="pointer-events-none absolute top-0 z-10 rounded-md bg-[#17181b] px-3 py-2 text-sm whitespace-nowrap text-white" style={at! < data.length / 2 ? { left: `calc(${((at! + 1) / data.length) * 100}% + 6px)` } : { right: `calc(${(1 - at! / data.length) * 100}% + 6px)` }}>
              <b>{label(now.d)}</b>{KEYS.map(([k, n, c]) => <span key={k} className="flex items-center gap-2"><i className="size-2 rounded-xs" style={{ background: c }} />{n}<b className="ml-auto pl-3">{now[k]}</b></span>)}
            </div>
          )}
        </div>
        <span />
        <div className="flex pt-2 text-sm text-dim" aria-hidden>{data.map((d, i) => <span key={d.d} className="min-w-0 flex-1 overflow-visible text-center whitespace-nowrap">{i % every === 0 ? label(d.d) : ""}</span>)}</div>
      </div>
      <details className="mt-3 text-sm"><summary className="py-2 underline underline-offset-4">Показать таблицей</summary>
        <div className="max-h-72 overflow-auto"><table className="w-full max-w-xl text-left tabular-nums"><thead><tr><th className="py-1">Дата</th>{KEYS.map(([k, n]) => <th key={k}>{n}</th>)}</tr></thead><tbody>{data.map((d) => <tr key={d.d} className="border-t border-[#17181b1a]"><td className="py-1">{label(d.d)}</td>{KEYS.map(([k]) => <td key={k}>{d[k]}</td>)}</tr>)}</tbody></table></div>
      </details>
    </figure>
  );
}
