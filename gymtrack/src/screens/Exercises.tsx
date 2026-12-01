import { Plus, Search, Star } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { CustomExerciseSheet } from "@/components/CustomExercise";
import { Badge, Card, IconButton, Page, cx, inputCls } from "@/components/ui";
import { EQUIPMENT_RU, MUSCLE_RU } from "@/data/exercises";
import { useExercises, useTemplates } from "@/lib/hooks";
import type { Muscle } from "@/lib/types";

const GROUPS: { key: string; label: string; muscles: Muscle[] }[] = [
  { key: "all", label: "Все", muscles: [] },
  { key: "fav", label: "★ Избранное", muscles: [] },
  { key: "chest", label: "Грудь", muscles: ["chest"] },
  { key: "back", label: "Спина", muscles: ["lats", "upperBack", "lowerBack", "traps"] },
  { key: "shoulders", label: "Плечи", muscles: ["frontDelts", "sideDelts", "rearDelts"] },
  { key: "arms", label: "Руки", muscles: ["biceps", "triceps", "forearms"] },
  { key: "legs", label: "Ноги", muscles: ["quads", "hamstrings", "glutes", "adductors", "calves"] },
];

export default function Exercises() {
  const nav = useNavigate();
  const all = useExercises();
  const templates = useTemplates();
  const [q, setQ] = useState("");
  const [g, setG] = useState("all");
  const [creating, setCreating] = useState(false);
  const inPlan = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const t of templates) for (const it of t.items) {
      m.set(it.exerciseId, [...(m.get(it.exerciseId) ?? []), t.id]);
    }
    return m;
  }, [templates]);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const grp = GROUPS.find((x) => x.key === g)!;
    return all
      .filter((e) => !s || e.name.toLowerCase().includes(s) || e.nameEn.toLowerCase().includes(s))
      .filter((e) => g === "all" || (g === "fav" ? e.favorite : e.primary.some((m) => grp.muscles.includes(m))))
      .sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || Number(inPlan.has(b.id)) - Number(inPlan.has(a.id)) || a.name.localeCompare(b.name, "ru"));
  }, [all, q, g, inPlan]);

  return (
    <Page title="Exercises" subtitle={`${all.length} упражнений · техника и мышцы`} right={<IconButton aria-label="Новое упражнение" onClick={() => setCreating(true)}><Plus size={18} /></IconButton>}>
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-dim" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск упражнения" className={cx(inputCls, "pl-9")} />
      </div>
      <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
        {GROUPS.map((x) => (
          <button key={x.key} onClick={() => setG(x.key)} className={cx("h-8 shrink-0 rounded-full px-3.5 text-sm font-semibold", g === x.key ? "bg-lime text-black" : "bg-surface-2 text-muted")}>{x.label}</button>
        ))}
      </div>
      <div className="mt-4 space-y-2">
        {list.map((e) => (
          <Card key={e.id} onClick={() => nav(`/exercises/${e.id}`)} className="flex items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 font-semibold">{e.favorite && <Star size={13} className="shrink-0 fill-lime text-lime" />}<span className="truncate">{e.name}</span></div>
              <div className="truncate text-xs text-muted">{e.nameEn ? `${e.nameEn} · ` : ""}{EQUIPMENT_RU[e.equipment]}</div>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {e.primary.map((m) => <Badge key={m} tone="lime">{MUSCLE_RU[m]}</Badge>)}
                {inPlan.get(e.id)?.map((w) => <Badge key={w}>{w}</Badge>)}
                {e.custom && <Badge tone="info">своё</Badge>}
              </div>
            </div>
          </Card>
        ))}
        {list.length === 0 && <p className="py-10 text-center text-sm text-muted">Ничего не найдено</p>}
      </div>
      <CustomExerciseSheet open={creating} onClose={() => setCreating(false)} onSaved={(e) => nav(`/exercises/${e.id}`)} />
    </Page>
  );
}
