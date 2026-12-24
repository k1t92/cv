export const AuthShell = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <main className="mx-auto grid min-h-dvh w-[min(26rem,90vw)] content-center"><h1 className="mb-6 text-3xl font-bold">{title}</h1>{children}</main>
);
export const Title = ({ children, side }: { children: React.ReactNode; side?: React.ReactNode }) => (
  <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl font-bold">{children}</h1>{side}</div>
);
