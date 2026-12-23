import { cookies } from "next/headers";
import { isHttps } from "@/lib/auth";
import { fail, json, sameOrigin } from "@/lib/request";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("forbidden", 403);
  const value = (await req.json().catch(() => null))?.value;
  if (!["all", "anon", "off"].includes(value)) return fail("invalid");
  const jar = await cookies();
  jar.set("erik_consent", value, { path: "/", sameSite: "lax", secure: isHttps(), maxAge: 180 * 86400 });
  if (value !== "all") { jar.delete("erik_vid"); jar.delete("erik_sid"); }
  return json({ ok: true });
}
