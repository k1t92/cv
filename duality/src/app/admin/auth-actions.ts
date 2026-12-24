"use server";
import { and, eq, gt } from "drizzle-orm";
import { redirect } from "next/navigation";
import { adminSessions, adminUsers, db, passwordResets } from "@/db";
import { createSession, destroySession, requireAdmin } from "@/lib/auth";
import { hashPassword, randomToken, sha256, verifyPassword } from "@/lib/crypto";
import { siteUrl } from "@/lib/env";
import { mailConfigured, sendMail } from "@/lib/mail";
import { allow } from "@/lib/rate-limit";
import { currentClientKey } from "@/lib/request";

export type FormState = { error?: string; ok?: string };
const text = (f: FormData, k: string) => String(f.get(k) ?? "").slice(0, 300);
// Compared against when the address is unknown, so both cases take equally long.
const DUMMY = `${"0".repeat(32)}:${"0".repeat(128)}`;

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const email = text(form, "email").trim().toLowerCase();
  if (!(await allow(`login:${await currentClientKey()}`, 10, 900)) || !(await allow(`login:${sha256(email)}`, 20, 900)))
    return { error: "Слишком много попыток. Попробуй через 15 минут." };
  const [user] = await db.select().from(adminUsers).where(eq(adminUsers.email, email));
  const ok = await verifyPassword(text(form, "password"), user?.passwordHash ?? DUMMY);
  if (!user || !ok) return { error: "Неверный email или пароль." };
  await createSession(user.id);
  redirect("/admin");
}

export async function logout() {
  await destroySession();
  redirect("/admin/login");
}

export async function requestReset(_: FormState, form: FormData): Promise<FormState> {
  if (!mailConfigured()) return { error: "Почта на сайте не настроена. Пароль можно сменить командой npm run admin:password (см. README)." };
  if (!(await allow(`reset:${await currentClientKey()}`, 5, 3600))) return { error: "Слишком много попыток. Попробуй через час." };
  const [user] = await db.select().from(adminUsers).where(eq(adminUsers.email, text(form, "email").trim().toLowerCase()));
  if (user) {
    const token = randomToken();
    await db.delete(passwordResets).where(eq(passwordResets.userId, user.id));
    await db.insert(passwordResets).values({ tokenHash: sha256(token), userId: user.id, expiresAt: new Date(Date.now() + 3600_000) });
    await sendMail({ to: user.email, subject: "Восстановление пароля", text: `Чтобы задать новый пароль, открой ссылку. Она действует один час:\n\n${siteUrl()}/admin/reset?token=${token}\n\nЕсли ты этого не запрашивал(а), просто удали письмо.` });
  }
  return { ok: "Если такой адрес есть, письмо со ссылкой уже в пути." };
}

export async function resetPassword(_: FormState, form: FormData): Promise<FormState> {
  if (!(await allow(`reset2:${await currentClientKey()}`, 10, 3600))) return { error: "Слишком много попыток. Попробуй через час." };
  const password = text(form, "password");
  if (password.length < 12) return { error: "Нужно не меньше 12 символов." };
  const [row] = await db.delete(passwordResets).where(and(eq(passwordResets.tokenHash, sha256(text(form, "token"))), gt(passwordResets.expiresAt, new Date()))).returning();
  if (!row) return { error: "Ссылка устарела. Запроси новую." };
  await db.update(adminUsers).set({ passwordHash: await hashPassword(password) }).where(eq(adminUsers.id, row.userId));
  await db.delete(adminSessions).where(eq(adminSessions.userId, row.userId));
  redirect("/admin/login?reset=1");
}

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireAdmin();
  if (!(await allow(`change:${me.id}`, 10, 900))) return { error: "Слишком много попыток. Попробуй через 15 минут." };
  const [user] = await db.select().from(adminUsers).where(eq(adminUsers.id, me.id));
  if (!(await verifyPassword(text(form, "current"), user.passwordHash))) return { error: "Текущий пароль не подошёл." };
  const password = text(form, "password");
  if (password.length < 12) return { error: "Нужно не меньше 12 символов." };
  await db.update(adminUsers).set({ passwordHash: await hashPassword(password) }).where(eq(adminUsers.id, me.id));
  await db.delete(adminSessions).where(eq(adminSessions.userId, me.id));
  await createSession(me.id);
  return { ok: "Пароль изменён. На других устройствах нужно войти заново." };
}
