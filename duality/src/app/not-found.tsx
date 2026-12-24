import Link from "next/link";
export default function NotFound() {
  return (
    <main data-world="hell" className="shell grid min-h-dvh content-center gap-6">
      <h1 className="display text-[clamp(3.5rem,14vw,13rem)]">No such door</h1>
      <p className="lead">This page has moved or never existed.</p>
      <Link href="/" className="btn justify-self-start">Back to the Gate</Link>
    </main>
  );
}
