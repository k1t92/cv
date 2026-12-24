import { eq } from "drizzle-orm";
import { bookingAttachments, db } from "@/db";
import { getAdmin } from "@/lib/auth";
import { fail } from "@/lib/request";
import { storage } from "@/lib/storage";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getAdmin())) return fail("forbidden", 403);
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return fail("not_found", 404);
  const [a] = await db.select().from(bookingAttachments).where(eq(bookingAttachments.id, id));
  const file = a && (await storage().stream(a.key));
  if (!file) return fail("not_found", 404);
  return new Response(file.body, {
    headers: { "Content-Type": a.mime, "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(a.name)}`, "Cache-Control": "no-store" },
  });
}
