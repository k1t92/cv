import { z } from "zod";
import { recordEvent } from "@/lib/events";
import { sameOrigin } from "@/lib/request";

const schema = z.object({
  type: z.enum(["pageview", "leave", "photo_open", "favorite"]), path: z.string().max(300).optional(), photoId: z.uuid().optional(),
  seconds: z.number().min(0).max(3600).optional(), ref: z.string().max(200).optional(),
});
export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response(null, { status: 403 });
  const e = schema.safeParse(await req.json().catch(() => null));
  if (!e.success) return new Response(null, { status: 400 });
  await recordEvent(e.data);
  return new Response(null, { status: 204 });
}
