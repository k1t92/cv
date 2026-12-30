/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import { fileURLToPath } from "node:url";

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// Корень Vite — src/, сборка в app/: так папка gymtrack/ на GitHub Pages открывает
// готовое приложение по адресу …/gymtrack/app/, а не сырой исходник.
// base "./" — все пути относительные, приложение работает из любой подпапки.
export default defineConfig({
  root: r("./src"),
  base: "./",
  publicDir: r("./public"),
  resolve: { alias: { "@": r("./src") } },
  build: { outDir: r("./app"), emptyOutDir: true, chunkSizeWarningLimit: 1200 },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: "auto",
      includeAssets: ["apple-touch-icon.png", "icon-192.png", "icon-512.png"],
      manifest: {
        name: "GymTrack",
        short_name: "GymTrack",
        description: "Личный тренировочный дневник: план A/B/C/D, журнал, таймер отдыха, прогресс",
        lang: "ru",
        start_url: "./",
        scope: "./",
        display: "standalone",
        orientation: "portrait",
        background_color: "#0a0a0b",
        theme_color: "#0a0a0b",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,svg,woff2,jpg}"],
        navigateFallback: "index.html",
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
  ],
  test: { root: r("."), environment: "node", include: ["src/**/*.test.ts"] },
});
