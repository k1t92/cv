"use client";

import { Download, LogOut, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { useApp } from "@/components/app-provider";
import { LIBRARY_SIZE, useLibrary } from "@/components/library";
import { Button, Card, Field, Input, Select, cx } from "@/components/ui";
import { exportAll, importAll, listMeals, type Backup } from "@/lib/db";
import { MEAL_KINDS } from "@/lib/labels";
import { itemNutrition, mealItemPer100 } from "@/lib/nutrition";
import type { Settings } from "@/lib/types";

type NumKey = "kcal_goal" | "protein_goal" | "fat_goal" | "carbs_goal";

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const csvCell = (v: unknown) => {
  const t = v == null ? "" : String(v);
  return /[",;\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

export default function SettingsPage() {
  const { settings, updateSettings, toast, signOut, session, bumpDiary, reloadProducts } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function exportJson() {
    setBusy("json");
    try {
      const b = await exportAll();
      download(`fueltrack-backup-${b.exported_at.slice(0, 10)}.json`, JSON.stringify(b, null, 2), "application/json");
      toast("Резервная копия скачана");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(null);
    }
  }

  async function exportCsv() {
    setBusy("csv");
    try {
      const meals = await listMeals("1900-01-01", "2999-12-31");
      const rows = [["data", "posiłek", "godzina", "produkt", "gramy", "stan", "kcal", "białko_g", "tłuszcz_g", "węglowodany_g", "źródło"]];
      for (const m of meals)
        for (const it of m.meal_items) {
          const n = itemNutrition(mealItemPer100(it), it.grams_basis);
          const r1 = (x: number | null) => (x == null ? "" : (Math.round(x * 10) / 10).toString());
          rows.push([m.eaten_on, m.name || MEAL_KINDS[m.kind], m.eaten_at?.slice(0, 5) ?? "", it.name, String(it.grams_input), it.input_state === "cooked" ? "gotowany" : "", r1(n.kcal), r1(n.protein), r1(n.fat), r1(n.carbs), it.source]);
        }
      download(`fueltrack-dziennik-${new Date().toISOString().slice(0, 10)}.csv`, "﻿" + rows.map((r) => r.map(csvCell).join(";")).join("\n"), "text/csv");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(null);
    }
  }

  async function onImport(file: File) {
    setBusy("import");
    try {
      const data = JSON.parse(await file.text()) as Backup;
      if (!window.confirm(`Восстановить из файла от ${data.exported_at?.slice(0, 10) ?? "?"}? Записи с тем же id будут перезаписаны, остальные данные останутся.`)) return;
      const r = await importAll(data);
      await reloadProducts();
      bumpDiary();
      toast(`Восстановлено: продуктов ${r.products}, приёмов пищи ${r.meals}, записей ${r.items}`);
    } catch (e) {
      toast(e instanceof SyntaxError ? "Файл повреждён или это не JSON" : (e as Error).message, "error");
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <h1 className="text-xl font-semibold md:text-2xl">Настройки</h1>
      <p className="-mt-2 text-sm text-muted">Изменения сохраняются автоматически.</p>

      <Card className="flex flex-col gap-3">
        <h2 className="font-semibold">Дневные цели</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <GoalField k="kcal_goal" label="Kcal" settings={settings} onSave={updateSettings} max={10000} />
          <GoalField k="protein_goal" label="Белки, g" settings={settings} onSave={updateSettings} max={1000} />
          <GoalField k="fat_goal" label="Жиры, g" settings={settings} onSave={updateSettings} max={1000} />
          <GoalField k="carbs_goal" label="Углеводы, g" settings={settings} onSave={updateSettings} max={2000} />
        </div>
        <MacroCheck s={settings} />
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="font-semibold">Профиль и порции</h2>
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Ваше имя" value={settings.display_name} onSave={(v) => updateSettings({ display_name: v || "Erik" })} />
          <TextField label="Второй человек" value={settings.partner_name} onSave={(v) => updateSettings({ partner_name: v || "Girlfriend" })} />
        </div>
        <TextField
          label="Порция второго человека, % от вашей"
          value={String(Math.round(settings.partner_ratio * 100))}
          inputMode="numeric"
          onSave={(v) => {
            const n = Number(v);
            if (n > 0 && n <= 100) updateSettings({ partner_ratio: n / 100 });
            else toast("Укажите число от 1 до 100", "error");
          }}
          hint="Используется в рецептах и заготовках (следующие этапы)."
        />
        <TextField
          label="Магазины (через запятую)"
          value={settings.stores.join(", ")}
          onSave={(v) => updateSettings({ stores: v.split(",").map((x) => x.trim()).filter(Boolean) })}
        />
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="font-semibold">Оформление</h2>
        <ThemeSwitch />
        <p className="text-xs text-muted">Язык: интерфейс на русском, продукты — на польском. Единицы: граммы, kcal, zł.</p>
      </Card>

      <LibraryCard />

      <Card className="flex flex-col gap-3">
        <h2 className="font-semibold">Данные и резервные копии</h2>
        <p className="text-sm text-muted">
          Всё хранится в вашей базе Supabase и синхронизируется между устройствами. На бесплатном тарифе Supabase нет автоматических бэкапов, поэтому раз в неделю
          скачивайте резервную копию.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={exportJson} disabled={!!busy}><Download size={16} /> {busy === "json" ? "Готовлю…" : "Резервная копия (JSON)"}</Button>
          <Button onClick={exportCsv} disabled={!!busy}><Download size={16} /> {busy === "csv" ? "Готовлю…" : "Дневник в CSV"}</Button>
          <Button onClick={() => fileRef.current?.click()} disabled={!!busy}><Upload size={16} /> {busy === "import" ? "Восстанавливаю…" : "Восстановить из JSON"}</Button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => e.target.files?.[0] && onImport(e.target.files[0])} />
        </div>
      </Card>

      <Card className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">Аккаунт</p>
          <p className="truncate text-xs text-muted">{session.user.email}</p>
        </div>
        <Button onClick={signOut}><LogOut size={16} /> Выйти</Button>
      </Card>
    </div>
  );
}

function GoalField({ k, label, settings, onSave, max }: { k: NumKey; label: string; settings: Settings; onSave: (p: Partial<Settings>) => Promise<void>; max: number }) {
  return (
    <TextField
      label={label}
      value={String(settings[k])}
      inputMode="numeric"
      onSave={(v) => {
        const n = Math.round(Number(v));
        if (Number.isFinite(n) && n >= 0 && n <= max) onSave({ [k]: n });
      }}
    />
  );
}

/** Поле, которое сохраняется при потере фокуса или через 800 мс после окончания ввода. */
function TextField({ label, value, onSave, inputMode, hint }: { label: string; value: string; onSave: (v: string) => void; inputMode?: "numeric" | "text"; hint?: string }) {
  const [v, setV] = useState(value);
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    // значение изменилось снаружи (сохранение, другое устройство) — обновляем поле
    setPrev(value);
    setV(value);
  }
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const commit = (x: string) => {
    if (timer.current) clearTimeout(timer.current);
    if (x.trim() !== value) onSave(x.trim());
  };
  return (
    <Field label={label} hint={hint}>
      {(id) => (
        <Input
          id={id}
          inputMode={inputMode}
          value={v}
          onChange={(e) => {
            setV(e.target.value);
            if (timer.current) clearTimeout(timer.current);
            const x = e.target.value;
            timer.current = setTimeout(() => commit(x), 800);
          }}
          onBlur={() => commit(v)}
        />
      )}
    </Field>
  );
}

function MacroCheck({ s }: { s: Settings }) {
  const fromMacros = s.protein_goal * 4 + s.fat_goal * 9 + s.carbs_goal * 4;
  const diff = fromMacros - s.kcal_goal;
  return (
    <p className={cx("text-xs", Math.abs(diff) > 100 ? "text-warn" : "text-muted")}>
      По БЖУ выходит {fromMacros} kcal ({diff >= 0 ? "+" : ""}{diff} к цели по калориям).
    </p>
  );
}

function ThemeSwitch() {
  const [t, setT] = useState<"system" | "light" | "dark">(() => {
    try {
      const v = localStorage.getItem("ft-theme");
      return v === "light" || v === "dark" ? v : "system";
    } catch {
      return "system";
    }
  });
  function apply(v: "system" | "light" | "dark") {
    setT(v);
    try {
      if (v === "system") localStorage.removeItem("ft-theme");
      else localStorage.setItem("ft-theme", v);
    } catch {}
    if (v === "system") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = v;
  }
  return (
    <Field label="Тема">
      {(id) => (
        <Select id={id} value={t} onChange={(e) => apply(e.target.value as typeof t)}>
          <option value="system">Как в системе</option>
          <option value="light">Светлая</option>
          <option value="dark">Тёмная</option>
        </Select>
      )}
    </Field>
  );
}

function LibraryCard() {
  const { loaded, busy, load, remove } = useLibrary();
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-semibold">Справочник продуктов</h2>
      <p className="text-sm text-muted">
        {LIBRARY_SIZE.products} базовых продуктов из USDA National Nutrient Database (SR28) и {LIBRARY_SIZE.dishes} блюд-шаблонов. Статус Estimated:
        это средние значения, а не ваша этикетка. Углеводы приведены к европейской записи (без клетчатки). Загружено: {loaded}.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={load} disabled={busy}>{loaded ? "Догрузить недостающее" : "Загрузить справочник"}</Button>
        {loaded > 0 && <Button variant="danger" onClick={remove} disabled={busy}>Удалить справочник</Button>}
      </div>
    </Card>
  );
}
