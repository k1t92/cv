export function formatDate(d: string | null | undefined) {
  if (!d) return "";
  return new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
export const pad = (n: number) => String(n).padStart(2, "0");
