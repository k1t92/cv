import type { Settings } from "@/lib/settings-schema";

/** Fields left empty in the admin panel simply do not appear. */
export function Measurements({ s }: { s: Settings }) {
  const rows = [
    ["Height", s.height], ["Chest", s.chest], ["Waist", s.waist], ["Hips", s.hips], ["Clothing", s.clothing],
    ["Shoes", s.shoes], ["Eyes", s.eyes], ["Hair", s.hair],
  ].filter(([, v]) => v);
  return (
    <dl className="grid grid-cols-2 gap-x-6">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-3 border-t border-line py-2 text-[0.9375rem]"><dt className="text-dim">{k}</dt><dd className="text-right">{v}</dd></div>
      ))}
    </dl>
  );
}
