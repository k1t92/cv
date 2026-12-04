import { Download, FileSpreadsheet, Share, ShieldCheck, Timer, Trash2, Upload, Users } from "lucide-react";
import { ProfileSheet, useProfiles } from "@/components/ProfileSheet";
import { currentProfile, deleteProfile, renameProfile, timerKey } from "@/lib/profiles";
import { DEFAULT_SHORTCUT, runSystemTimer } from "@/lib/timer";
import { useEffect, useRef, useState } from "react";
import { Badge, Button, Card, Field, NumInput, Page, SectionTitle, confirmAction, cx, inputCls, useToast } from "@/components/ui";
import { db, requestPersistence, saveSettings, seed } from "@/lib/db";
import { downloadBackup, restoreBackup, sessionsToCsv, validateBackup } from "@/lib/backup";
import { useExercises, useMeta, useSessions, useSettings } from "@/lib/hooks";
import { daysAgo } from "@/lib/logic";

const ALL_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25, 0.5];

export default function SettingsScreen() {
  const toast = useToast();
  const s = useSettings();
  const sessions = useSessions() ?? [];
  const exercises = useExercises();
  const lastBackup = useMeta<number>("lastBackup");
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [usage, setUsage] = useState<string>("");
  const file = useRef<HTMLInputElement>(null);
  const profile = currentProfile();
  const profiles = useProfiles();
  const [profilesOpen, setProfilesOpen] = useState(false);
  const standalone = typeof window !== "undefined" && (window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone);

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null));
    navigator.storage?.estimate?.().then((e) => setUsage(e.usage ? `${(e.usage / 1024 / 1024).toFixed(1)} МБ` : "")).catch(() => {});
  }, []);

  return (
    <Page back title="Settings">
      <SectionTitle>Профили</SectionTitle>
      <Card className="space-y-3">
        <Field label="Название текущего профиля"><input className={inputCls} defaultValue={profile.name} onBlur={(e) => renameProfile(profile.id, e.target.value)} /></Field>
        <Button className="w-full" onClick={() => setProfilesOpen(true)}><Users size={16} />Сменить или создать профиль</Button>
        {profiles.filter((p) => p.id !== profile.id).map((p) => (
          <div key={p.id} className="flex items-center gap-3 text-sm">
            <span className="min-w-0 flex-1 truncate text-muted">{p.name}</span>
            <Button size="sm" variant="danger" onClick={async () => {
              if (!confirmAction(`Удалить профиль «${p.name}» вместе со всеми его тренировками, замерами и фото? Отменить нельзя.`)) return;
              try { await deleteProfile(p.id); toast("Профиль удалён"); } catch (err) { toast((err as Error).message, "error"); }
            }}><Trash2 size={14} />Удалить</Button>
          </div>
        ))}
      </Card>
      <ProfileSheet open={profilesOpen} onClose={() => setProfilesOpen(false)} />

      <SectionTitle>Данные профиля</SectionTitle>
      <Card className="grid grid-cols-2 gap-3">
        <Field label="Имя"><input className={inputCls} defaultValue={s.name} onBlur={(e) => saveSettings({ name: e.target.value.trim() })} /></Field>
        <Field label="Рост, см"><NumInput value={s.heightCm} onChange={(v) => saveSettings({ heightCm: v ?? undefined })} /></Field>
      </Card>

      <SectionTitle>Прогрессия</SectionTitle>
      <Card className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Старт программы" hint="Пусто = дата первой тренировки"><input type="date" className={inputCls} value={s.programStart ?? ""} onChange={(e) => saveSettings({ programStart: e.target.value || undefined })} /></Field>
          <Field label="Подбор весов, недель" hint="RIR 3, без повышений"><NumInput inputMode="numeric" value={s.calibrationWeeks} onChange={(v) => v != null && saveSettings({ calibrationWeeks: Math.round(v) })} /></Field>
        </div>
        <Field label="Последняя лёгкая неделя" hint="Напоминание об оценке усталости — через 6–8 недель после неё"><input type="date" className={inputCls} value={s.lastDeload ?? ""} onChange={(e) => saveSettings({ lastDeload: e.target.value || undefined })} /></Field>
        <label className="flex items-center justify-between text-sm"><span>Программа сверена</span><input type="checkbox" checked={!!s.programConfirmed} onChange={(e) => saveSettings({ programConfirmed: e.target.checked })} className="size-5 accent-[var(--color-lime)]" /></label>
      </Card>

      <SectionTitle>Штанга и блины</SectionTitle>
      <Card className="space-y-3">
        <Field label="Вес грифа, кг"><NumInput value={s.barWeight} onChange={(v) => v != null && saveSettings({ barWeight: v })} /></Field>
        <div>
          <div className="mb-1 text-xs font-medium text-muted">Доступные блины, кг</div>
          <div className="flex flex-wrap gap-1.5">
            {ALL_PLATES.map((p) => {
              const on = s.plates.includes(p);
              return <button key={p} onClick={() => saveSettings({ plates: on ? s.plates.filter((x) => x !== p) : [...s.plates, p].sort((a, b) => b - a) })} className={cx("h-9 rounded-full px-3.5 text-sm font-semibold", on ? "bg-lime text-black" : "bg-surface-2 text-muted")}>{p}</button>;
            })}
          </div>
        </div>
      </Card>

      <SectionTitle>Таймер</SectionTitle>
      <Card className="space-y-3">
        <label className="flex items-center justify-between text-sm"><span>Звук по окончании отдыха</span><input type="checkbox" checked={s.sound} onChange={(e) => saveSettings({ sound: e.target.checked })} className="size-5 accent-[var(--color-lime)]" /></label>
        <label className="flex items-center justify-between text-sm"><span>Вибрация (Android)</span><input type="checkbox" checked={s.vibrate} onChange={(e) => saveSettings({ vibrate: e.target.checked })} className="size-5 accent-[var(--color-lime)]" /></label>
        <p className="text-xs text-dim">iOS не даёт веб-приложениям звучать при заблокированном экране: таймер продолжит отсчёт, а при возвращении в приложение покажет, сколько прошло.</p>
      </Card>

      <SectionTitle>Системный таймер (Dynamic Island)</SectionTitle>
      <Card className="space-y-3">
        <label className="flex items-center justify-between gap-3 text-sm">
          <span>Дублировать отдых в таймер iPhone<span className="block text-xs text-dim">Светится в Dynamic Island и звенит при заблокированном экране</span></span>
          <input type="checkbox" checked={!!s.systemTimer} onChange={(e) => saveSettings({ systemTimer: e.target.checked })} className="size-5 shrink-0 accent-[var(--color-lime)]" />
        </label>
        <Field label="Название команды" hint="Должно совпадать с именем команды в приложении «Команды»">
          <input className={inputCls} defaultValue={s.shortcutName ?? DEFAULT_SHORTCUT} onBlur={(e) => saveSettings({ shortcutName: e.target.value.trim() || DEFAULT_SHORTCUT })} />
        </Field>
        <Button className="w-full" onClick={() => runSystemTimer(10, s.shortcutName)}><Timer size={16} />Проверить: таймер на 10 секунд</Button>
        <details className="rounded-xl bg-surface-2 p-3 text-sm">
          <summary className="cursor-pointer font-semibold">Как создать команду (один раз, ~1 минута)</summary>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-muted">
            <li>Открой приложение <b className="text-ink">«Команды»</b> (Shortcuts) → вкладка «Команды» (Shortcuts) → <b className="text-ink">«+»</b> вверху справа.</li>
            <li>Нажми «Добавить действие» (Add Action), найди <b className="text-ink">«Запустить таймер»</b> (Start Timer) и добавь его.</li>
            <li>В действии нажми на число (30) → выбери переменную <b className="text-ink">«Входные данные команды»</b> (Shortcut Input). Единицы справа поставь <b className="text-ink">«секунды» (seconds)</b>.</li>
            <li>Если появилась строка «Получать … из …» (Receive … from …), нажми на тип и оставь включённым <b className="text-ink">«Текст» (Text)</b>. В «Если нет входных данных» (If there's no input) выбери «Продолжить» (Continue).</li>
            <li>Нажми на название вверху → «Переименовать» (Rename) → <b className="text-ink">{s.shortcutName ?? DEFAULT_SHORTCUT}</b> → «Готово».</li>
            <li>Вернись сюда, включи переключатель выше и нажми <b className="text-ink">«Проверить»</b>. На вопрос «Открыть в „Командах“?» ответь «Открыть» (Open). Через 10 секунд таймер должен зазвенеть, пока он идёт — он виден в Dynamic Island.</li>
            <li>Вернись в GymTrack свайпом по нижней полосе вправо или через «◀ GymTrack» в левом верхнем углу, если он появится.</li>
          </ol>
          <p className="mt-3 text-xs text-dim">Как работает: после DONE приложение ставит системный таймер на время отдыха из плана. Кнопки +15 с, Пауза и Skip меняют только встроенный таймер — системный изменить или остановить из веб-приложения нельзя (останови его в Dynamic Island).</p>
        </details>
      </Card>

      <SectionTitle>Данные и резервная копия</SectionTitle>
      <Card className="space-y-3">
        <div className="flex items-center gap-2 text-sm">
          <ShieldCheck size={18} className={persisted ? "text-lime" : "text-warn"} />
          <span className="flex-1">Хранилище {persisted ? "защищено от очистки" : "может быть очищено браузером"}</span>
          {usage && <Badge>{usage}</Badge>}
        </div>
        {!persisted && <Button size="sm" onClick={async () => setPersisted(await requestPersistence())}>Запросить постоянное хранилище</Button>}
        <p className="text-sm text-muted">Копия и восстановление — для текущего профиля «{profile.name}». Данные хранятся только на этом устройстве. Последняя копия: <b className="text-ink">{lastBackup ? daysAgo(lastBackup) : "не делалась"}</b>.</p>
        <Button variant="primary" className="w-full" onClick={() => downloadBackup(true).catch((e) => toast(String(e), "error"))}><Share size={16} />Резервная копия (с фото)</Button>
        <Button className="w-full" onClick={() => downloadBackup(false).catch((e) => toast(String(e), "error"))}><Download size={16} />Копия без фото (меньше)</Button>
        <Button className="w-full" onClick={() => {
          const csv = sessionsToCsv(sessions, new Map(exercises.map((e) => [e.id, e.name])));
          const a = document.createElement("a");
          a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv" }));
          a.download = `gymtrack-sets-${new Date().toISOString().slice(0, 10)}.csv`;
          a.click();
        }}><FileSpreadsheet size={16} />Экспорт подходов в CSV</Button>
        <Button className="w-full" onClick={() => file.current?.click()}><Upload size={16} />Восстановить из копии</Button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          try {
            const data = JSON.parse(await f.text());
            if (!validateBackup(data)) throw new Error("Это не файл резервной копии GymTrack");
            if (!confirmAction(`Заменить данные профиля «${profile.name}» копией${data.profileName ? ` профиля «${data.profileName}»` : ""} от ${data.exportedAt.slice(0, 10)} (${data.sessions.length} тренировок)?`)) return;
            await restoreBackup(data);
            await seed(undefined, profile.preset);
            toast("Данные восстановлены");
          } catch (err) {
            toast((err as Error).message, "error");
          }
        }} />
      </Card>

      {!standalone && (
        <>
          <SectionTitle>Установка на iPhone</SectionTitle>
          <Card>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
              <li>Открой эту страницу в <b className="text-ink">Safari</b>.</li>
              <li>Нажми «Поделиться» <Share size={13} className="inline" /> → <b className="text-ink">«На экран „Домой“»</b>.</li>
              <li>Запускай GymTrack с иконки — откроется на весь экран и будет работать без интернета.</li>
            </ol>
            <p className="mt-2 text-xs text-dim">Важно: Safari может удалить данные сайта, который не открывали 7 дней, если он не установлен на экран «Домой». Установленное приложение под это правило не попадает.</p>
          </Card>
        </>
      )}

      <SectionTitle>Опасная зона</SectionTitle>
      <Button variant="danger" className="w-full" onClick={async () => {
        if (!confirmAction(`Удалить ВСЕ тренировки, замеры и фото профиля «${profile.name}» и вернуть его программу к исходной? Другие профили не пострадают. Сначала сделай резервную копию.`)) return;
        if (!confirmAction("Точно? Отменить нельзя.")) return;
        await db.delete();
        localStorage.removeItem(timerKey(profile));
        location.reload();
      }}>Сбросить данные этого профиля</Button>
      <p className="mt-6 text-center text-xs text-dim">GymTrack · данные локально в IndexedDB</p>
    </Page>
  );
}
