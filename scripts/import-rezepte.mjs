// Import der Word-Rezepte → public/data/rezepte.json
// Start: npm run import
//
// Ablauf:
// 1. Pfad zur Rezeptsammlung aus rezepte.config.json lesen
// 2. Alle Rezept_NN_*.docx in den Unterordnern finden (Kopien = gleiche Nummer)
// 3. Jede Datei einlesen, Kopien zusammenführen (die zuletzt geänderte gewinnt)
// 4. Sammlungen (Ordner "Sammlungen") einlesen und mit den Rezepten verknüpfen
// 5. JSON schreiben und Import-Bericht ausgeben (auch als import-bericht.txt)

import { existsSync, readdirSync, readFileSync, statSync, writeFileSync, mkdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { docxZuBloecken } from "./import/docx.mjs";
import { parseRezept } from "./import/rezept.mjs";
import { parseSammlung, sammlungsArt } from "./import/sammlung.mjs";
import { baueRezept, BEKANNTE_ORDNER, verknuepfe, waehleKopie } from "./import/zusammenfuehren.mjs";
import { erstelleBericht } from "./import/bericht.mjs";

const SAMMLUNGS_ORDNER = "Sammlungen";
const SAMMLUNGS_NAMEN = { salate: "Salate", dips: "Dips", sossen: "Soßen" };

const projekt = resolve(import.meta.dirname, "..");
const ausgabe = join(projekt, "public", "data", "rezepte.json");
const berichtDatei = join(projekt, "import-bericht.txt");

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

// --- 1. Konfiguration ---
const configPfad = join(projekt, "rezepte.config.json");
if (!existsSync(configPfad)) {
  beenden("rezepte.config.json fehlt. Kopiere rezepte.config.example.json zu rezepte.config.json und trage den Pfad ein.");
}
const quelle = leseJson(configPfad, "rezepte.config.json").quellordner;
if (!quelle || !existsSync(quelle) || !statSync(quelle).isDirectory()) {
  beenden(`Der Ordner "${quelle}" wurde nicht gefunden. Bitte prüfe "quellordner" in rezepte.config.json.`);
}

const korrekturPfad = join(projekt, "config", "rezept-korrekturen.json");
const korrekturen = existsSync(korrekturPfad) ? (leseJson(korrekturPfad, "config/rezept-korrekturen.json").korrekturen ?? {}) : {};

// --- 2. Dateien finden ---
const warnungen = [];
const rezeptDateien = new Map(); // Nummer → [{ pfad, ordner, geaendert }]
const sammlungsDateien = [];
let dateienAnzahl = 0;

for (const ordner of readdirSync(quelle, { withFileTypes: true })) {
  if (!ordner.isDirectory()) continue;
  const name = ordner.name;
  if (name !== SAMMLUNGS_ORDNER && !BEKANNTE_ORDNER.includes(name)) {
    warnungen.push({ bezug: "Ordner", art: "datei", text: `Neuer Ordner „${name}“ – wird als Kategorie übernommen.` });
  }
  for (const datei of readdirSync(join(quelle, name))) {
    if (!/\.docx$/i.test(datei) || datei.startsWith("~$")) continue; // Word-Sperrdateien überspringen
    const pfad = join(quelle, name, datei);
    const geaendert = statSync(pfad).mtime;

    if (name === SAMMLUNGS_ORDNER) {
      const art = sammlungsArt(datei);
      if (art) sammlungsDateien.push({ pfad, datei, art });
      else warnungen.push({ bezug: "Dateien", art: "datei", text: `Sammlung „${datei}“ nicht zugeordnet (erwartet: Salate…, Dips…, Sossen…).` });
      continue;
    }

    const treffer = /^Rezept_(\d{1,3})/i.exec(datei);
    if (!treffer) {
      warnungen.push({ bezug: "Dateien", art: "datei", text: `„${name}/${datei}“ übersprungen (Name beginnt nicht mit Rezept_NN).` });
      continue;
    }
    const nummer = Number(treffer[1]);
    if (!rezeptDateien.has(nummer)) rezeptDateien.set(nummer, []);
    rezeptDateien.get(nummer).push({ pfad, ordner: name, geaendert });
    dateienAnzahl++;
  }
}

if (!rezeptDateien.size) beenden(`In "${quelle}" wurden keine Dateien Rezept_NN_….docx gefunden.`);

async function leseDatei(pfad) {
  try {
    return await docxZuBloecken(readFileSync(pfad));
  } catch (e) {
    return { fehler: e.message };
  }
}

// --- 3. Rezepte einlesen ---
const rezepte = [];
for (const nummer of [...rezeptDateien.keys()].sort((a, b) => a - b)) {
  const kopien = [];
  for (const k of rezeptDateien.get(nummer)) {
    const bloecke = await leseDatei(k.pfad);
    if (bloecke.fehler) {
      warnungen.push({
        bezug: `Rezept ${String(nummer).padStart(2, "0")}`,
        art: "datei",
        text: `„${relative(quelle, k.pfad)}“ konnte nicht gelesen werden: ${bloecke.fehler}`,
      });
      continue;
    }
    kopien.push({ ...k, inhalt: parseRezept(bloecke) });
  }
  if (!kopien.length) continue;

  const { inhalt, ordner, warnungen: rezeptWarnungen } = waehleKopie(kopien);
  const rezept = baueRezept(nummer, inhalt, ordner, korrekturen[`rezept-${String(nummer).padStart(2, "0")}`], rezeptWarnungen);
  rezepte.push(rezept);
  const bezug = `Rezept ${String(nummer).padStart(2, "0")} – ${rezept.titel}`;
  for (const w of rezeptWarnungen) warnungen.push({ bezug, ...w });
}

// --- 4. Sammlungen einlesen und verknüpfen ---
const sammlungen = [];
for (const s of sammlungsDateien.sort((a, b) => a.datei.localeCompare(b.datei))) {
  const bloecke = await leseDatei(s.pfad);
  if (bloecke.fehler) {
    warnungen.push({ bezug: "Dateien", art: "datei", text: `„${s.datei}“ konnte nicht gelesen werden: ${bloecke.fehler}` });
    continue;
  }
  const { eintraege, warnungen: w } = parseSammlung(bloecke, s.art);
  sammlungen.push(...eintraege);
  for (const x of w) warnungen.push({ ...x, bezug: `${SAMMLUNGS_NAMEN[s.art]} · ${x.bezug}` });
  if (!eintraege.length) warnungen.push({ bezug: "Dateien", art: "datei", text: `In „${s.datei}“ wurden keine Einträge gefunden.` });
}
for (const w of verknuepfe(rezepte, sammlungen)) {
  warnungen.push({ ...w, bezug: `${SAMMLUNGS_NAMEN[w.sammlung]} · ${w.bezug}` });
}

// --- 5. Speichern und Bericht ---
mkdirSync(join(projekt, "public", "data"), { recursive: true });
const daten = { version: 1, importiertAm: new Date().toISOString(), rezepte, sammlungen };
writeFileSync(ausgabe, `${JSON.stringify(daten, null, 1)}\n`, "utf8");

const bericht = erstelleBericht({
  quelle,
  ausgabe: relative(projekt, ausgabe),
  dateienAnzahl,
  rezepte,
  sammlungen,
  warnungen: warnungen.map(({ sammlung: _s, ...w }) => w),
});
writeFileSync(berichtDatei, bericht, "utf8");
console.log(bericht);
console.log(` Den Bericht findest du auch in ${relative(projekt, berichtDatei)}.\n`);
