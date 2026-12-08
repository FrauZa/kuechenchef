/**
 * Startet den Küchenchef-Server.
 *
 * Auf der Synology (Docker):   node start.mjs
 * Zum Ausprobieren am PC:      npm run server   (Passwort „kuechenchef“, Daten in server/daten-entwicklung)
 *
 * Einstellungen über Umgebungsvariablen:
 *   KUECHENCHEF_PASSWORT  gemeinsames Passwort (Pflicht, mindestens 8 Zeichen)
 *   PORT                  Port (Standard 8090)
 *   KUECHENCHEF_DATEN     Datendatei (Standard: daten/kuechenchef-daten.json neben dieser Datei)
 *   KUECHENCHEF_APP       Ordner mit der App (Standard: app/ neben dieser Datei)
 */

import path from "node:path";
import { fileURLToPath } from "node:url";
import { erstelleServer, MIN_PASSWORT_LAENGE } from "./kuechenchef-server.mjs";

const hier = path.dirname(fileURLToPath(import.meta.url));
const entwicklung = process.argv.includes("--entwicklung");

const passwort = process.env.KUECHENCHEF_PASSWORT || (entwicklung ? "kuechenchef" : "");
const port = Number(process.env.PORT) || 8090;
const datenDatei =
  process.env.KUECHENCHEF_DATEN || path.join(hier, entwicklung ? "daten-entwicklung" : "daten", "kuechenchef-daten.json");
const appOrdner = process.env.KUECHENCHEF_APP || path.join(hier, entwicklung ? "../dist" : "app");

// "HIER-EUER-PASSWORT" ist der Platzhalter aus der docker-compose.yml
if (passwort.length < MIN_PASSWORT_LAENGE || passwort === "HIER-EUER-PASSWORT") {
  console.error(
    `FEHLER: Kein gültiges Passwort. Trage in der docker-compose.yml bei KUECHENCHEF_PASSWORT ein Passwort ` +
      `mit mindestens ${MIN_PASSWORT_LAENGE} Zeichen ein.`,
  );
  process.exit(1);
}

let server;
try {
  server = erstelleServer({ passwort, datenDatei, appOrdner });
} catch (e) {
  console.error(`FEHLER: ${e.message}`);
  process.exit(1);
}

server.listen(port, () => {
  console.log(`Küchenchef-Server läuft auf Port ${port}`);
  console.log(`  Daten: ${datenDatei}`);
  console.log(`  App:   ${appOrdner}`);
  if (entwicklung) console.log(`  Entwicklungsmodus – Passwort: ${passwort}`);
});

function beenden() {
  server.liveSchliessen();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
}
process.on("SIGTERM", beenden);
process.on("SIGINT", beenden);
