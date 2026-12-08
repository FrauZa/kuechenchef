import { rmSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vitest/config";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { DATENQUELLE } from "./datenquelle.config";

const lokal = DATENQUELLE === "lokal";

/**
 * Tablet-Version (Datenquelle "lokal"): Die fertige Seite enthält keine Rezepte.
 * public/data/ wird nach dem Bauen aus dist entfernt (und vorher schon vom Offline-Speicher ausgenommen).
 */
function ohneRezeptdaten(): Plugin {
  let ausgabe = "dist";
  return {
    name: "kuechenchef-ohne-rezeptdaten",
    apply: "build",
    configResolved(config) {
      ausgabe = resolve(config.root, config.build.outDir);
      config.logger.info(
        lokal
          ? "\n  Datenquelle: lokal – Rezepte werden auf dem Gerät eingelesen, die Seite enthält keine Rezeptdaten.\n"
          : "\n  Datenquelle: nas – public/data/rezepte.json wird mit ausgeliefert.\n",
      );
    },
    closeBundle() {
      if (lokal) rmSync(resolve(ausgabe, "data"), { recursive: true, force: true });
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    ohneRezeptdaten(),
    // Offline-Fähigkeit (PWA): Ein „Service Worker“ speichert beim ersten Öffnen die ganze App
    // samt Rezeptdaten im Browser. Danach funktioniert sie auch ohne Internet.
    // Läuft nur im fertigen Build (npm run build / npm run preview) und nur über https oder localhost.
    VitePWA({
      // Neue Version nicht automatisch laden (sonst wäre z. B. der Kochmodus plötzlich weg),
      // sondern einen Hinweis zeigen – siehe src/komponenten/UpdateHinweis.tsx
      registerType: "prompt",
      injectRegister: false,
      includeManifestIcons: false, // Symbole sind schon über globPatterns dabei
      manifest: {
        name: "Küchenchef",
        short_name: "Küchenchef",
        description: "Meine Rezepte, Wochenplan und Einkaufsliste",
        lang: "de",
        theme_color: "#2E5B4E",
        background_color: "#F7F6F2",
        display: "standalone",
        start_url: "./",
        scope: "./",
        icons: [
          { src: "pwa-192.png", sizes: "192x192", type: "image/png" },
          { src: "pwa-512.png", sizes: "512x512", type: "image/png" },
          { src: "maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // App, Schrift, Symbole, Titelbild und Rezeptdaten (data/rezepte.json) vorab speichern
        globPatterns: ["**/*.{js,css,html,svg,png,webp,woff2,json}"],
        // Tablet-Version: keine Rezeptdaten mitliefern (sie kommen aus der eingelesenen Datei)
        globIgnores: lokal ? ["data/**"] : [],
        // Platz für wachsende Rezeptsammlungen
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        // Anfragen an den Küchenchef-Server nie aus dem Offline-Speicher beantworten
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  // Relative Pfade: Der Build läuft so auch in einem Unterordner
  // (z. B. http://synology/rezepte/) und bei Vercel.
  base: "./",
  server: {
    // Beim Entwickeln: /api an den lokalen Küchenchef-Server (npm run server) weiterreichen
    proxy: {
      "/api": { target: "http://127.0.0.1:8090", changeOrigin: false },
    },
    watch: {
      // Word-Dateien und Import-Skripte gehören nicht zur App. Nicht beobachten –
      // OneDrive sperrt sie beim Synchronisieren kurz, das würde den Server abstürzen lassen.
      ignored: ["**/scripts/**", "**/server/**", "**/*.docx", "**/dist/**", "**/nas-paket/**"],
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "scripts/**/*.test.mjs", "server/**/*.test.mjs"],
  },
});
