"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main data-world="hell" className="shell grid min-h-dvh content-center gap-6">
      <h1 className="display text-[clamp(3rem,11vw,10rem)]">The lights went out</h1>
      <p className="lead">Something failed on our side. Trying again usually helps.</p>
      <button type="button" onClick={reset} className="btn justify-self-start">Try again</button>
    </main>
  );
}
