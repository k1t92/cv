import type { Photo } from "@/lib/types";
import { Tile, Viewer } from "./gallery";
import { Reveal } from "./reveal";

/* Two rhythms for the same job: Hell collides and bleeds off the page, Heaven hangs work on a white wall. */
const HELL = [
  "md:col-span-8 md:-ml-[3.4vw] md:[--cap:3.4vw]!", "md:col-span-4 md:mt-[22vw]", "md:col-span-5 md:col-start-2 md:-mt-[9vw]",
  "md:col-span-6 md:mt-[3vw]", "md:col-span-4 md:mt-[4vw]", "md:col-span-8 md:mt-[10vw] md:-mr-[3.4vw]",
];
const HEAVEN = [
  "md:col-span-5 md:col-start-2", "md:col-span-4 md:col-start-8 md:mt-[16vw]", "md:col-span-7 md:col-start-1 md:mt-[6vw]",
  "md:col-span-3 md:col-start-9 md:mt-[14vw]", "md:col-span-4 md:col-start-3 md:mt-[4vw]", "md:col-span-5 md:col-start-8 md:mt-[9vw]",
];

export function Selected({ photos }: { photos: Photo[] }) {
  const hell = photos[0]?.world === "photography";
  const plan = hell ? HELL : HEAVEN;
  return (
    <Viewer photos={photos}>
      <div className={`grid items-start md:grid-cols-12 ${hell ? "gap-4 md:gap-5" : "gap-12 md:gap-6"}`}>
        {photos.map((p, i) => (
          <Reveal key={p.id} className={`${plan[i % plan.length]} ${i % 3 === 1 ? (hell ? "ml-[24vw] md:ml-0" : "mr-[22vw] md:mr-0") : ""} ${hell && i % 3 === 0 ? "-mx-[1.125rem] [--cap:1.125rem] md:mr-0 md:[--cap:0px]" : ""}`}>
            <Tile photo={p} index={i} caption sizes="(min-width: 48rem) 60vw, 100vw" ratio />
          </Reveal>
        ))}
      </div>
    </Viewer>
  );
}
