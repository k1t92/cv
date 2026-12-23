import { createAlbum } from "@/app/admin/actions";
import { Title } from "@/components/admin/auth-shell";
import { NewItem } from "@/components/admin/forms";
import { SortableList } from "@/components/admin/list";
import { albumItems } from "@/lib/admin-data";
import { requireAdmin } from "@/lib/auth";

export default async function Page() {
  await requireAdmin();
  return (
    <>
      <Title>Закрытые галереи</Title>
      <p className="mb-5 max-w-2xl text-dim">Для клиентов и организаторов. Фото открываются только по ссылке и паролю, их нет в поиске и на публичных страницах.</p>
      <SortableList what="albums" items={await albumItems({ kind: "private" })} empty="Закрытых галерей пока нет." />
      <NewItem action={createAlbum} hidden={{ kind: "private" }} name="title" label="Создать галерею" placeholder="Название для клиента" />
    </>
  );
}
