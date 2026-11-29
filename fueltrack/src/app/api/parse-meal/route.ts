// Серверный разбор текста «что я съел» через Claude.
// ANTHROPIC_API_KEY читается только здесь, на сервере Vercel, и в браузер не попадает
// (у переменной нет префикса NEXT_PUBLIC_).
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";
import { OUTPUT_SCHEMA, SYSTEM_PROMPT, buildCatalog, resolveItems, type CatalogDish, type CatalogProduct } from "@/lib/parse-meal";

export const maxDuration = 60;

const MODEL = "claude-opus-5-5";
const fail = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(req: Request) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return fail(503, "Ввод текстом не настроен: в Vercel не задана переменная ANTHROPIC_API_KEY.");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const pub = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !pub) return fail(503, "Supabase не настроен на сервере.");

  // 1. Только вошедший пользователь: проверяем его токен в Supabase.
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return fail(401, "Нужно войти в аккаунт.");
  const db = createClient(url, pub, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: auth, error: authErr } = await db.auth.getUser(token);
  if (authErr || !auth.user) return fail(401, "Сессия истекла, войдите заново.");
  const allowed = (process.env.PARSE_ALLOWED_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (allowed.length && !allowed.includes((auth.user.email ?? "").toLowerCase())) return fail(403, "Этому аккаунту ввод текстом недоступен.");

  // 2. Текст.
  let text = "";
  try {
    text = String((await req.json())?.text ?? "").trim();
  } catch {
    return fail(400, "Неверный запрос.");
  }
  if (!text) return fail(400, "Напишите, что вы съели.");
  if (text.length > 2000) return fail(400, "Слишком длинный текст: до 2000 символов за раз.");

  // 3. Каталог пользователя. Запросы идут с его токеном, поэтому RLS отдаёт только его данные.
  const [pr, dr] = await Promise.all([
    db.from("products").select("id,name_pl,brand,nutrition_basis,cooked_yield").order("name_pl").limit(2000),
    db.from("dishes").select("id,name,dish_items(product_id,grams)").limit(300),
  ]);
  if (pr.error || dr.error) return fail(502, "Не удалось прочитать базу продуктов.");
  const products = (pr.data ?? []) as CatalogProduct[];
  if (!products.length) return fail(409, "База продуктов пуста. Сначала загрузите справочник в «Продуктах».");
  const catalog = buildCatalog(products, (dr.data ?? []) as CatalogDish[]);

  // 4. Claude: только сопоставление с каталогом и граммы.
  const client = new Anthropic({ apiKey });
  try {
    const msg = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: OUTPUT_SCHEMA as unknown as Record<string, unknown> } },
      // Каталог меняется редко, поэтому кэшируем его: повторные разборы дешевле.
      system: [
        { type: "text", text: SYSTEM_PROMPT },
        { type: "text", text: catalog.text, cache_control: { type: "ephemeral" } },
      ],
      messages: [{ role: "user", content: text }],
    });
    if (msg.stop_reason === "refusal") return fail(422, "Модель отказалась разбирать этот текст. Перефразируйте или добавьте вручную.");
    if (msg.stop_reason === "max_tokens") return fail(422, "Слишком много позиций за раз. Разбейте текст на части.");
    const out = msg.content.find((b) => b.type === "text");
    if (!out || out.type !== "text") return fail(502, "Модель не вернула результат.");
    const items = resolveItems(JSON.parse(out.text), catalog);
    return Response.json({ items });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return fail(502, "Ключ ANTHROPIC_API_KEY неверный или отозван. Создайте новый в Anthropic Console и замените его в Vercel.");
    if (e instanceof Anthropic.PermissionDeniedError) return fail(502, "У ключа Anthropic нет доступа к модели.");
    if (e instanceof Anthropic.RateLimitError) return fail(429, "Слишком много запросов к Claude. Попробуйте через минуту.");
    if (e instanceof Anthropic.APIError) {
      if (/credit|billing|balance/i.test(e.message)) return fail(402, "На счёте Anthropic закончились средства. Пополните баланс в Anthropic Console → Billing.");
      if (e.status === 529 || e.status === 503) return fail(503, "Claude сейчас перегружен. Попробуйте через минуту.");
      console.error("anthropic", e.status, e.message);
      return fail(502, "Ошибка сервиса Claude. Попробуйте ещё раз.");
    }
    console.error("parse-meal", e);
    return fail(500, (e as Error).message || "Не удалось разобрать текст.");
  }
}
