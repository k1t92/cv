"use server";
import { and, eq, inArray, like, max, or, sql } from "drizzle-orm";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { albums, artists, bookingAttachments, bookingRequests, db, photos } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { hashPassword } from "@/lib/crypto";
import { clearDemo, deletePhotos } from "@/lib/demo";
import { saveSettings } from "@/lib/save-settings";
import { settingsSchema, type Settings } from "@/lib/settings-schema";
import { getSettings } from "@/lib/settings";
import { slugify } from "@/lib/slug";
import { storage } from "@/lib/storage";

export type Result = { ok: true } | { ok: false; error: string };
const done = (): Result => { updateTag("content"); return { ok: true }; };
const no = (error: string): Result => ({ ok: false, error });
const id = z.uuid();
const ids = z.array(z.uuid()).min(1).max(2000);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().or(z.literal("").transform(() => null));

async function freeSlug(table: typeof artists | typeof albums, name: string, own?: string) {
  const base = slugify(name);
  const rows = await db.select({ id: table.id, slug: table.slug }).from(table).where(or(eq(table.slug, base), like(table.slug, `${base}-%`)));
  const taken = new Set(rows.filter((r) => r.id !== own).map((r) => r.slug));
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

/* ── Артисты ── */
export async function createArtist(form: FormData) {
  await requireAdmin();
  const name = String(form.get("name") ?? "").trim().slice(0, 120);
  if (!name) return;
  const [{ m }] = await db.select({ m: max(artists.position) }).from(artists);
  const [a] = await db.insert(artists).values({ name, slug: await freeSlug(artists, name), position: (m ?? -1) + 1 }).returning();
  done();
  redirect(`/admin/artists/${a.id}`);
}
const artistSchema = z.object({
  name: z.string().trim().min(1).max(120), slug: z.string().max(100), category: z.string().trim().max(60), description: z.string().max(4000), published: z.boolean(),
});
export async function updateArtist(artistId: string, data: z.input<typeof artistSchema>): Promise<Result> {
  await requireAdmin();
  const p = artistSchema.safeParse(data);
  if (!p.success) return no("Проверь имя артиста");
  await db.update(artists).set({ ...p.data, slug: await freeSlug(artists, p.data.slug || p.data.name, artistId), demo: false }).where(eq(artists.id, id.parse(artistId)));
  return done();
}
export async function deleteArtist(artistId: string) {
  await requireAdmin();
  const rows = await db.select({ id: photos.id }).from(photos).innerJoin(albums, eq(albums.id, photos.albumId)).where(eq(albums.artistId, id.parse(artistId)));
  await deletePhotos(rows.map((r) => r.id));
  await db.delete(artists).where(eq(artists.id, artistId));
  done();
  redirect("/admin/photography");
}

/* ── Альбомы: события, другие работы, категории, digitals, закрытые ── */
export async function createAlbum(form: FormData) {
  await requireAdmin();
  const kind = z.enum(["event", "work", "modeling", "digitals", "private"]).parse(form.get("kind"));
  const title = String(form.get("title") ?? "").trim().slice(0, 160);
  if (!title) return;
  const artistId = kind === "event" ? id.parse(form.get("artistId")) : null;
  let base = title;
  if (artistId) base = `${(await db.select({ s: artists.slug }).from(artists).where(eq(artists.id, artistId)))[0].s} ${title}`;
  const [{ m }] = await db.select({ m: max(albums.position) }).from(albums).where(artistId ? eq(albums.artistId, artistId) : eq(albums.kind, kind));
  const [a] = await db.insert(albums).values({
    kind, artistId, title, slug: await freeSlug(albums, base), position: (m ?? -1) + 1, category: kind === "modeling" ? title.slice(0, 60) : "",
    published: kind !== "private", // a private gallery stays closed until it has a password
  }).returning();
  done();
  redirect(`/admin/albums/${a.id}`);
}
const albumSchema = z.object({
  title: z.string().trim().min(1).max(160), slug: z.string().max(100), category: z.string().trim().max(60), description: z.string().max(4000),
  date: day, place: z.string().trim().max(200), published: z.boolean(), allowDownload: z.boolean(), expiresAt: day, password: z.string().max(200),
});
export async function updateAlbum(albumId: string, data: z.input<typeof albumSchema>): Promise<Result> {
  await requireAdmin();
  const p = albumSchema.safeParse(data);
  if (!p.success) return no("Проверь название и даты");
  const [album] = await db.select().from(albums).where(eq(albums.id, id.parse(albumId)));
  if (!album) return no("Альбом уже удалён");
  const { password, ...rest } = p.data;
  const set: Partial<typeof albums.$inferInsert> = { ...rest, slug: await freeSlug(albums, rest.slug || rest.title, albumId), demo: false };
  if (album.kind === "private") {
    if (password && password.length < 8) return no("Пароль галереи: от 8 символов");
    if (password) set.passwordHash = await hashPassword(password);
    if (rest.published && !password && !album.passwordHash) return no("Сначала задай пароль, потом открывай галерею");
  }
  await db.update(albums).set(set).where(eq(albums.id, albumId));
  return done();
}
export async function deleteAlbum(albumId: string) {
  await requireAdmin();
  const [album] = await db.select().from(albums).where(eq(albums.id, id.parse(albumId)));
  if (!album) redirect("/admin");
  const rows = await db.select({ id: photos.id }).from(photos).where(eq(photos.albumId, albumId));
  await deletePhotos(rows.map((r) => r.id));
  await db.delete(albums).where(eq(albums.id, albumId));
  done();
  redirect(album.artistId ? `/admin/artists/${album.artistId}` : album.kind === "work" ? "/admin/photography" : album.kind === "private" ? "/admin/private" : "/admin/modeling");
}

/* ── Порядок ── */
export async function reorder(what: "artists" | "albums" | "photos" | "featured", order: string[]): Promise<Result> {
  await requireAdmin();
  const list = ids.parse(order);
  const kind = z.enum(["artists", "albums", "photos", "featured"]).parse(what);
  const table = { artists, albums, photos, featured: photos }[kind];
  const cases = sql.join(list.map((x, i) => sql`when ${x}::uuid then ${i}::int`), sql` `);
  const position = sql`case ${table.id} ${cases} end`;
  if (kind === "featured") await db.update(photos).set({ featuredPosition: position }).where(inArray(photos.id, list));
  else await db.update(table).set({ position }).where(inArray(table.id, list));
  return done();
}

/* ── Фотографии ── */
const photoSchema = z.object({ title: z.string().trim().max(200), description: z.string().max(4000), alt: z.string().trim().max(300), date: day, place: z.string().trim().max(200) });
export async function updatePhoto(photoId: string, data: z.input<typeof photoSchema>): Promise<Result> {
  await requireAdmin();
  const p = photoSchema.safeParse(data);
  if (!p.success) return no("Проверь дату и длину текста");
  await db.update(photos).set(p.data).where(eq(photos.id, id.parse(photoId)));
  return done();
}
const flags = z.object({ published: z.boolean(), featured: z.boolean(), allowDownload: z.boolean() }).partial();
export async function flagPhotos(list: string[], data: z.input<typeof flags>): Promise<Result> {
  await requireAdmin();
  const set = flags.parse(data), chosen = ids.parse(list);
  if (set.featured) {
    // Newly selected photos go to the end of Selected Works; the ones already there keep their place.
    const [{ m }] = await db.select({ m: max(photos.featuredPosition) }).from(photos).where(eq(photos.featured, true));
    const cases = sql.join(chosen.map((x, i) => sql`when ${x}::uuid then ${(m ?? -1) + 1 + i}::int`), sql` `);
    await db.update(photos).set({ featuredPosition: sql`case ${photos.id} ${cases} end` }).where(and(inArray(photos.id, chosen), eq(photos.featured, false)));
  }
  await db.update(photos).set(set).where(inArray(photos.id, chosen));
  return done();
}
export async function movePhotos(list: string[], albumId: string): Promise<Result> {
  await requireAdmin();
  const moved = ids.parse(list);
  const [target] = await db.select({ id: albums.id }).from(albums).where(eq(albums.id, id.parse(albumId)));
  if (!target) return no("Альбом не найден");
  const [{ m }] = await db.select({ m: max(photos.position) }).from(photos).where(eq(photos.albumId, albumId));
  const cases = sql.join(moved.map((x, i) => sql`when ${x}::uuid then ${(m ?? -1) + 1 + i}::int`), sql` `);
  await db.update(photos).set({ albumId, position: sql`case ${photos.id} ${cases} end` }).where(inArray(photos.id, moved));
  // A cover that moved away stops being the old album's cover.
  await db.update(albums).set({ coverPhotoId: null }).where(and(inArray(albums.coverPhotoId, moved), sql`${albums.id} <> ${albumId}`));
  return done();
}
export async function removePhotos(list: string[]): Promise<Result> {
  await requireAdmin();
  await deletePhotos(ids.parse(list));
  return done();
}
export async function setRole(photoId: string, role: "albumCover" | "artistCover" | "photoHero" | "modelHero" | "press"): Promise<Result> {
  await requireAdmin();
  const [p] = await db.select({ albumId: albums.id, artistId: albums.artistId, kind: albums.kind }).from(photos).innerJoin(albums, eq(albums.id, photos.albumId)).where(eq(photos.id, id.parse(photoId)));
  if (!p) return no("Фото уже удалено");
  if (role === "albumCover") await db.update(albums).set({ coverPhotoId: photoId }).where(eq(albums.id, p.albumId));
  else if (p.kind === "private") return no("Фото из закрытой галереи нельзя показать на сайте. Сначала перенеси его в открытый альбом");
  else if (role === "artistCover" && p.artistId) await db.update(artists).set({ coverPhotoId: photoId }).where(eq(artists.id, p.artistId));
  else if (role === "press") await saveSettings((s) => ({ pressPhotos: s.pressPhotos.includes(photoId) ? s.pressPhotos.filter((x) => x !== photoId) : [...s.pressPhotos, photoId].slice(-24) }));
  else if (role === "photoHero" || role === "modelHero") await saveSettings({ [role]: photoId });
  return done();
}

/* ── Настройки ── */
export async function updateSettings(data: Partial<Settings>): Promise<Result> {
  await requireAdmin();
  const socials = data.socials?.filter((s) => s.label.trim() || s.url.trim()).map((s) => ({ label: s.label.trim().slice(0, 40), url: s.url.trim() }));
  if (socials?.some((s) => !s.label || !/^https?:\/\/\S+\.\S+/i.test(s.url))) return no("У каждой соцсети должны быть название и ссылка, которая начинается с https://");
  const { mediaKit: _kit, ...rest } = data;
  const p = settingsSchema.partial().safeParse({ ...rest, ...(socials ? { socials } : {}) });
  if (!p.success) return no("Проверь поля");
  // Only touch the keys that were sent: the schema fills in defaults for the others.
  await saveSettings(Object.fromEntries(Object.entries(p.data).filter(([k]) => k in rest)) as Partial<Settings>);
  return done();
}
export async function removeMediaKit(): Promise<Result> {
  await requireAdmin();
  const { mediaKit } = await getSettings();
  await saveSettings({ mediaKit: null });
  if (mediaKit) await storage().remove([mediaKit.key]);
  return done();
}
export async function removeDemo(): Promise<Result> {
  await requireAdmin();
  await clearDemo();
  return done();
}

/* ── Заявки ── */
export async function setBookingStatus(bookingId: string, status: string): Promise<Result> {
  await requireAdmin();
  await db.update(bookingRequests).set({ status: z.enum(["new", "in_progress", "completed"]).parse(status) }).where(eq(bookingRequests.id, id.parse(bookingId)));
  return done();
}
export async function deleteBooking(bookingId: string): Promise<Result> {
  await requireAdmin();
  const files = await db.select({ key: bookingAttachments.key }).from(bookingAttachments).where(eq(bookingAttachments.bookingId, id.parse(bookingId)));
  await db.delete(bookingRequests).where(eq(bookingRequests.id, bookingId));
  await storage().remove(files.map((f) => f.key));
  return done();
}
