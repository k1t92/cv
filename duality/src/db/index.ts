import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type Db = PostgresJsDatabase<typeof schema>;
const g = globalThis as unknown as { __db?: Db };

function connect(): Db {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. See .env.example.");
  // prepare:false keeps it compatible with Supabase's transaction pooler.
  return drizzle(postgres(url, { prepare: false, max: process.env.VERCEL ? 3 : 10 }), { schema });
}

/** Connects on first use, so `next build` does not need a database. */
export const db: Db = new Proxy({} as Db, {
  get(_, prop) {
    g.__db ??= connect();
    const value = Reflect.get(g.__db, prop);
    return typeof value === "function" ? value.bind(g.__db) : value;
  },
});
export * from "./schema";
