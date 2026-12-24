import { BasketButton } from "@/components/basket-button";
import { ConsentBanner } from "@/components/consent";
import { Cursor } from "@/components/cursor";
import { Tracker } from "@/components/tracker";
import { TransitionProvider } from "@/components/transition";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <TransitionProvider>
      <noscript><style>{".reveal{opacity:1!important;transform:none!important}[data-fit]{visibility:visible!important}.gate canvas{display:none}"}</style></noscript>
      {children}
      <BasketButton />
      <ConsentBanner />
      <Tracker />
      <div><Cursor /></div>
    </TransitionProvider>
  );
}
