import type { Metadata } from "next";
import { ConsentSettings } from "@/components/consent";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { World } from "@/components/world";
import { getSite } from "@/lib/settings";
import { fullName } from "@/lib/settings-schema";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy policy" };
const H = ({ children }: { children: React.ReactNode }) => <h2 className="fine-sm mt-12 mb-3 text-[1.75rem]">{children}</h2>;

export default async function Page() {
  const s = await getSite();
  // Named from what is really connected, so the text cannot drift from the setup.
  const providers = [
    process.env.VERCEL && "Vercel hosts this website", process.env.STORAGE_DRIVER === "supabase" && "Supabase stores the database and files", process.env.RESEND_API_KEY && "Resend delivers email",
  ].filter(Boolean).join(", ") || "The hosting and email providers process data";
  return (
    <World world="modeling">
      <Header world="modeling" name={s.name} />
      <main id="main" className="shell">
        <h1 className="display pt-[clamp(2rem,5vw,5rem)] text-[clamp(3rem,9vw,8rem)]">Privacy policy</h1>
        <div className="mt-10 max-w-[68ch] [&_li]:mt-2 [&_p]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
          <p>The controller of your personal data is {s.legalName || `${fullName(s)}, the owner of this website`}. For privacy requests, {s.legalContact ? `contact ${s.legalContact}` : <>use the <Link href="/book" className="link">contact form</Link></>}.</p>
          <H>Statistics</H>
          <p>Statistics run on this site itself. No advertising networks or analytics companies are involved, and IP addresses are not stored. Choose what you are comfortable with:</p>
          <ConsentSettings />
          <p>With full statistics, a random identifier is kept in your browser for 180 days and a visit identifier for 30 minutes (legal basis: your consent, which you can withdraw here at any time). Each record holds the page or photo, the time spent, the site you came from, device type, browser and country. Records are deleted after 13 months. If your browser sends Do Not Track or Global Privacy Control, nothing is counted.</p>
          <H>Booking requests</H>
          <p>The form stores what you write, the files you attach and the time you agreed. It is used to answer you and prepare a possible collaboration, and is deleted when it is no longer needed for that. You can ask for deletion earlier.</p>
          <H>What stays in your browser</H>
          <ul>
            <li>Your photo collection and your likes: a list of photo numbers in local storage. Clear it on the collection page or in your browser.</li>
            <li>A random number in a cookie, set only when you like a photo, so that one person counts once (one year).</li>
            <li>Your statistics choice (180 days), and access to a private gallery after you enter its password (7 days).</li>
          </ul>
          <p>To stop abuse, the server briefly keeps a scrambled form of your IP address that changes every day and cannot be read back in normal operation.</p>
          <p>When you share a collection, the list of photos is stored under a random address. It contains nothing about you.</p>
          <H>Who else handles the data</H>
          <p>{providers}, on behalf of the controller. These companies may process data outside the EEA. {s.legalContact ? "" : "Ask through the contact form for details."}</p>
          <H>Your rights</H>
          <p>You may ask for access, correction, deletion, restriction or a copy of your data, object to its use, and complain to your data protection authority. In Poland that is the President of the Personal Data Protection Office (UODO).</p>
        </div>
      </main>
      <Footer world="modeling" cta={false} />
    </World>
  );
}
