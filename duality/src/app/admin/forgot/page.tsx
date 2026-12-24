import { AuthShell } from "@/components/admin/auth-shell";
import { AuthForm } from "@/components/admin/forms";
import { requestReset } from "../auth-actions";
export default function Page() {
  return <AuthShell title="Восстановление пароля"><AuthForm action={requestReset} submit="Прислать ссылку" fields={[{ name: "email", label: "Email администратора", type: "email", autoComplete: "username" }]} /></AuthShell>;
}
