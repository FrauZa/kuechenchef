// Gemeinsame Bausteine für Rezepte und Sammlungen:
// Zutatentabelle und Zubereitungsschritte.

import { istMengeUnbekannt, kurz, parseMenge, parseText } from "./text.mjs";

/** Absätze, die ein Hinweis sind, auch wenn sie nicht kursiv formatiert sind. */
const HINWEIS_MUSTER = /mengen laut|original-rezeptkarte|proportional|berechnet/i;

/**
 * Liest eine Zutatentabelle.
 * Kopfzeile "Zutat | 2 Pers. | 3 Pers. | 4 Pers." → mengenArt "personen"
 * Kopfzeile "Zutat | Menge"                       → mengenArt "faktor" (Brot)
 */
export function parseZutatenTabelle(zeilen, warn) {
  if (!zeilen?.length) return { mengenArt: "personen", zutaten: [] };

  let spalten = zeilen[0].slice(1).map((zelle) => {
    const pers = /(\d+)\s*pers/i.exec(zelle);
    if (pers) return Number(pers[1]);
    if (/menge/i.test(zelle)) return 1;
    return null;
  });
  let daten = zeilen.slice(1);

  if (!spalten.some((s) => s !== null)) {
    // Keine erkennbare Kopfzeile – anhand der Spaltenzahl raten
    const anzahl = zeilen[0].length;
    spalten = anzahl === 4 ? [2, 3, 4] : anzahl === 2 ? [1] : [];
    daten = /^zutat/i.test(zeilen[0][0]) ? zeilen.slice(1) : zeilen;
    warn("zeile", "Kopfzeile der Zutatentabelle nicht erkannt – Spalten wurden anhand der Anzahl zugeordnet.");
  }

  const mengenArt = spalten.length === 1 && spalten[0] === 1 ? "faktor" : "personen";
  const zutaten = [];

  for (const zeile of daten) {
    const name = (zeile[0] ?? "").replace(/\*+$/, "").trim();
    if (!name) continue;
    const mengen = {};
    const probleme = new Map(); // Meldung → Spalten (eine Warnung pro Zutat und Problem)
    spalten.forEach((schluessel, i) => {
      if (schluessel === null) return;
      const menge = parseMenge(zeile[i + 1] ?? "");
      mengen[schluessel] = menge;
      if (menge.wert === null) {
        const meldung = istMengeUnbekannt(menge.roh) ? "Menge fehlt" : `Menge „${menge.roh}“ ist keine Zahl (wird so angezeigt)`;
        probleme.set(meldung, [...(probleme.get(meldung) ?? []), schluessel]);
      }
    });
    for (const [meldung, liste] of probleme) {
      const wo = mengenArt === "faktor" ? "" : ` (${liste.join(", ")} Pers.)`;
      warn("menge", `„${name}“: ${meldung}${wo}.`);
    }
    zutaten.push({ name, mengen });
  }

  return { mengenArt, zutaten };
}

function neuerSchritt(text) {
  const tipps = [];
  // "Tipp: …"-Sätze aus dem Schritt herauslösen (bis zum Zeilenende)
  let rest = text
    .replace(/(^|[.!?]|\n)\s*Tipp:\s*([^\n]+)/g, (_, davor, tipp) => {
      tipps.push(tipp.trim());
      return davor;
    })
    .trim();

  // Kurztitel vor dem Doppelpunkt: "Kartoffeln backen: …"
  let titel;
  const m = /^([^:\n]{2,40}):\s+([\s\S]+)$/.exec(rest);
  if (m && !/\d/.test(m[1]) && m[1].trim().split(/\s+/).length <= 5) {
    titel = m[1].trim();
    rest = m[2];
  }
  return { titel, text: rest, tipps };
}

/**
 * Liest die Zubereitung aus einer Folge von Blöcken.
 * - nummerierte Listenpunkte und Absätze wie "1. …" → Schritte
 * - "Tipp: …" / "Hinweis: …" als eigener Absatz → Tipps / Hinweise
 * - kursive Absätze oder typische Hinweissätze → Hinweise
 * - eingerückter Absatz ohne Nummer → Fortsetzung des vorherigen Schritts
 * - sonstiger Absatz ohne Nummer → eigener Schritt (mit Warnung)
 */
export function parseZubereitung(bloecke, warn) {
  const roh = [];
  const tippsRoh = [];
  const hinweiseRoh = [];
  let letzterZusatz = null;

  for (const b of bloecke) {
    if (b.typ === "tabelle") {
      warn("zeile", "Eine Tabelle in der Zubereitung wurde übersprungen.");
      continue;
    }
    const text = b.text;
    if (!text) continue;
    if (b.typ === "ueberschrift") {
      warn("zeile", `Unerwartete Überschrift „${kurz(text)}“ übersprungen.`);
      continue;
    }
    if (/^guten appetit/i.test(text)) continue;

    if (b.typ === "listenpunkt") {
      roh.push(neuerSchritt(text));
      letzterZusatz = null;
      continue;
    }

    const zusatz = /^(tipp|hinweis)\s*:\s*/i.exec(text);
    if (zusatz) {
      const eintrag = { text: text.slice(zusatz[0].length) };
      (zusatz[1].toLowerCase() === "tipp" ? tippsRoh : hinweiseRoh).push(eintrag);
      letzterZusatz = eintrag;
      continue;
    }

    // Verirrtes Satzzeichen in eigener Zeile (z. B. "." nach einem Hinweis)
    if (/^[.,;:!?…]+$/.test(text)) {
      if (letzterZusatz) letzterZusatz.text += text;
      continue;
    }

    const nummer = /^(\d{1,2})[.)]\s+/.exec(text);
    if (nummer) {
      roh.push(neuerSchritt(text.slice(nummer[0].length)));
      letzterZusatz = null;
      continue;
    }

    if (b.kursiv || HINWEIS_MUSTER.test(text)) {
      const eintrag = { text };
      hinweiseRoh.push(eintrag);
      letzterZusatz = eintrag;
      continue;
    }

    if (roh.length && b.eingerueckt) {
      roh.at(-1).text += `\n${text}`;
      warn("zeile", `Eingerückter Absatz ohne Nummer an Schritt ${roh.length} angehängt: „${kurz(text, 45)}“`);
      continue;
    }

    roh.push(neuerSchritt(text));
    warn(
      "zeile",
      `Absatz ohne Nummer als eigener Schritt ${roh.length} übernommen – prüfe die Nummerierung in Word: „${kurz(text, 45)}“`,
    );
  }

  const basis = [];
  const zuText = (t, wo) => {
    const ergebnis = parseText(t);
    basis.push(...ergebnis.basis);
    if (ergebnis.unerkannt) warn("menge", `Mengenangabe in eckigen Klammern nicht erkannt (${wo}).`);
    return ergebnis.teile;
  };

  const schritte = roh.map((s, i) => ({
    nr: i + 1,
    ...(s.titel ? { titel: s.titel } : {}),
    teile: zuText(s.text, `Schritt ${i + 1}`),
    tipps: s.tipps.map((t) => zuText(t, `Tipp in Schritt ${i + 1}`)),
  }));
  const tipps = tippsRoh.map((t) => zuText(t.text, "Tipp"));
  const hinweise = hinweiseRoh.map((h) => zuText(h.text, "Hinweis"));

  return { schritte, tipps, hinweise, basiszutaten: [...new Set(basis)] };
}
