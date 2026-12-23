import "server-only";
import { StorageClient } from "@supabase/storage-js";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";

export type UploadTarget = { url: string; headers: Record<string, string> };

export interface Storage {
  put(key: string, data: Buffer, type: string): Promise<void>;
  read(key: string): Promise<Buffer>;
  stream(key: string): Promise<{ body: ReadableStream; size?: number } | null>;
  remove(keys: string[]): Promise<void>;
  /** Where the browser sends the original. `token` is our own signed upload token. */
  uploadTarget(key: string, type: string, token: string): Promise<UploadTarget>;
  /** A short-lived direct link, or null when the app has to stream the file itself. */
  downloadUrl(key: string, filename: string): Promise<string | null>;
}

export const maxUploadBytes = () => Number(process.env.MAX_UPLOAD_MB || 50) * 1024 * 1024;

/* ── Local disk ─────────────────────────────────────────────── */

const root = () => path.resolve(/* turbopackIgnore: true */ process.env.STORAGE_DIR || "./storage");
function localPath(key: string) {
  const full = path.resolve(root(), key);
  if (!full.startsWith(root() + path.sep)) throw new Error("Invalid storage key");
  return full;
}

/** Streams an upload to disk and aborts as soon as it exceeds the limit. */
export async function writeLocalStream(key: string, body: ReadableStream) {
  const file = localPath(key);
  await mkdir(path.dirname(file), { recursive: true });
  let size = 0;
  const cap = new Transform({
    transform(chunk, _enc, done) {
      size += chunk.length;
      done(size > maxUploadBytes() ? new Error("too_large") : null, chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(body as never), cap, createWriteStream(file));
  } catch (e) {
    await rm(file, { force: true });
    throw e;
  }
}

const local: Storage = {
  async put(key, data) {
    const file = localPath(key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, data);
  },
  read: (key) => readFile(localPath(key)),
  async stream(key) {
    const file = localPath(key);
    const info = await stat(file).catch(() => null);
    return info && { body: Readable.toWeb(createReadStream(file)) as ReadableStream, size: info.size };
  },
  async remove(keys) {
    await Promise.all(keys.map((k) => rm(localPath(k), { force: true })));
  },
  async uploadTarget(_key, type, token) {
    return { url: `/api/admin/upload/local?token=${encodeURIComponent(token)}`, headers: { "Content-Type": type } };
  },
  downloadUrl: async () => null,
};

/* ── Supabase Storage (private bucket) ──────────────────────── */

function supabase(): Storage {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("STORAGE_DRIVER=supabase needs SUPABASE_URL and SUPABASE_SECRET_KEY.");
  const bucket = new StorageClient(`${url}/storage/v1`, { apikey: key, Authorization: `Bearer ${key}` })
    .from(process.env.SUPABASE_BUCKET || "duality");
  const must = <T>({ data, error }: { data: T | null; error: Error | null }) => {
    if (error || data == null) throw new Error(`Storage: ${error?.message ?? "empty response"}`);
    return data;
  };
  return {
    async put(k, data, type) {
      must(await bucket.upload(k, data, { contentType: type, upsert: true, cacheControl: "31536000" }));
    },
    read: async (k) => Buffer.from(await must(await bucket.download(k)).arrayBuffer()),
    async stream(k) {
      const { data } = await bucket.download(k);
      return data && { body: data.stream(), size: data.size };
    },
    async remove(keys) {
      if (keys.length) must(await bucket.remove(keys));
    },
    async uploadTarget(k, type) {
      const { signedUrl } = must(await bucket.createSignedUploadUrl(k));
      return { url: signedUrl, headers: { "Content-Type": type } };
    },
    downloadUrl: async (k, filename) => must(await bucket.createSignedUrl(k, 120, { download: filename })).signedUrl,
  };
}

let instance: Storage | undefined;
export const storage = () => (instance ??= process.env.STORAGE_DRIVER === "supabase" ? supabase() : local);
