/**
 * Stellt das Paket für die Synology zusammen (Aufruf über `npm run nas`, das vorher baut):
 *
 *   nas-paket/kuechenchef/
 *     start.mjs, kuechenchef-server.mjs   der Server
 *     docker-compose.yml                  für den Container Manager
 *     app/                                die fertige App (Inhalt von dist)
 *
 * Anleitung: HOSTING.md, Abschnitt „Gemeinsame Daten auf der Synology“.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const wurzel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(wurzel, "dist");
const ziel = path.join(wurzel, "nas-paket", "kuechenchef");

if (!fs.existsSync(path.join(dist, "index.html"))) {
  console.error("Der Ordner dist fehlt. Bitte zuerst `npm run build` ausführen (oder gleich `npm run nas`).");
  process.exit(1);
}

fs.rmSync(path.join(wurzel, "nas-paket"), { recursive: true, force: true });
fs.mkdirSync(ziel, { recursive: true });

for (const datei of ["start.mjs", "kuechenchef-server.mjs", "docker-compose.yml"]) {
  fs.copyFileSync(path.join(wurzel, "server", datei), path.join(ziel, datei));
}
fs.cpSync(dist, path.join(ziel, "app"), { recursive: true });

console.log(`Fertig: ${path.relative(wurzel, ziel)}`);
console.log("");
console.log("Erstes Mal:   den ganzen Ordner „kuechenchef“ nach /docker/ auf die Synology kopieren");
console.log("              und in docker-compose.yml das Passwort eintragen.");
console.log("Neue Version: nur den Ordner „app“ auf der Synology ersetzen.");
