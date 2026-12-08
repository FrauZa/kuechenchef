/**
 * Woher bekommt die App ihre Rezepte?
 * ===================================
 *
 *   "lokal"  Tablet-Version (z. B. auf Vercel). Die Seite enthält KEINE Rezepte.
 *            Auf jedem Gerät tippst du einmal auf „Rezepte-Datei auswählen“ und wählst
 *            die rezepte.json aus (erzeugt mit `npm run export`). Das Gerät merkt sie sich.
 *
 *   "nas"    Bisheriger Weg (Synology). Die Rezepte (public/data/rezepte.json, erzeugt mit
 *            `npm run import`) werden mit der App ausgeliefert und beim Öffnen geladen.
 *            Nötig für `npm run nas` und die Wege in HOSTING.md, Abschnitt „Synology“.
 *
 * Nur diese eine Zeile ändern, danach neu bauen (`npm run build` bzw. `npm run nas`).
 */
export const DATENQUELLE: "lokal" | "nas" = "lokal";
