import type { Metadata } from "next";
import { CollectionView } from "@/components/collection-view";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { World } from "@/components/world";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Your collection", robots: { index: false } };
export default async function Page() {
  return (
    <World world="photography">
      <Header world="photography" name={(await getSettings()).name} />
      <main id="main" className="shell">
        <h1 className="display pt-[clamp(2rem,5vw,5rem)] pb-[clamp(1.5rem,3vw,3rem)] text-[clamp(3rem,10vw,9.5rem)]">Your collection</h1>
        <CollectionView />
      </main>
      <Footer world="photography" cta={false} />
    </World>
  );
}
