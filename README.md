# Küchenchef – meine Rezepte-App

Private Web-App für Handy und Tablet: Rezepte, Wochenplan und Einkaufsliste. Läuft im Browser, ohne Tracking.

## Zwei Varianten: Tablet (lokal) und NAS

Welche Variante gebaut wird, steht an **einer** Stelle: in `datenquelle.config.ts`.

```ts
export const DATENQUELLE: "lokal" | "nas" = "lokal";
```

- **`"lokal"` – Tablet-Version (Standard):** Die Seite läuft auf Vercel und enthält keine Rezepte. Auf dem Tablet wählst du einmal die Datei `rezepte.json` aus (erzeugt mit `npm run export`). Das Gerät speichert sie und zeigt große Karten mit Bild.
- **`"nas"` – bisheriger Weg:** Die Rezepte (`public/data/rezepte.json` aus `npm run import`) werden mit der App ausgeliefert, z. B. von der Synology. Mit dem kleinen Küchenchef-Server dort können mehrere Geräte dieselben Pläne, Listen und Notizen nutzen.

Zum Umschalten änderst du nur das Wort in Anführungszeichen und baust neu.

**Dieses Repository enthält keine Rezepte.** `public/data/rezepte.json`, jede `rezepte.json` und die Word-Beispiele in `scripts/beispiele/` sind per `.gitignore` ausgeschlossen. Die NAS-Version mit Rezepten und bisherigem Verlauf liegt im Ordner `Küchenchef` (Zweig `nas-version`).

## Einmalig einrichten

1. [Node.js](https://nodejs.org) installieren (LTS-Version).
2. `rezepte.config.json` öffnen und den Pfad zu deinem Ordner „Rezeptsammlung“ eintragen.
3. Im Terminal von VS Code: `npm install`

## Befehle

| Befehl | Was passiert |
|---|---|
| `npm run import` | Liest deine Word-Rezepte ein und schreibt `public/data/rezepte.json` (NAS-Version) |
| `npm run export` | Liest deine Word-Rezepte (und Fotos) ein und schreibt **eine** Datei `rezepte.json` für das Tablet, standardmäßig nach `…\Rezepte\Küchenchef-Tablet\` |
| `npm run dev` | Startet die App zum Ansehen im Browser (http://localhost:5173) |
| `npm test` | Führt die automatischen Tests aus |
| `npm run build` | Erstellt die fertige App im Ordner `dist` zum Hochladen |
| `npm run preview` | Zeigt die fertige App aus `dist` an (http://localhost:4173), inkl. Offline-Modus |
| `npm run server` | Startet den Küchenchef-Server zum Ausprobieren (Port 8090, Passwort `kuechenchef`) |
| `npm run nas` | Baut die App und legt das Paket für die Synology in `nas-paket/kuechenchef` an |

## Veröffentlichen

Wie du die Tablet-Version über GitHub auf Vercel bringst und wie die NAS-Version auf deine Synology kommt, steht in [HOSTING.md](HOSTING.md).

## Persönliche Daten

Favoriten, Markierungen „Neu“ (möchte ich ausprobieren), Bewertungen, Notizen, Wochenpläne, Einkaufslisten und Einstellungen liegen im Browser des jeweiligen Geräts.
Unter *Einstellungen → Datensicherung* kannst du sie als Datei sichern, auf ein anderes Gerät übertragen oder löschen.

Unter *Einstellungen → Gemeinsam nutzen* verbindest du ein Gerät mit eurem Küchenchef-Server. Dann gleichen alle verbundenen Geräte diese Daten miteinander ab. Hell/Dunkel bleibt pro Gerät. Wie das funktioniert, steht in `src/daten/abgleich/`.

## Wichtige Dateien

- `datenquelle.config.ts` – Weiche: Tablet-Version (`lokal`) oder NAS-Version (`nas`)
- `src/daten/rezeptdaten.ts` – einziger Zugriff auf die Rezepte; ruft `src/daten/quelle/nas.ts` oder `src/daten/quelle/lokal.ts` auf
- `rezepte.config.json` – Pfad zur Rezeptsammlung; für `npm run export` auch `exportDatei` und `bilderordner` (Standard: Ordner `Bilder` neben der Rezeptsammlung)
  - Fotos: Dateiname beginnt mit `Rezept_NN` (z. B. `Rezept_07_Lasagne.jpg`). Der Export verkleinert sie automatisch auf höchstens 1000 Pixel Breite; die Originale bleiben unverändert. Liegt ein Foto nicht direkt im Bilderordner, wird auch in dessen Unterordnern gesucht (z. B. `Bilder\Tablet`).
- `vercel.json` – Einstellungen für Vercel
- `config/einkauf-gruppen.json` – welche Zutat in welche Gruppe der Einkaufsliste gehört
- `config/rezept-korrekturen.json` – Angaben einzelner Rezepte von Hand festlegen (z. B. Hauptbestandteil)
- `src/types/` – Aufbau der Daten (Rezepte und persönliche Daten)
- `src/daten/abgleich/` – Abgleich mit den anderen Geräten
- `server/` – der Küchenchef-Server für die Synology (ohne Zusatzpakete, nur Node.js)
