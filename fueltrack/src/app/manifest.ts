import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FuelTrack",
    short_name: "FuelTrack",
    description: "Личный менеджер питания: КБЖУ, продукты, дневник",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f7f9",
    theme_color: "#16a34a",
    lang: "ru",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
