import { Title } from "@/components/admin/auth-shell";
import { AuthForm, DownloadsForm, MediaKitForm, SettingsForm, SocialsForm } from "@/components/admin/forms";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { changePassword } from "../../auth-actions";

export default async function Page() {
  await requireAdmin();
  const s = await getSettings();
  const H = ({ children }: { children: React.ReactNode }) => <h2 className="mt-12 mb-4 text-xl font-bold">{children}</h2>;
  return (
    <>
      <Title>Настройки</Title>
      <SettingsForm initial={s} groups={[
        { title: "Имя и подпись", fields: [["name", "Имя"], ["surname", "Фамилия"], ["tagline", "Подпись на The Gate"], ["basedIn", "Город"]] },
        { title: "Контакты", note: "Показываются всем посетителям. Адрес, на который приходят заявки, задаётся отдельно, в переменной BOOKING_TO.", fields: [["contactEmail", "Email"], ["contactPhone", "Телефон (необязательно)"]] },
        { title: "Тексты", fields: [["photoIntro", "Фраза на главной Hell", "long"], ["photoAbout", "О фотографе", "long"], ["pressBio", "Биография для Press Kit, от третьего лица", "long"], ["seoDescription", "Описание сайта для Google и соцсетей", "long"]] },
        { title: "Privacy Policy", note: "GDPR требует назвать, кто отвечает за данные.", fields: [["legalName", "Полное имя"], ["legalContact", "Контакт по вопросам данных"]] },
      ]} />
      <H>Соцсети</H><SocialsForm initial={s.socials} />
      <H>Скачивание оригиналов</H>
      <p className="mb-3 max-w-2xl text-dim">Это управляет кнопкой Download и доступом к оригиналам. Превью из браузера технически можно сохранить всегда.</p>
      <DownloadsForm initial={s.downloads} />
      <H>PDF Media Kit</H><MediaKitForm kit={s.mediaKit} />
      <H>Пароль</H>
      <AuthForm action={changePassword} submit="Изменить пароль" fields={[{ name: "current", label: "Текущий пароль", type: "password", autoComplete: "current-password" }, { name: "password", label: "Новый пароль, от 12 символов", type: "password", autoComplete: "new-password" }]} />
    </>
  );
}
