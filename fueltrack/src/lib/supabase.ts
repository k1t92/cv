"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Обе переменные публичные по замыслу Supabase: доступ к данным ограничивает RLS в базе.
// Secret / service_role ключ в приложении не используется и сюда попадать не должен.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isConfigured = Boolean(url && key);

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!isConfigured) throw new Error("Supabase не настроен: нет NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  if (key!.startsWith("sb_secret_")) {
    throw new Error("В NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY вставлен SECRET ключ. Замените его на publishable и удалите secret из Vercel.");
  }
  client ??= createClient(url!, key!, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
  return client;
}
