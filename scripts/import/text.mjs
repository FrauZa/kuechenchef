// Hilfsfunktionen für Texte, Mengen und Zubereitungszeiten.
// Reine Funktionen ohne Dateizugriff – dadurch gut testbar.

const BRUECHE = { "½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3 };

/** Eine Zahl: "1/2", "1,5", "1 ½", "½", "250", "1.000" (Punkt = Tausender) */
const ZAHL = String.raw`(?:\d+\/\d+|\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?(?:\s?[½¼¾⅓⅔])?|[½¼¾⅓⅔])`;

const EINHEITEN = {
  stk: "Stück",
  "stk.": "Stück",
  stück: "Stück",
  gramm: "g",
  gr: "g",
  "gr.": "g",
  kg: "kg",
  ml: "ml",
  l: "l",
  liter: "l",
  el: "EL",
  tl: "TL",
  prise: "Prise",
  prisen: "Prise",
};

/** Vereinheitlicht Leerzeichen, behält Zeilenumbrüche. */
export function bereinige(text) {
  return String(text ?? "")
    .replace(/[  \t\r]/g, " ")
    .split("\n")
    .map((zeile) => zeile.replace(/ {2,}/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

/** "Saurer-Sahne-Dip" → "saurer-sahne-dip" */
export function slug(text) {
  return String(text)
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** 7 → "rezept-07" (stabile ID, unabhängig vom Dateinamen) */
export function rezeptId(nummer) {
  return `rezept-${String(nummer).padStart(2, "0")}`;
}

/** Kürzt Text für Meldungen im Import-Bericht. */
export function kurz(text, laenge = 60) {
  const t = String(text).replace(/\s+/g, " ").trim();
  return t.length > laenge ? `${t.slice(0, laenge - 1)}…` : t;
}

function zahlWert(text) {
  let s = text.replace(/\s/g, "");
  // Deutsches Format: "1.000" = tausend, "1.500,5" = 1500,5
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, "");
  const bruch = /^(\d+)\/(\d+)$/.exec(s);
  if (bruch) return Number(bruch[1]) / Number(bruch[2]);
  const m = /^(\d+(?:[.,]\d+)?)?([½¼¾⅓⅔])?$/.exec(s);
  if (!m || (!m[1] && !m[2])) return NaN;
  return (m[1] ? parseFloat(m[1].replace(",", ".")) : 0) + (m[2] ? BRUECHE[m[2]] : 0);
}

const runde = (x) => Math.round(x * 1000) / 1000;

/** true bei "–", "—", "-" oder leer = Menge unbekannt */
export function istMengeUnbekannt(roh) {
  return /^[\s–—-]*$/.test(roh);
}

/**
 * Liest eine Mengenangabe wie "ca. 85 g", "1,5 Stück", "½ Stück", "150 g**" oder "–".
 * Bei Spannen ("1–2 EL") wird der größere Wert genommen (sicherer für den Einkauf).
 */
export function parseMenge(text) {
  const roh = bereinige(text).replace(/\n/g, " ").replace(/\*+/g, "").trim();
  const ohneWert = { roh, wert: null, einheit: "", ca: false };
  if (istMengeUnbekannt(roh)) return ohneWert;

  let rest = roh;
  let ca = false;
  const caTreffer = /^(ca\.?|circa|etwa)\s*/i.exec(rest);
  if (caTreffer) {
    ca = true;
    rest = rest.slice(caTreffer[0].length);
  }

  const m = new RegExp(`^(${ZAHL})(?:\\s*[-–]\\s*(${ZAHL}))?\\s*(.*)$`).exec(rest);
  if (!m) return { ...ohneWert, ca };
  const wert = m[2] ? zahlWert(m[2]) : zahlWert(m[1]);
  if (Number.isNaN(wert)) return { ...ohneWert, ca };

  const einheitRoh = m[3].trim();
  const einheit = EINHEITEN[einheitRoh.toLowerCase()] ?? einheitRoh;
  return { roh, wert: runde(wert), einheit, ca };
}

/**
 * Liest die Zubereitungszeit.
 *   "ca. 25 Min."                                    → 25
 *   "25–30 Min."                                     → 28 (Mittelwert, gerundet)
 *   "ca. 25 Min. (plus Auftauzeit für die Garnelen)" → 25 (Klammern zählen nicht mit)
 *   "ca. 20 Min. Arbeitszeit + 8–12 Std. Ruhezeit + ca. 20 Min. Backzeit"
 *                                                    → 40, mitRuhezeit = true
 */
export function parseZeit(text) {
  const t = bereinige(text).replace(/\n/g, " ");
  const ergebnis = { text: t, minuten: null, mitRuhezeit: false };
  if (!t) return ergebnis;

  const RUHE = /ruhe|gehzeit|gehen lassen|über nacht|kühl|marinier/i;
  const ohneKlammern = t.replace(/\([^)]*\)/g, " ").replace(/[–—]/g, "-");
  let summe = 0;
  let gefunden = false;

  for (const teil of ohneKlammern.split(/\+|\bplus\b/i)) {
    const m = /(\d+(?:[.,]\d+)?)(?:\s*-\s*(\d+(?:[.,]\d+)?))?\s*(min|std|stunde|h\b)/i.exec(teil);
    if (!m) continue;
    if (RUHE.test(teil)) {
      ergebnis.mitRuhezeit = true;
      continue;
    }
    const von = parseFloat(m[1].replace(",", "."));
    const bis = m[2] ? parseFloat(m[2].replace(",", ".")) : von;
    let minuten = (von + bis) / 2;
    if (/^(std|stunde|h)/i.test(m[3])) minuten *= 60;
    summe += minuten;
    gefunden = true;
  }

  if (/ruhezeit|über nacht/i.test(t)) ergebnis.mitRuhezeit = true;
  if (gefunden) ergebnis.minuten = Math.round(summe);
  return ergebnis;
}

/**
 * Mengen im Text: "1 EL [1,5 EL | 2 EL]", "350 ml [525 ml | 700 ml]", "2 [3 | 4]",
 * auch in Worten: "Hälfte [drei Viertel | gesamten]"
 */
const MENGE_IM_TEXT = String.raw`(?:ca\.\s*)?${ZAHL}(?: ?[A-Za-zÄÖÜäöüß]+\.?)?|[A-Za-zÄÖÜäöüß]+`;
const KLAMMER = new RegExp(`(${MENGE_IM_TEXT})\\s*\\[([^\\]|]+)\\|([^\\]|]+)\\]`, "g");
const BASIS = /([A-Za-zÄÖÜäöüß][A-Za-zÄÖÜäöüß-]*)\*/g;

/** Name einer Basiszutat für "Hast du im Haus": "heißes Wasser*", "Kochwasser*" → "Wasser" */
export function basisName(wort) {
  if (/wasser$/i.test(wort)) return "Wasser";
  if (/^salzen$/i.test(wort)) return "Salz";
  if (/^pfeffern$/i.test(wort)) return "Pfeffer";
  return wort.charAt(0).toUpperCase() + wort.slice(1);
}

function textTeileMitBasis(text, teile, basis) {
  let letzte = 0;
  for (const m of text.matchAll(BASIS)) {
    if (m.index > letzte) teile.push({ art: "text", text: text.slice(letzte, m.index) });
    teile.push({ art: "basis", text: m[1] });
    basis.push(basisName(m[1]));
    letzte = m.index + m[0].length;
  }
  if (letzte < text.length) teile.push({ art: "text", text: text.slice(letzte) });
}

/**
 * Zerlegt einen Text in Teile (Text, Menge, Basiszutat).
 * Gibt außerdem die gefundenen Basiszutaten zurück und ob eine Mengenangabe
 * in eckigen Klammern nicht erkannt wurde.
 */
export function parseText(rohText) {
  const text = String(rohText ?? "").replace(/\*{2,}/g, "");
  const teile = [];
  const basis = [];
  let letzte = 0;

  for (const m of text.matchAll(KLAMMER)) {
    if (m.index > letzte) textTeileMitBasis(text.slice(letzte, m.index), teile, basis);
    const werte = [m[1], m[2], m[3]].map(parseMenge);
    // Fehlt bei einem Wert die Einheit, die der anderen übernehmen ("1 [1,5 TL | 2 TL]")
    const einheit = werte.find((w) => w.einheit)?.einheit ?? "";
    for (const w of werte) if (w.wert !== null && !w.einheit) w.einheit = einheit;
    teile.push({ art: "menge", mengen: { 2: werte[0], 3: werte[1], 4: werte[2] } });
    letzte = m.index + m[0].length;
  }
  if (letzte < text.length) textTeileMitBasis(text.slice(letzte), teile, basis);

  // Benachbarte Textteile zusammenfassen
  const zusammen = [];
  for (const t of teile) {
    const vorher = zusammen.at(-1);
    if (t.art === "text" && vorher?.art === "text") vorher.text += t.text;
    else zusammen.push(t);
  }

  const unerkannt = zusammen.some((t) => t.art === "text" && /\[[^\]]*\|[^\]]*\]/.test(t.text));
  return { teile: zusammen, basis, unerkannt };
}
