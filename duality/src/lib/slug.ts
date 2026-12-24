const MAP: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", ґ: "g", д: "d", е: "e", ё: "e", є: "ye", ж: "zh", з: "z", и: "i", і: "i", ї: "yi", й: "y",
  к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh",
  щ: "shch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya", ł: "l", ß: "ss", ø: "o", đ: "d",
};

/** "Вышли из строя" → "vyshli-iz-stroya", "Łódź" → "lodz" */
export function slugify(input: string) {
  return (
    [...input.toLowerCase()].map((c) => MAP[c] ?? c).join("")
      .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "untitled"
  );
}

/** File name for a downloaded original: "erik-artist-01-concert-2026-placeholder-03.jpg" */
export function downloadName(parts: (string | null | undefined)[], ext: string) {
  const seen = parts.filter((p): p is string => !!p?.trim()).map(slugify);
  return `${seen.join("-").slice(0, 140)}.${ext}`;
}
