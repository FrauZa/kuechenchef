// Führt Kopien desselben Rezepts zusammen, leitet Kategorien und Eigenschaften
// aus den Ordnern ab und verknüpft Rezepte mit den Sammlungseinträgen.

import { rezeptId } from "./text.mjs";

/** Anzeige-Reihenfolge der bekannten Ordner (wie in src/types/rezept.ts) */
export const BEKANNTE_ORDNER = [
  "Hähnchen",
  "Schwein",
  "Rind",
  "Fisch & Meeresfrüchte",
  "Vegetarisch",
  "Nudeln",
  "Reis",
  "Kartoffeln",
  "Gnocchi",
  "Burger",
  "Mexikanisch & Tortillas",
  "Suppen & Eintöpfe",
  "Brot & Backen",
];

const HAUPTBESTANDTEIL = {
  Hähnchen: "haehnchen",
  Schwein: "schwein",
  Rind: "rind",
  "Fisch & Meeresfrüchte": "fisch",
  Vegetarisch: "vegetarisch",
};

const BEILAGE = { Nudeln: "nudeln", Reis: "reis", Kartoffeln: "kartoffeln", Gnocchi: "gnocchi" };

const ERLAUBT_HAUPT = ["haehnchen", "schwein", "rind", "fisch", "vegetarisch", "sonstiges"];
const ERLAUBT_BEILAGE = ["nudeln", "reis", "kartoffeln", "gnocchi"];

const eindeutig = (liste) => [...new Set(liste)];

function sortiereKategorien(liste) {
  return eindeutig(liste).sort((a, b) => {
    const ia = BEKANNTE_ORDNER.indexOf(a);
    const ib = BEKANNTE_ORDNER.indexOf(b);
    if (ia >= 0 && ib >= 0) return ia - ib;
    if (ia >= 0) return -1;
    if (ib >= 0) return 1;
    return a.localeCompare(b, "de");
  });
}

const datum = (d) =>
  d.toLocaleString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Inhalt ohne Warnungen – zum Vergleichen von Kopien */
const vergleichswert = (inhalt) => JSON.stringify({ ...inhalt, warnungen: undefined });

/**
 * Wählt aus allen Kopien eines Rezepts die zuletzt geänderte aus.
 * kopien: [{ ordner, geaendert: Date, inhalt }]
 */
export function waehleKopie(kopien) {
  const sortiert = [...kopien].sort((a, b) => b.geaendert - a.geaendert);
  const neueste = sortiert[0];
  const warnungen = [...neueste.inhalt.warnungen];

  const abweichend = sortiert.slice(1).filter((k) => vergleichswert(k.inhalt) !== vergleichswert(neueste.inhalt));
  if (abweichend.length) {
    warnungen.push({
      art: "kopie",
      text:
        `Die Kopien unterscheiden sich. Verwendet: „${neueste.ordner}“ (geändert ${datum(neueste.geaendert)}). ` +
        `Abweichend: ${abweichend.map((k) => `„${k.ordner}“ (${datum(k.geaendert)})`).join(", ")}. ` +
        "Kopiere am besten die richtige Fassung in alle Ordner.",
    });
  }
  return { inhalt: neueste.inhalt, ordner: sortiert.map((k) => k.ordner), warnungen };
}

/** Baut das fertige Rezept aus dem Dateiinhalt, den Ordnern und optionalen Korrekturen. */
export function baueRezept(nummer, inhalt, ordner, korrektur = {}, warnungen = []) {
  const warn = (art, text) => warnungen.push({ art, text });
  const kategorien = sortiereKategorien(ordner);

  let hauptbestandteile = eindeutig(kategorien.map((k) => HAUPTBESTANDTEIL[k]).filter(Boolean));
  let beilagen = eindeutig(kategorien.map((k) => BEILAGE[k]).filter(Boolean));
  let suppe = kategorien.includes("Suppen & Eintöpfe");
  let backen = kategorien.includes("Brot & Backen");

  // Korrekturen aus config/rezept-korrekturen.json
  const haupt = korrektur.hauptbestandteile ?? korrektur.hauptbestandteil;
  if (haupt !== undefined) {
    const liste = [haupt].flat();
    const falsch = liste.filter((h) => !ERLAUBT_HAUPT.includes(h));
    if (falsch.length) warn("sonstiges", `Korrektur: unbekannter Hauptbestandteil ${falsch.join(", ")}.`);
    hauptbestandteile = liste.filter((h) => ERLAUBT_HAUPT.includes(h));
  }
  if (korrektur.beilagen !== undefined) {
    const liste = [korrektur.beilagen].flat();
    const falsch = liste.filter((b) => !ERLAUBT_BEILAGE.includes(b));
    if (falsch.length) warn("sonstiges", `Korrektur: unbekannte Beilage ${falsch.join(", ")}.`);
    beilagen = liste.filter((b) => ERLAUBT_BEILAGE.includes(b));
  }
  if (typeof korrektur.suppe === "boolean") suppe = korrektur.suppe;
  if (typeof korrektur.backen === "boolean") backen = korrektur.backen;

  if (hauptbestandteile.includes("vegetarisch") && hauptbestandteile.length > 1) {
    warn("sonstiges", `Liegt in „Vegetarisch“ und in einem Fleisch-/Fischordner (${hauptbestandteile.join(", ")}).`);
  }
  if (!hauptbestandteile.length) {
    if (!backen) {
      warn(
        "sonstiges",
        "Kein Hauptbestandteil erkennbar (liegt in keinem Ordner Hähnchen/Schwein/Rind/Fisch/Vegetarisch). " +
          `Du kannst ihn in config/rezept-korrekturen.json festlegen, z. B. "${rezeptId(nummer)}": { "hauptbestandteile": ["rind"] }.`,
      );
    }
    hauptbestandteile = ["sonstiges"];
  }

  const { warnungen: _w, ...rest } = inhalt;
  return {
    id: rezeptId(nummer),
    nummer,
    titel: rest.titel,
    kategorien,
    zeit: rest.zeit,
    mengenArt: rest.mengenArt,
    ...(rest.mengenText ? { mengenText: rest.mengenText } : {}),
    zutaten: rest.zutaten,
    basiszutaten: rest.basiszutaten,
    schritte: rest.schritte,
    tipps: rest.tipps,
    hinweise: rest.hinweise,
    hauptbestandteile,
    beilagen,
    vegetarisch: hauptbestandteile.includes("vegetarisch"),
    suppe,
    backen,
    passtDazu: [],
    passtAuchDazu: [],
  };
}

/**
 * Verknüpft Sammlungseinträge und Rezepte in beide Richtungen.
 * Gibt Warnungen für Verweise auf Rezepte zurück, die es nicht gibt.
 */
export function verknuepfe(rezepte, eintraege) {
  const warnungen = [];
  const nachId = new Map(rezepte.map((r) => [r.id, r]));

  for (const e of eintraege) {
    const bezug = `${e.nummer}. ${e.name}`;
    for (const id of e.gehoertZu) {
      const r = nachId.get(id);
      if (r) r.passtDazu.push(e.id);
      else warnungen.push({ art: "verknuepfung", bezug, sammlung: e.sammlung, text: `„Gehört zu“ verweist auf ${id}, das es nicht gibt.` });
    }
    for (const id of e.passtAuchZuRezepte) {
      const r = nachId.get(id);
      if (r) {
        if (!r.passtDazu.includes(e.id)) r.passtAuchDazu.push(e.id);
      } else {
        warnungen.push({ art: "verknuepfung", bezug, sammlung: e.sammlung, text: `„Passt auch gut zu“ verweist auf ${id}, das es nicht gibt.` });
      }
    }
  }
  return warnungen;
}
