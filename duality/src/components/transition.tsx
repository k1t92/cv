"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ComponentProps } from "react";

export type Theme = "hell" | "heaven" | "gate";
type Rect = { top: number; right: number; bottom: number; left: number; radius: number };
type Cover = { href: string; theme: Theme; from?: Rect; image?: string };

const Ctx = createContext<(c: Cover) => void>(() => {});
export const useCrossing = () => useContext(Ctx);

const fill: Record<Theme, string> = {
  hell: "#0a0809", heaven: "#f4f4f2", gate: "linear-gradient(90deg, #0a0809 50%, #ededeb 50%)",
};
const shut = "inset(0px 50% 0px 50% round 0px)";
const full = "inset(0px 0px 0px 0px round 0px)";

/** Crossing between worlds: a door-shaped opening grows until it is the next page. */
export function TransitionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const still = useReducedMotion();
  const [cover, setCover] = useState<Cover | null>(null);
  const pending = useRef(false);

  const go = useCallback((c: Cover) => {
    if (still) return router.push(c.href);
    if (pending.current) return;
    pending.current = true;
    router.prefetch(c.href);
    setCover(c);
  }, [router, still]);

  const release = useCallback(() => { pending.current = false; setCover(null); }, []);

  // The new page has rendered beneath the cover: lift it.
  useEffect(() => { if (pending.current) release(); }, [pathname, release]);

  return (
    <Ctx value={go}>
      {children}
      <AnimatePresence>
        {cover && (
          <motion.div
            key="cover" aria-hidden className="fixed inset-0 z-80"
            style={{ background: fill[cover.theme] }}
            initial={{ clipPath: cover.from ? `inset(${cover.from.top}px ${cover.from.right}px ${cover.from.bottom}px ${cover.from.left}px round ${cover.from.radius}px)` : shut }}
            animate={{ clipPath: full }}
            exit={{ opacity: 0 }}
            transition={{ clipPath: { duration: cover.from ? 1 : 0.75, delay: cover.from ? 0.35 : 0, ease: [0.76, 0, 0.18, 1] }, opacity: { duration: 0.7 } }}
            onAnimationComplete={() => {
              if (!pending.current) return;
              router.push(cover.href);
              setTimeout(() => pending.current && release(), 6000);
            }}
          >
            {cover.image && (
              <motion.div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${cover.image})` }}
                initial={{ scale: 1.15 }} animate={{ scale: 1 }} transition={{ duration: 1.5, ease: [0.2, 0.7, 0.2, 1] }} />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </Ctx>
  );
}

/** A normal link that plays the crossing. Modified clicks and no-JS keep working. */
export function CrossLink({ theme, href, onClick, ...rest }: ComponentProps<typeof Link> & { theme: Theme; href: string }) {
  const go = useCrossing();
  return (
    <Link href={href} {...rest} onClick={(e) => {
      onClick?.(e);
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      go({ href, theme });
    }} />
  );
}
