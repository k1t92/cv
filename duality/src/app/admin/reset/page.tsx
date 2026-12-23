import { AuthShell } from "@/components/admin/auth-shell";
import { AuthForm } from "@/components/admin/forms";
import { resetPassword } from "../auth-actions";
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  return <AuthShell title="Новый пароль"><AuthForm action={resetPassword} submit="Сохранить пароль" hidden={{ token: String((await searchParams).token ?? "") }} fields={[{ name: "password", label: "Пароль, от 12 символов", type: "password", autoComplete: "new-password" }]} /></AuthShell>;
}
