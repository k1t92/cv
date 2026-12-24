"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useToast } from "./ui";

type Kind = "photo" | "replace" | "kit";
type Job = { id: number; name: string; progress: number; state: "wait" | "send" | "process" | "done" | "error"; error?: string; file: File };

/** Browser → storage directly, then the server builds previews. */
export async function uploadFile(kind: Kind, target: string | undefined, file: File, onProgress: (p: number, processing: boolean) => void) {
  const post = async (url: string, body: unknown) => {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? "Сервер не ответил");
    return data;
  };
  const type = file.type || (/\.tiff?$/i.test(file.name) ? "image/tiff" : /\.avif$/i.test(file.name) ? "image/avif" : "application/octet-stream");
  const t = await post("/api/admin/upload", { kind, target, name: file.name, type, size: file.size });
  await new Promise<void>((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("PUT", t.url);
    for (const [k, v] of Object.entries(t.headers as Record<string, string>)) x.setRequestHeader(k, v);
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total, false);
    x.onload = () => (x.status < 300 ? resolve() : reject(new Error("Файл не загрузился")));
    x.onerror = () => reject(new Error("Соединение прервалось"));
    x.send(file);
  });
  onProgress(1, true);
  return post("/api/admin/upload/complete", { token: t.token }) as Promise<{ id: string; hasGps?: boolean }>;
}

export function Uploader({ albumId }: { albumId: string }) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [over, setOver] = useState(false);
  const queue = useRef<Job[]>([]);
  const active = useRef(0);
  const seq = useRef(0);
  const gps = useRef(0);
  const router = useRouter();
  const toast = useToast();
  const patch = (id: number, p: Partial<Job>) => setJobs((all) => all.map((j) => (j.id === id ? { ...j, ...p } : j)));

  // One at a time, so photos keep the order in which they were chosen.
  async function pump() {
    if (active.current) return;
    active.current = 1;
    for (let job = queue.current.shift(); job; job = queue.current.shift()) {
      const { id, file } = job;
      try {
        patch(id, { state: "send" });
        const r = await uploadFile("photo", albumId, file, (progress, processing) => patch(id, { progress, state: processing ? "process" : "send" }));
        if (r.hasGps) gps.current++;
        patch(id, { state: "done" });
        router.refresh();
      } catch (e) { patch(id, { state: "error", error: (e as Error).message }); }
    }
    active.current = 0;
    setJobs((all) => all.filter((j) => j.state !== "done"));
    if (gps.current) toast(`В оригиналах (${gps.current}) есть GPS-координаты. Их увидит каждый, кто скачает файл`, true);
    gps.current = 0;
  }
  function add(files: FileList | null) {
    const next = [...(files ?? [])].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })).map((file): Job => ({ id: seq.current++, name: file.name, progress: 0, state: "wait", file }));
    queue.current.push(...next);
    setJobs((all) => [...all.filter((j) => j.state !== "error"), ...next]);
    pump();
  }
  const left = jobs.filter((j) => j.state !== "done" && j.state !== "error").length;
  return (
    <div>
      <label onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
        className={`flex min-h-32 flex-col items-center justify-center rounded-lg border-2 border-dashed p-6 text-center transition-colors has-focus-visible:outline-2 ${over ? "border-[#17181b] bg-[#17181b0f]" : "border-[#17181b40] bg-white"}`}>
        <input type="file" multiple accept="image/jpeg,image/png,image/webp,image/tiff,image/avif,.nef,.arw,.cr2,.dng" className="sr-only" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
        <span className="text-lg font-semibold">Перетащи фотографии сюда или нажми, чтобы выбрать</span>
        <span className="mt-1 text-dim">Можно сразу много. JPG, PNG, WebP, TIFF, AVIF или RAW (NEF, ARW, CR2, DNG) в полном размере.</span>
      </label>
      {jobs.length > 0 && (
        <div className="mt-3" aria-live="polite">
          {left > 0 && <p className="mb-2 font-medium">Осталось загрузить: {left}. Не закрывай страницу.</p>}
          <ul className="max-h-60 overflow-y-auto">
            {jobs.filter((j) => j.state !== "wait").slice(-12).map((j) => (
              <li key={j.id} className="grid grid-cols-[1fr_auto] gap-3 py-1 text-sm">
                <span className="truncate">{j.name}</span>
                <span className={j.state === "error" ? "text-[#b3190c]" : "text-dim"}>{j.state === "error" ? j.error : j.state === "process" ? "Готовлю превью" : j.state === "done" ? "Готово" : `${Math.round(j.progress * 100)}%`}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
