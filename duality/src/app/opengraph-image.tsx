import { ImageResponse } from "next/og";
import { getSettings } from "@/lib/settings";
import { fullName } from "@/lib/settings-schema";

export const alt = "Photographer and model";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function Image() {
  const s = await getSettings();
  const half = (bg: string, fg: string, door: string, word: string, sub: string) => (
    <div style={{ width: 600, height: 630, background: bg, color: fg, display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 50 }}>
      <div style={{ width: 270, height: 420, borderRadius: 135, background: door, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        <div style={{ fontSize: 58, letterSpacing: word === "HELL" ? -1 : 4 }}>{word}</div>
        <div style={{ fontSize: 21, marginTop: 10 }}>{sub}</div>
      </div>
    </div>
  );
  return new ImageResponse(
    <div style={{ display: "flex", width: 1200, height: 630, position: "relative" }}>
      {half("linear-gradient(160deg, #6d0d10, #0a0809 60%)", "#ece7e4", "#131011", "HELL", "Photography")}
      {half("linear-gradient(200deg, #ffffff, #dadcdf)", "#17181b", "#fbfbfa", "HEAVEN", "Modeling")}
      <div style={{ position: "absolute", bottom: 50, left: 0, width: 1200, display: "flex", justifyContent: "center" }}>
        <div style={{ background: "#0a0809", color: "#ece7e4", fontSize: 40, padding: "10px 32px", display: "flex" }}>{fullName(s)}</div>
      </div>
    </div>, size);
}
