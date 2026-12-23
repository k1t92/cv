import { count, eq } from "drizzle-orm";
import { AdminNav } from "@/components/admin/nav";
import { bookingRequests, db } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { logout } from "../auth-actions";

export default async function Panel({ children }: { children: React.ReactNode }) {
  const me = await requireAdmin();
  const [{ n }] = await db.select({ n: count() }).from(bookingRequests).where(eq(bookingRequests.status, "new"));
  return (
    <div className="lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="border-b border-[#17181b1f] px-4 py-3 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-r lg:border-b-0 lg:py-6">
        <AdminNav fresh={n} />
        <form action={logout} className="mt-auto hidden pt-6 text-sm lg:block"><p className="truncate px-3 text-dim">{me.email}</p><button className="min-h-11 px-3 underline underline-offset-4">Выйти</button></form>
      </aside>
      <main className="min-w-0 px-4 pt-6 pb-24 md:px-8 lg:pt-8">{children}</main>
    </div>
  );
}
