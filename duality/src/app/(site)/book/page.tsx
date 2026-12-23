import type { Metadata } from "next";
import { BookingPage } from "@/components/booking-form";
import { Footer } from "@/components/footer";
import { isRole } from "@/lib/booking";
import { sign } from "@/lib/crypto";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Book me", description: "Let’s create something together." };
export default async function Page({ searchParams }: { searchParams: Promise<{ as?: string }> }) {
  const as = (await searchParams).as;
  const s = await getSettings();
  return <BookingPage initial={isRole(as) ? as : null} stamp={sign("booking", "", 12 * 3600)} name={s.name}><Footer world="photography" cta={false} /></BookingPage>;
}
