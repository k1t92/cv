import { useEffect, useState } from "react";
import { EQUIPMENT_RU, MUSCLE_RU } from "@/data/exercises";
import { db, uid } from "@/lib/db";
import type { Equipment, Exercise, Muscle } from "@/lib/types";
import { Button, Field, NumInput, Sheet, cx, inputCls, useToast } from "./ui";

const MUSCLES = Object.keys(MUSCLE_RU) as Muscle[];
const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

/** Создание и редактирование упражнения (своего или встроенного — например, поправить подсказки). */
export function CustomExerciseSheet({ open, onClose, onSaved, initial }: { open: boolean; onClose: () => void; onSaved?: (e: Exercise) => void; initial?: Exercise }) {
  const toast = useToast();
  const [f, setF] = useState(() => draft(initial));
  useEffect(() => { if (open) setF(draft(initial)); }, [open, initial]);
  const toggle = (k: "primary" | "secondary", m: Muscle) =>
    setF((x) => ({ ...x, [k]: x[k].includes(m) ? x[k].filter((y) => y !== m) : [...x[k], m] }));

  async function save() {
    if (!f.name.trim()) return toast("Введи название", "error");
    const e: Exercise = {
      ...(initial ?? {}),
      id: initial?.id ?? `custom-${uid()}`,
      name: f.name.trim(), nameEn: f.nameEn.trim(), equipment: f.equipment, pattern: initial?.pattern ?? "none",
      primary: f.primary, secondary: f.secondary.filter((m) => !f.primary.includes(m)), increment: f.increment ?? 2.5,
      barbell: f.equipment === "barbell",
      setup: lines(f.setup), steps: lines(f.steps), rom: f.rom.trim(), breathing: f.breathing.trim(), mistakes: lines(f.mistakes), safety: lines(f.safety),
      custom: initial ? initial.custom : true, favorite: initial?.favorite, updatedAt: Date.now(),
    };
    await db.exercises.put(e);
    toast(initial ? "Сохранено" : "Упражнение добавлено");
    onSaved?.(e);
    onClose();
  }

  const area = cx(inputCls, "h-auto min-h-20 py-2");
  return (
    <Sheet open={open} onClose={onClose} title={initial ? "Редактировать упражнение" : "Новое упражнение"}>
      <div className="space-y-3">
        <Field label="Название"><input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Например: Пуловер на блоке" /></Field>
        <Field label="Название (англ., необязательно)"><input className={inputCls} value={f.nameEn} onChange={(e) => setF({ ...f, nameEn: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Оборудование">
            <select className={inputCls} value={f.equipment} onChange={(e) => setF({ ...f, equipment: e.target.value as Equipment })}>
              {Object.entries(EQUIPMENT_RU).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="Шаг веса, кг"><NumInput value={f.increment} onChange={(v) => setF({ ...f, increment: v })} /></Field>
        </div>
        {(["primary", "secondary"] as const).map((k) => (
          <div key={k}>
            <div className="mb-1 text-xs font-medium text-muted">{k === "primary" ? "Основные мышцы" : "Второстепенные мышцы"}</div>
            <div className="flex flex-wrap gap-1.5">
              {MUSCLES.map((m) => (
                <button key={m} onClick={() => toggle(k, m)} className={cx("rounded-full px-2.5 py-1 text-xs font-semibold", f[k].includes(m) ? (k === "primary" ? "bg-lime text-black" : "bg-lime/30 text-lime") : "bg-surface-2 text-muted")}>{MUSCLE_RU[m]}</button>
              ))}
            </div>
          </div>
        ))}
        <Field label="Исходное положение (каждый пункт с новой строки)"><textarea className={area} value={f.setup} onChange={(e) => setF({ ...f, setup: e.target.value })} /></Field>
        <Field label="Выполнение (по шагам)"><textarea className={area} value={f.steps} onChange={(e) => setF({ ...f, steps: e.target.value })} /></Field>
        <Field label="Амплитуда"><input className={inputCls} value={f.rom} onChange={(e) => setF({ ...f, rom: e.target.value })} /></Field>
        <Field label="Дыхание"><input className={inputCls} value={f.breathing} onChange={(e) => setF({ ...f, breathing: e.target.value })} /></Field>
        <Field label="Частые ошибки"><textarea className={area} value={f.mistakes} onChange={(e) => setF({ ...f, mistakes: e.target.value })} /></Field>
        <Field label="Безопасность"><textarea className={area} value={f.safety} onChange={(e) => setF({ ...f, safety: e.target.value })} /></Field>
        <Button variant="primary" className="w-full" onClick={save}>Сохранить</Button>
      </div>
    </Sheet>
  );
}

function draft(e?: Exercise) {
  return {
    name: e?.name ?? "", nameEn: e?.nameEn ?? "", equipment: (e?.equipment ?? "machine") as Equipment, increment: e?.increment ?? 2.5 as number | null,
    primary: e?.primary ?? ([] as Muscle[]), secondary: e?.secondary ?? ([] as Muscle[]),
    setup: (e?.setup ?? []).join("\n"), steps: (e?.steps ?? []).join("\n"), rom: e?.rom ?? "", breathing: e?.breathing ?? "",
    mistakes: (e?.mistakes ?? []).join("\n"), safety: (e?.safety ?? []).join("\n"),
  };
}
