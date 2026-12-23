import type { Metadata, Viewport } from "next";
import { siteUrl } from "@/lib/env";
import { getSettings } from "@/lib/settings";
import { fullName } from "@/lib/settings-schema";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  const title = `${fullName(s)}, photographer and model`;
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: title, template: `%s | ${fullName(s)}` },
    description: s.seoDescription,
    openGraph: { type: "website", siteName: fullName(s), title, description: s.seoDescription },
    twitter: { card: "summary_large_image" },
  };
}
export const viewport: Viewport = { themeColor: "#0a0809", viewportFit: "cover", width: "device-width", initialScale: 1 };
// Every page carries a per-request CSP nonce; the data behind it is cached.
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
