// Export für die Tablet-Version → eine einzige Datei rezepte.json
// Start: npm run export
//
// Die Datei enthält alle Rezepte mit Titel, Kategorien, Portionen (Mengen für 2/3/4 Personen
// bzw. Brot-Faktor), Zutaten, Schritten, Tipps – und, falls vorhanden, einem Foto.
// Auf dem Tablet liest du sie in der App über „Rezepte-Datei auswählen“ ein.
//
// Einstellungen in rezepte.config.json:
//   "quellordner"   Ordner mit den Word-Rezepten (Pflicht, wie bei npm run import)
//   "exportDatei"   wohin die rezepte.json geschrieben wird
//                   Standard: Ordner „Küchenchef-Tablet“ neben der Rezeptsammlung,
//                   z. B. D:\OneDrive\Desktop\Rezepte\Küchenchef-Tablet\rezepte.json
//                   Eine vorhandene fremde Datei gleichen Namens wird nie überschrieben.
//   "bilderordner"  Ordner mit Fotos der Gerichte
//                   Standard: Ordner „Bilder“ daneben, z. B. D:\OneDrive\Desktop\Rezepte\Bilder
//
// Fotos: Dateiname beginnt mit der Rezeptnummer, z. B. „Rezept_07.jpg“ oder „Rezept_07_Lasagne.webp“
// (jpg, jpeg, png, webp). Sie dürfen im Bilderordner oder direkt neben der Word-Datei liegen.
// Fehlt ein Foto dort, wird auch in den Unterordnern des Bilderordners gesucht (z. B. Bilder\Tablet).
// Die Originalfotos bleiben unverändert. In die rezepte.json kommt eine verkleinerte Kopie
// (höchstens 1000 Pixel breit, JPEG), damit die Datei auf dem Tablet schnell lädt.

import { existsSync, readdirSync, readFileSync, statSync, writeFileSync, mkdirSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";
import sharp from "sharp";
import { leseRezeptsammlung } from "./import/einlesen.mjs";
import { erstelleBericht } from "./import/bericht.mjs";

const projekt = resolve(import.meta.dirname, "..");
const BILD_TYPEN = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };
/** Fotos werden für die rezepte.json auf diese Breite verkleinert (größere Fotos), Seitenverhältnis bleibt. */
const BILD_BREITE = 1000;
const BILD_QUALITAET = 75;
/** Ab dieser Größe (nach dem Verkleinern) gibt es einen Hinweis im Bericht. */
const GROSSES_BILD = 300 * 1024;
/** Kennzeichen der Datei – App und Skript erkennen daran „ihre“ rezepte.json. */
const FORMAT = "kuechenchef-rezepte";

function beenden(meldung) {
  console.error(`\n✖ ${meldung}\n`);
  process.exit(1);
}

function leseJson(pfad, beschreibung) {
  try {
    return JSON.parse(readFileSync(pfad, "utf8"));
  } catch (e) {
    beenden(`${beschreibung} ist kein gültiges JSON: ${e.message}`);
  }
}

const kb = (bytes) => `${Math.round(bytes / 1024).toLocaleString("de-DE")} KB`;

// --- 1. Konfiguration ---
const configPfad = join(projekt, "rezepte.config.json");
if (!existsSync(configPfad)) {
  beenden("rezepte.config.json fehlt. Kopiere rezepte.config.example.json zu rezepte.config.json und trage den Pfad ein.");
}
const config = leseJson(configPfad, "rezepte.config.json");
const quelle = config.quellordner;
if (!quelle || !existsSync(quelle) || !statSync(quelle).isDirectory()) {
  beenden(`Der Ordner "${quelle}" wurde nicht gefunden. Bitte prüfe "quellordner" in rezepte.config.json.`);
}
const rezepteOrdner = dirname(resolve(quelle));
const exportDatei = resolve(config.exportDatei || join(rezepteOrdner, "Küchenchef-Tablet", "rezepte.json"));
const bilderordner = resolve(config.bilderordner || join(rezepteOrdner, "Bilder"));

const korrekturPfad = join(projekt, "config", "rezept-korrekturen.json");
const korrekturen = existsSync(korrekturPfad) ? (leseJson(korrekturPfad, "config/rezept-korrekturen.json").korrekturen ?? {}) : {};

// --- 2. Word-Rezepte einlesen (wie npm run import) ---
const { rezepte, sammlungen, warnungen, dateienAnzahl, rezeptDateien } = await leseRezeptsammlung(quelle, korrekturen);
if (!rezepte.length) beenden(`In "${quelle}" wurden keine Dateien Rezept_NN_….docx gefunden.`);

// --- 3. Fotos suchen ---
/** Bilddateien eines Ordners, deren Name mit Rezept_NN beginnt → Map Nummer → [Pfade] */
function bilderIn(ordner) {
  const gefunden = new Map();
  if (!existsSync(ordner)) return gefunden;
  for (const datei of readdirSync(ordner).sort((a, b) => a.localeCompare(b))) {
    if (!BILD_TYPEN[extname(datei).toLowerCase()]) continue;
    const treffer = /^Rezept_(\d{1,3})(?=$|[^\d])/i.exec(datei);
    if (!treffer) continue;
    const nummer = Number(treffer[1]);
    if (!gefunden.has(nummer)) gefunden.set(nummer, []);
    gefunden.get(nummer).push(join(ordner, datei));
  }
  return gefunden;
}

const ausBilderordner = bilderIn(bilderordner);
/** Unterordner des Bilderordners (z. B. „Tablet“) – nur genutzt, wenn sonst kein Foto da ist. */
const ausUnterordnern = new Map();
if (existsSync(bilderordner)) {
  for (const eintrag of readdirSync(bilderordner, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!eintrag.isDirectory()) continue;
    for (const [nummer, pfade] of bilderIn(join(bilderordner, eintrag.name))) {
      ausUnterordnern.set(nummer, [...(ausUnterordnern.get(nummer) ?? []), ...pfade]);
    }
  }
}
const nebenWord = new Map(); // Ordner → Bilder darin (nur einmal lesen)
const bildWarnungen = [];
let mitBild = 0;
let bilderGroesse = 0;
let originaleGroesse = 0;

/** Foto drehen (laut Kamera-Angabe), verkleinern und als JPEG zurückgeben. */
async function verkleinern(pfad) {
  return sharp(pfad)
    .rotate()
    .resize({ width: BILD_BREITE, withoutEnlargement: true })
    .jpeg({ quality: BILD_QUALITAET, mozjpeg: true })
    .toBuffer();
}

for (const rezept of rezepte) {
  const kandidaten = [...(ausBilderordner.get(rezept.nummer) ?? [])];
  for (const { ordner } of rezeptDateien.get(rezept.nummer) ?? []) {
    const pfad = join(quelle, ordner);
    if (!nebenWord.has(pfad)) nebenWord.set(pfad, bilderIn(pfad));
    kandidaten.push(...(nebenWord.get(pfad).get(rezept.nummer) ?? []));
  }
  if (!kandidaten.length) kandidaten.push(...(ausUnterordnern.get(rezept.nummer) ?? []));
  if (!kandidaten.length) continue;

  // Kürzester Name zuerst: „Rezept_12.jpg“ vor „Rezept_12_zweites.jpg“
  const name_ = (p) => basename(p, extname(p));
  kandidaten.sort((a, b) => name_(a).length - name_(b).length || a.localeCompare(b));
  const pfad = kandidaten[0];
  const name = `Rezept ${String(rezept.nummer).padStart(2, "0")} – ${rezept.titel}`;
  let daten;
  try {
    daten = await verkleinern(pfad);
  } catch (e) {
    bildWarnungen.push(`${name}: Foto lässt sich nicht lesen (${pfad}): ${e.message}`);
    continue;
  }
  rezept.bild = `data:image/jpeg;base64,${daten.toString("base64")}`;
  mitBild++;
  bilderGroesse += daten.length;
  originaleGroesse += statSync(pfad).size;
  if (new Set(kandidaten).size > 1) bildWarnungen.push(`${name}: mehrere Fotos gefunden, genommen: ${pfad}`);
  if (daten.length > GROSSES_BILD) bildWarnungen.push(`${name}: Foto ist auch verkleinert noch groß (${kb(daten.length)}).`);
}

// --- 4. Speichern und Bericht ---
// Eine fremde Datei gleichen Namens (z. B. aus einer anderen App) nie überschreiben
if (existsSync(exportDatei)) {
  let alt = null;
  try {
    alt = JSON.parse(readFileSync(exportDatei, "utf8"));
  } catch {
    // kein JSON → fremde Datei
  }
  if (alt?.format !== FORMAT) {
    beenden(
      `"${exportDatei}" gibt es schon, und sie stammt nicht von diesem Export. Sie wird nicht überschrieben.\n` +
        `  Trage in rezepte.config.json bei "exportDatei" einen anderen Pfad ein oder verschiebe die Datei.`,
    );
  }
}
mkdirSync(dirname(exportDatei), { recursive: true });
const inhalt = JSON.stringify({ format: FORMAT, version: 1, importiertAm: new Date().toISOString(), rezepte, sammlungen });
writeFileSync(exportDatei, inhalt, "utf8");

console.log(
  erstelleBericht({ quelle, ausgabe: exportDatei, dateienAnzahl, rezepte, sammlungen, warnungen }).replace(" Import-Bericht", " Export-Bericht (Tablet-Version)"),
);
const linie = "─".repeat(64);
console.log(linie);
console.log(` Fotos:    ${mitBild} von ${rezepte.length} Rezepten (${kb(bilderGroesse)}, verkleinert von ${kb(originaleGroesse)})`);
console.log(`           gesucht in ${bilderordner}${existsSync(bilderordner) ? " (und Unterordnern)" : " (Ordner gibt es noch nicht)"}`);
console.log(`           und neben den Word-Dateien (Name beginnt mit Rezept_NN, z. B. Rezept_07.jpg)`);
for (const w of bildWarnungen) console.log(`   ⚠ ${w}`);
console.log(linie);
console.log(`\n ✔ Gespeichert: ${exportDatei} (${kb(Buffer.byteLength(inhalt))})`);
console.log(" Auf dem Tablet: Küchenchef öffnen → „Rezepte aktualisieren“ → diese Datei wählen.\n");
