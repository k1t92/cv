import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/admin/auth-shell";
import { AuthForm } from "@/components/admin/forms";
import { getAdmin } from "@/lib/auth";
import { login } from "../auth-actions";

export default async function Page({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  if (await getAdmin()) redirect("/admin");
  return (
    <AuthShell title="Вход">
      {(await searchParams).reset && <p className="mb-4">Пароль изменён. Войди с новым.</p>}
      <AuthForm action={login} submit="Войти" fields={[{ name: "email", label: "Email", type: "email", autoComplete: "username" }, { name: "password", label: "Пароль", type: "password", autoComplete: "current-password" }]} />
      <Link href="/admin/forgot" className="mt-5 underline underline-offset-4">Не помню пароль</Link>
    </AuthShell>
  );
}
