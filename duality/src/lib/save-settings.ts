import "server-only";
import { eq } from "drizzle-orm";
import { db, settings } from "@/db";
import { settingsSchema, type Settings } from "./settings-schema";

/** Merges into the single settings row; the row lock keeps two quick saves from undoing each other. */
export async function saveSettings(patch: Partial<Settings> | ((s: Settings) => Partial<Settings>)) {
  await db.transaction(async (tx) => {
    await tx.insert(settings).values({ id: 1, data: {} }).onConflictDoNothing();
    const [row] = await tx.select().from(settings).where(eq(settings.id, 1)).for("update");
    const now = settingsSchema.parse(row.data);
    const next = settingsSchema.parse({ ...now, ...(typeof patch === "function" ? patch(now) : patch) });
    await tx.update(settings).set({ data: next }).where(eq(settings.id, 1));
  });
}
