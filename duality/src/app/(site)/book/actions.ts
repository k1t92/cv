"use server";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { bookingAttachments, bookingRequests, db } from "@/db";
import { after } from "next/server";
import { bookingSchema, isRole, MAX_FILES, ROLES } from "@/lib/booking";
import { unsign } from "@/lib/crypto";
import { siteUrl } from "@/lib/env";
import { bookingInbox, sendMail } from "@/lib/mail";
import { allow } from "@/lib/rate-limit";
import { currentClientKey } from "@/lib/request";

export type BookingState = { status: "idle" | "sent" | "error"; errors?: Record<string, string>; message?: string; name?: string };

export async function submitBooking(_: BookingState, form: FormData): Promise<BookingState> {
  const get = (k: string) => String(form.get(k) ?? "");
  const role = get("role");
  if (!isRole(role)) return { status: "error", message: "Choose how you would like to work together." };

  // Spam: a hidden field only bots fill in, and a signed timestamp only humans take a few seconds with.
  const stamp = unsign<string>("booking", get("stamp"));
  if (get("website")) return { status: "sent" };
  if (!stamp) return { status: "error", message: "This page was open for a long time. Please reload it and send again." };
  if (Date.now() - stamp.issuedAt < 3000) return { status: "error", message: "That was very fast. Please check the form and send it once more." };

  const parsed = bookingSchema(role).safeParse(Object.fromEntries([...ROLES[role].fields.map((f) => f.name), "message"].map((k) => [k, get(k)])));
  const errors: Record<string, string> = {};
  if (!parsed.success) for (const i of parsed.error.issues) errors[String(i.path[0])] ??= i.message;
  if (get("consent") !== "on") errors.consent = "I need your consent to store and answer this request.";
  if (Object.keys(errors).length || !parsed.success) return { status: "error", errors, message: "Some fields need another look." };
  if (!(await allow(`book:${await currentClientKey()}`, 5, 3600))) return { status: "error", message: "Several requests have come from here already. Please try again in an hour." };

  const { name, email, company = "", message, ...rest } = parsed.data;
  const details = Object.fromEntries(ROLES[role].fields.filter((f) => rest[f.name]).map((f) => [f.label, rest[f.name]]));
  const files = form.getAll("file").slice(0, MAX_FILES).flatMap((t) => unsign<string>("attachment", String(t))?.payload ?? []);

  const [booking] = await db.insert(bookingRequests).values({ role, name, email, company, details, message, consentAt: new Date() }).returning();
  const attached = files.length
    ? await db.update(bookingAttachments).set({ bookingId: booking.id }).where(and(inArray(bookingAttachments.id, files), isNull(bookingAttachments.bookingId))).returning()
    : [];

  // Saved first, mailed after the visitor has the answer: a slow or broken mail server neither loses a request nor keeps anyone waiting.
  after(async () => {
    const emailStatus = await sendMail({
      to: bookingInbox(), replyTo: email, subject: `Booking request (${ROLES[role].label}): ${name}${company ? `, ${company}` : ""}`,
      text: [
        `Book me as: ${ROLES[role].label}`, `Name: ${name}`, company && `Company: ${company}`, `Email: ${email}`,
        ...Object.entries(details).map(([k, v]) => `${k}: ${v}`), "", message, "",
        attached.length && `Attachments (${attached.length}) are in the admin panel.`, `${siteUrl()}/admin/bookings`,
      ].filter((l) => l !== "" ? !!l : true).join("\n"),
    });
    await db.update(bookingRequests).set({ emailStatus }).where(eq(bookingRequests.id, booking.id));
  });
  return { status: "sent", name: name.split(" ")[0] };
}
