import { createAlbum } from "@/app/admin/actions";
import { Title } from "@/components/admin/auth-shell";
import { NewItem, SettingsForm } from "@/components/admin/forms";
import { SortableList } from "@/components/admin/list";
import { albumItems } from "@/lib/admin-data";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";

export default async function Page() {
  await requireAdmin();
  const [m, d, s] = await Promise.all([albumItems({ kind: "modeling" }), albumItems({ kind: "digitals" }), getSettings()]);
  return (
    <>
      <Title>Моделинг</Title>
      <h2 className="mb-3 text-xl font-bold">Категории портфолио</h2>
      <SortableList what="albums" items={m} empty="Добавь первую категорию, например Editorial." />
      <NewItem action={createAlbum} hidden={{ kind: "modeling" }} name="title" label="Добавить категорию" placeholder="Editorial" />
      <h2 className="mt-12 mb-3 text-xl font-bold">Digitals</h2>
      <SortableList what="albums" items={d} empty="Добавь набор digitals." />
      <NewItem action={createAlbum} hidden={{ kind: "digitals" }} name="title" label="Добавить набор" placeholder="Digitals, январь" />
      <div className="mt-12">
        <SettingsForm initial={s} groups={[
          { title: "Параметры", note: "Пустые поля на сайте не показываются.", fields: [["height", "Рост"], ["chest", "Грудь"], ["waist", "Талия"], ["hips", "Бёдра"], ["clothing", "Размер одежды"], ["shoes", "Размер обуви"], ["eyes", "Цвет глаз"], ["hair", "Цвет волос"]] },
          { title: "О модели", fields: [["agency", "Агентство"], ["agencyContact", "Контакт агентства"], ["modelIntro", "Фраза на главной Heaven", "long"], ["modelAbout", "Биография модели", "long"]] },
        ]} />
      </div>
    </>
  );
}
