import "server-only";
import nodemailer from "nodemailer";

export type MailResult = "sent" | "failed" | "not_configured";
type Mail = { to: string; subject: string; text: string; replyTo?: string };

/** Resend lets this sender write to the address of your own Resend account without a verified domain. */
const sender = () => process.env.MAIL_FROM || (process.env.RESEND_API_KEY ? "Erik Website <onboarding@resend.dev>" : "");
export const bookingInbox = () => process.env.BOOKING_TO || process.env.ADMIN_EMAIL || "";
export const mailConfigured = () => !!sender() && !!(process.env.RESEND_API_KEY || process.env.SMTP_HOST);

/** Plain text on purpose: nothing a visitor types can turn into markup in the inbox. */
export async function sendMail({ to, subject, text, replyTo }: Mail): Promise<MailResult> {
  const from = sender();
  const subjectLine = subject.replace(/[\r\n]+/g, " ").slice(0, 200);
  if (!mailConfigured() || !from || !to) {
    console.warn(`[mail] not configured, message not sent: ${subjectLine}`);
    if (process.env.NODE_ENV === "development") console.info(text);
    return "not_configured";
  }
  try {
    if (process.env.RESEND_API_KEY) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [to], subject: subjectLine, text, reply_to: replyTo }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
    } else {
      const port = Number(process.env.SMTP_PORT || 587);
      await nodemailer
        .createTransport({
          host: process.env.SMTP_HOST, port, secure: port === 465,
          auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
          connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000,
        })
        .sendMail({ from, to, subject: subjectLine, text, replyTo });
    }
    return "sent";
  } catch (e) {
    console.error("[mail]", e instanceof Error ? e.message : e);
    return "failed";
  }
}
