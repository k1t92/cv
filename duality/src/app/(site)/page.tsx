import { Gate } from "@/components/gate";
import { mediaUrl } from "@/components/picture";
import { getHero } from "@/lib/content";
import { siteUrl } from "@/lib/env";
import { getSettings } from "@/lib/settings";
import { fullName } from "@/lib/settings-schema";
import { headers } from "next/headers";

export default async function Page() {
  const s = await getSettings();
  const [hell, heaven, h] = await Promise.all([getHero("photography", s.photoHero), getHero("modeling", s.modelHero), headers()]);
  const person = {
    "@context": "https://schema.org", "@type": "Person", name: fullName(s), url: siteUrl(),
    jobTitle: ["Concert photographer", "Model"], sameAs: s.socials.map((x) => x.url),
  };
  return (
    <>
      <script type="application/ld+json" nonce={h.get("x-nonce") ?? undefined} suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: JSON.stringify(person).replace(/</g, "\\u003c") }} />
      <Gate name={s.name} surname={s.surname} tagline={s.tagline}
        rooms={{ hell: hell && mediaUrl(hell, 1600), heaven: heaven && mediaUrl(heaven, 1600) }} />
    </>
  );
}
