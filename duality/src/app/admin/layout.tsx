import type { Metadata } from "next";
import { ToastProvider } from "@/components/admin/ui";

export const metadata: Metadata = { title: { absolute: "Админка" }, robots: { index: false, follow: false } };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <div lang="ru" data-world="heaven" className="min-h-dvh bg-[#fafafa]!"><ToastProvider>{children}</ToastProvider></div>;
}
