import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { db, settings } from "@/db";
import { settingsSchema, withoutPlaceholders } from "./settings-schema";

const load = unstable_cache(async () => (await db.select().from(settings).limit(1))[0]?.data ?? {}, ["settings"], {
  tags: ["content"], revalidate: 3600,
});
/** Parsed outside the cache so new fields get their defaults immediately after a deploy. */
export const getSettings = cache(async () => settingsSchema.parse(await load()));
/** For public pages. The admin panel uses getSettings and keeps showing what is left to fill in. */
export const getSite = cache(async () => withoutPlaceholders(await getSettings()));
