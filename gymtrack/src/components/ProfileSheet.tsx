import { Check, Plus, UserRound } from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { PRESETS, type PresetId } from "@/data/program";
import { createProfile, currentProfile, listProfiles, pdb, setCurrentProfile } from "@/lib/profiles";
import { Button, Field, Sheet, cx, inputCls } from "./ui";

export function useProfiles() {
  return useLiveQuery(() => listProfiles(), [], []) ?? [];
}

export function ProfileBadge({ onClick }: { onClick: () => void }) {
  const p = useLiveQuery(() => pdb.profiles.get(currentProfile().id), []) ?? currentProfile();
  return (
    <button onClick={onClick} className="flex h-10 max-w-56 items-center gap-2 rounded-full bg-surface-2 pl-1.5 pr-3.5 text-sm font-semibold active:scale-95" aria-label="Сменить профиль">
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-lime text-xs font-black text-black">{p.name.slice(0, 1).toUpperCase()}</span>
      <span className="truncate">{p.name}</span>
    </button>
  );
}

/** Список профилей: переключение и создание нового. */
export function ProfileSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const profiles = useProfiles();
  const cur = currentProfile().id;
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [preset, setPreset] = useState<PresetId>("fb3");
  const [busy, setBusy] = useState(false);

  return (
    <Sheet open={open} onClose={() => { setCreating(false); onClose(); }} title={creating ? "Новый профиль" : "Профили"}>
      {!creating ? (
        <div className="space-y-2">
          {profiles.map((p) => (
            <button key={p.id} disabled={busy} onClick={async () => { if (p.id === cur) return onClose(); setBusy(true); await setCurrentProfile(p.id); }}
              className={cx("flex w-full items-center gap-3 rounded-2xl p-3 text-left ring-1 transition active:scale-[0.98]", p.id === cur ? "bg-lime/10 ring-lime/50" : "bg-surface-2 ring-transparent")}>
              <span className={cx("grid size-10 place-items-center rounded-full text-base font-black", p.id === cur ? "bg-lime text-black" : "bg-surface-3")}>{p.name.slice(0, 1).toUpperCase()}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{p.name}</span>
                <span className="block truncate text-xs text-muted">{PRESETS[p.preset]?.label ?? "Свой план"}</span>
              </span>
              {p.id === cur && <Check size={18} className="text-lime" />}
            </button>
          ))}
          <Button className="mt-2 w-full" onClick={() => { setName(""); setCreating(true); }}><Plus size={16} />Новый профиль</Button>
          <p className="pt-1 text-center text-xs text-dim">У каждого профиля свой план, история, прогресс, замеры и настройки. Библиотека упражнений — у каждого своя копия.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <Field label="Название"><input autoFocus className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Например: Full Body" /></Field>
          <div>
            <div className="mb-1.5 text-xs font-medium text-muted">Программа для старта</div>
            <div className="space-y-2">
              {(Object.keys(PRESETS) as PresetId[]).map((k) => (
                <button key={k} onClick={() => setPreset(k)} className={cx("flex w-full items-center gap-3 rounded-2xl p-3 text-left ring-1", preset === k ? "bg-lime/10 ring-lime/50" : "bg-surface-2 ring-transparent")}>
                  <UserRound size={18} className={preset === k ? "text-lime" : "text-dim"} />
                  <span className="min-w-0 flex-1"><span className="block font-semibold">{PRESETS[k].label}</span><span className="block text-xs text-muted">{PRESETS[k].hint}</span></span>
                  {preset === k && <Check size={18} className="text-lime" />}
                </button>
              ))}
            </div>
          </div>
          <Button variant="primary" className="w-full" disabled={busy} onClick={async () => {
            setBusy(true);
            const p = await createProfile(name || PRESETS[preset].label, preset);
            await setCurrentProfile(p.id);
          }}>Создать и открыть</Button>
          <Button variant="ghost" className="w-full" onClick={() => setCreating(false)}>Назад</Button>
        </div>
      )}
    </Sheet>
  );
}
