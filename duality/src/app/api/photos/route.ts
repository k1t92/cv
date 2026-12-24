import { z } from "zod";
import { getPhotosByIds } from "@/lib/content";
import { fail, json } from "@/lib/request";

export async function GET(req: Request) {
  const ids = z.array(z.uuid()).max(200).safeParse((new URL(req.url).searchParams.get("ids") ?? "").split(",").filter(Boolean));
  return ids.success ? json(await getPhotosByIds(ids.data)) : fail("invalid");
}
