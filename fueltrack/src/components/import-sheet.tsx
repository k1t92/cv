"use client";

import { Download, FileUp } from "lucide-react";
import { useRef, useState } from "react";
import { createProducts } from "@/lib/db";
import { TEMPLATE_CSV, prepareImport, type ImportRow } from "@/lib/import-products";
import { useApp } from "./app-provider";
import { Button, Sheet, cx, fmt } from "./ui";

export function ImportSheet({ onClose }: { onClose: () => void }) {
  const { products, reloadProducts, toast } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<string | null>(null);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [unknown, setUnknown] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const ok = rows.filter((r) => r.data && !r.duplicate);
  const dup = rows.filter((r) => r.duplicate);
  const bad = rows.filter((r) => !r.data);

  async function onFile(f: File) {
    setError(null);
    setRows([]);
    if (/\.(xlsx?|numbers)$/i.test(f.name)) {
      setError("Excel и Numbers напрямую не читаются. Сохраните таблицу как CSV: Файл → Экспорт / Сохранить как → CSV.");
      return;
    }
    try {
      const r = prepareImport(await f.text(), f.name, products);
      if (!r.rows.length) {
        setError("В файле не нашлось строк с продуктами. Первая строка должна содержать названия колонок, например: nazwa;kcal;białko;tłuszcz;węglowodany.");
        return;
      }
      if (!r.rows.some((x) => x.raw.name_pl)) {
        setError("Не нашёл колонку с названием продукта (nazwa / name / название).");
        return;
      }
      setFile(f.name);
      setRows(r.rows);
      setUnknown(r.unknownColumns);
      if (r.tooMany) toast("Взяты первые 2000 строк", "error");
    } catch (e) {
      setError(e instanceof SyntaxError ? "JSON повреждён." : (e as Error).message);
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function doImport() {
    setBusy(true);
    try {
      const n = await createProducts(ok.map((r) => ({ ...r.data!, photo_url: null })));
      await reloadProducts();
      toast(`Добавлено продуктов: ${n}`);
      onClose();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  function template() {
    const url = URL.createObjectURL(new Blob([TEMPLATE_CSV], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "fueltrack-produkty-szablon.csv" });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Импорт продуктов из файла"
      footer={
        <div className="flex items-center gap-2">
          <p className="min-w-0 flex-1 truncate text-sm text-muted">{rows.length ? `Будет добавлено: ${ok.length}` : "CSV или JSON"}</p>
          <Button variant="primary" disabled={!ok.length || busy} onClick={doImport}>{busy ? "Добавляю…" : `Добавить ${ok.length || ""}`}</Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2 text-sm text-muted">
          <p>
            Таблица из Excel, Numbers или Google Sheets, сохранённая как <b className="text-text">CSV</b>, или JSON. Первая строка — названия колонок на польском,
            русском или английском: <span className="text-text">nazwa, marka, sklep, kcal, białko, tłuszcz, węglowodany, cukry, błonnik, cena, waga opakowania, EAN</span>.
          </p>
          <p>Значения на 100 г. Пустая ячейка — «нет данных», а не ноль. Продукты получат статус Manual, если в колонке «źródło» не указано другое.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => fileRef.current?.click()}><FileUp size={16} /> Выбрать файл</Button>
          <Button onClick={template}><Download size={16} /> Шаблон CSV</Button>
          <input ref={fileRef} type="file" accept=".csv,.tsv,.txt,.json,text/csv,application/json" className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
        </div>
        {error && <p className="rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}

        {rows.length > 0 && (
          <>
            <p className="text-sm">
              <b>{file}</b>: строк {rows.length} · готово к импорту <b className="text-accent">{ok.length}</b>
              {dup.length > 0 && <> · уже есть в базе {dup.length}</>}
              {bad.length > 0 && <> · с ошибками <span className="text-danger">{bad.length}</span></>}
            </p>
            {unknown.length > 0 && <p className="text-xs text-muted">Пропущены колонки: {unknown.join(", ")}</p>}
            <ul className="flex flex-col gap-1.5">
              {rows.slice(0, 300).map((r) => (
                <li key={r.line} className={cx("rounded-xl border px-3 py-2 text-sm", r.data && !r.duplicate ? "border-border" : r.duplicate ? "border-border opacity-60" : "border-danger/40 bg-danger/5")}>
                  <div className="flex items-center gap-2">
                    <span className="tabular w-8 shrink-0 text-xs text-muted">{r.line}</span>
                    <span className="min-w-0 flex-1 truncate">{r.data?.name_pl ?? (r.raw.name_pl || "без названия")}{r.data?.brand && <span className="text-muted"> · {r.data.brand}</span>}</span>
                    {r.data && <span className="tabular shrink-0 text-xs text-muted">{fmt(r.data.kcal)} kcal · Б {fmt(r.data.protein, 1)} · Ж {fmt(r.data.fat, 1)} · У {fmt(r.data.carbs, 1)}</span>}
                  </div>
                  {r.duplicate && <p className="pl-10 text-xs text-muted">Уже есть в базе, пропускаю</p>}
                  {r.errors.length > 0 && <p className="pl-10 text-xs text-danger">{r.errors.join("; ")}</p>}
                </li>
              ))}
              {rows.length > 300 && <li className="text-xs text-muted">…и ещё {rows.length - 300}</li>}
            </ul>
          </>
        )}
      </div>
    </Sheet>
  );
}
