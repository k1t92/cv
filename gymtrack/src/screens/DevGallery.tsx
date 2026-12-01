import { BodyMap } from "@/components/BodyMap";
import { MovementFrames } from "@/components/MovementDemo";
import { useExercises } from "@/lib/hooks";

/** Только для разработки: все схемы движений и карта мышц на одной странице. */
export default function DevGallery() {
  const ex = useExercises();
  return (
    <div className="p-2">
      <div className="grid grid-cols-2 gap-2">
        <BodyMap compact primary={["chest", "lats", "quads", "glutes", "sideDelts", "biceps", "calves", "abs"]} secondary={["triceps", "hamstrings", "traps", "forearms", "obliques", "lowerBack", "adductors", "frontDelts", "rearDelts", "upperBack", "abductors"]} className="col-span-2 h-[520px]" />
      </div>
      {ex.map((e) => (
        <div key={e.id} className="mt-3"><div className="text-xs">{e.id} · {e.pattern}</div><MovementFrames pattern={e.pattern} equipment={e.equipment} /></div>
      ))}
    </div>
  );
}
