import "./env";
import { StorageClient } from "@supabase/storage-js";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { adminUsers, albums } from "../src/db/schema";
import { hashPassword } from "../src/lib/crypto";
import { eq } from "drizzle-orm";

const client = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false, onnotice: () => {} });
const db = drizzle(client);
await migrate(db, { migrationsFolder: "./drizzle" });
console.log("✓ Database schema is up to date");

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;
if ((await db.select().from(adminUsers).limit(1)).length === 0) {
  if (!email || !password) console.warn("! No administrator yet. Set ADMIN_EMAIL and ADMIN_PASSWORD and run this again.");
  else if (password.length < 12) throw new Error("ADMIN_PASSWORD must be at least 12 characters long.");
  else {
    await db.insert(adminUsers).values({ email, passwordHash: await hashPassword(password) });
    console.log(`✓ Administrator created: ${email}`);
  }
}
if ((await db.select({ id: albums.id }).from(albums).where(eq(albums.kind, "digitals")).limit(1)).length === 0) {
  await db.insert(albums).values({ slug: "digitals", kind: "digitals", title: "Digitals" }).onConflictDoNothing();
}
if (process.env.STORAGE_DRIVER === "supabase") {
  const key = process.env.SUPABASE_SECRET_KEY!, name = process.env.SUPABASE_BUCKET || "duality";
  // A public key reaches Supabase but is refused by its access rules, with an error that does not say why.
  let role = key.startsWith("sb_publishable_") ? "publishable" : "";
  if (key.startsWith("eyJ")) try { role = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString()).role; } catch {}
  if (role === "publishable" || role === "anon")
    throw new Error("SUPABASE_SECRET_KEY holds the public (publishable/anon) key. Use the Secret key: Supabase → Settings → API Keys.");
  const api = new StorageClient(`${process.env.SUPABASE_URL!.replace(/\/$/, "")}/storage/v1`, { apikey: key, Authorization: `Bearer ${key}` });
  if ((await api.getBucket(name)).error) {
    const { error } = await api.createBucket(name, { public: false });
    if (error) throw error;
    console.log(`✓ Private bucket created: ${name}`);
  }
}
await client.end();
