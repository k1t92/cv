import { Title } from "@/components/admin/auth-shell";
import { FeaturedEditor } from "@/components/admin/featured";
import { featuredItems } from "@/lib/admin-data";
import { requireAdmin } from "@/lib/auth";
import { FEATURED_LIMIT } from "@/lib/content";

export default async function Page() {
  await requireAdmin();
  const all = await featuredItems();
  const part = (model: boolean, featured: boolean) => all.filter((x) => x.model === model && x.featured === featured).map((x) => x.item);
  return (
    <>
      <Title>Selected Works</Title>
      <p className="mb-8 max-w-2xl text-dim">Лучшие работы на главных страницах Hell и Heaven. Тяни за точки, чтобы поменять порядок. На сайте видны первые {FEATURED_LIMIT} в каждом разделе, первая же становится главным фото, если ты не выбрал его отдельно.</p>
      {([["Hell: фотография", false], ["Heaven: моделинг", true]] as const).map(([title, model]) => (
        <section key={title} className="mb-14">
          <h2 className="mb-3 text-xl font-bold">{title}</h2>
          <FeaturedEditor chosen={part(model, true)} rest={part(model, false)} />
        </section>
      ))}
    </>
  );
}
