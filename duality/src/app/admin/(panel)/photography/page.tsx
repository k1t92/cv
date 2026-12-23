import { createAlbum, createArtist } from "@/app/admin/actions";
import { Title } from "@/components/admin/auth-shell";
import { NewItem } from "@/components/admin/forms";
import { SortableList } from "@/components/admin/list";
import { albumItems, artistItems } from "@/lib/admin-data";
import { requireAdmin } from "@/lib/auth";

export default async function Page() {
  await requireAdmin();
  const [a, w] = await Promise.all([artistItems(), albumItems({ kind: "work" })]);
  return (
    <>
      <Title>Фотография</Title>
      <h2 className="mb-3 text-xl font-bold">Артисты</h2>
      <SortableList what="artists" items={a} empty="Пока нет артистов. Добавь первого ниже." />
      <NewItem action={createArtist} name="name" label="Добавить артиста" placeholder="Имя артиста или группы" />
      <h2 className="mt-12 mb-3 text-xl font-bold">Другие работы</h2>
      <SortableList what="albums" items={w} empty="Здесь альбомы без артиста: фестивали, личные серии." />
      <NewItem action={createAlbum} hidden={{ kind: "work" }} name="title" label="Добавить альбом" placeholder="Название альбома" />
    </>
  );
}
