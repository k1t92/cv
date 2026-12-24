import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type Db = PostgresJsDatabase<typeof schema>;
const g = globalThis as unknown as { __db?: Db };

function connect(): Db {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. See .env.example.");
  // Supabase's transaction pooler: no prepared statements, and one query at a time per connection,
  // because concurrent queries sent down the same connection were seen to hang there.
  // Idle connections are closed, so a paused serverless instance does not wake up with dead ones.
  return drizzle(postgres(url, { prepare: false, max_pipeline: 1, max: process.env.VERCEL ? 5 : 10, idle_timeout: 20, connect_timeout: 10 }), { schema });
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
