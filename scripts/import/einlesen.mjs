// Liest die Rezeptsammlung (Word-Dateien) ein – für npm run export (scripts/export-rezepte.mjs, Tablet-Version).
//
// Dieselben Schritte wie in scripts/import-rezepte.mjs (NAS-Version), mit denselben Bausteinen
// (docx.mjs, rezept.mjs, sammlung.mjs, zusammenfuehren.mjs). Das Ergebnis ist deshalb identisch.
// import-rezepte.mjs ist bewusst unverändert geblieben.
//
// Ablauf:
// 1. Alle Rezept_NN_*.docx in den Unterordnern finden (Kopien = gleiche Nummer)
// 2. Jede Datei einlesen, Kopien zusammenführen (die zuletzt geänderte gewinnt)
// 3. Sammlungen (Ordner "Sammlungen") einlesen und mit den Rezepten verknüpfen

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { docxZuBloecken } from "./docx.mjs";
import { parseRezept } from "./rezept.mjs";
import { parseSammlung, sammlungsArt } from "./sammlung.mjs";
import { baueRezept, BEKANNTE_ORDNER, verknuepfe, waehleKopie } from "./zusammenfuehren.mjs";

const SAMMLUNGS_ORDNER = "Sammlungen";
const SAMMLUNGS_NAMEN = { salate: "Salate", dips: "Dips", sossen: "Soßen" };

async function leseDatei(pfad) {
  try {
    return await docxZuBloecken(readFileSync(pfad));
  } catch (e) {
    return { fehler: e.message };
  }
}

/**
 * @param {string} quelle Ordner der Rezeptsammlung (mit den Kategorie-Unterordnern)
 * @param {Record<string, object>} korrekturen aus config/rezept-korrekturen.json
 * @returns {Promise<{ rezepte: object[], sammlungen: object[], warnungen: object[], dateienAnzahl: number,
 *   rezeptDateien: Map<number, { pfad: string, ordner: string, geaendert: Date }[]> }>}
 *   `rezepte` ist leer, wenn keine Dateien Rezept_NN_….docx gefunden wurden.
 */
export async function leseRezeptsammlung(quelle, korrekturen) {
  // --- 1. Dateien finden ---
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

  if (!rezeptDateien.size) return { rezepte: [], sammlungen: [], warnungen, dateienAnzahl, rezeptDateien };

  // --- 2. Rezepte einlesen ---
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

  // --- 3. Sammlungen einlesen und verknüpfen ---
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

  return { rezepte, sammlungen, warnungen: warnungen.map(({ sammlung: _s, ...w }) => w), dateienAnzahl, rezeptDateien };
}
