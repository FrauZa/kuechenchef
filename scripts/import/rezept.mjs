// Liest den Inhalt einer Rezeptdatei (bereits in Blöcke umgewandelt).
// Aufbau: Titel · Untertitel mit Zubereitungszeit · "Zutaten" + Tabelle · "Zubereitung" + Schritte · Hinweise

import { parseZubereitung, parseZutatenTabelle } from "./abschnitte.mjs";
import { parseZeit } from "./text.mjs";

const istAbschnitt = (b, wort) =>
  (b.typ === "ueberschrift" || b.typ === "absatz") && new RegExp(`^${wort}\\s*:?$`, "i").test(b.text);

export function parseRezept(bloecke) {
  const warnungen = [];
  const warn = (art, text) => warnungen.push({ art, text });

  // Titel: erste Überschrift der Ebene 1, sonst der erste Absatz mit Text
  let titelIdx = bloecke.findIndex((b) => b.typ === "ueberschrift" && b.ebene === 1 && b.text);
  if (titelIdx < 0) titelIdx = bloecke.findIndex((b) => b.text);
  const titel = bloecke[titelIdx]?.text.replace(/\n/g, " ") ?? "";
  if (!titel) warn("sonstiges", "Kein Titel gefunden.");

  const zutatenIdx = bloecke.findIndex((b) => istAbschnitt(b, "Zutaten"));
  const zubereitungIdx = bloecke.findIndex((b) => istAbschnitt(b, "Zubereitung"));
  if (zutatenIdx < 0) warn("zeile", "Überschrift „Zutaten“ nicht gefunden.");
  if (zubereitungIdx < 0) warn("zeile", "Überschrift „Zubereitung“ nicht gefunden.");

  // Kopfbereich zwischen Titel und "Zutaten": Untertitel und Zubereitungszeit
  const kopfEnde = Math.min(...[zutatenIdx, zubereitungIdx, bloecke.length].filter((i) => i >= 0));
  const kopfZeilen = bloecke
    .slice(titelIdx + 1, kopfEnde)
    .filter((b) => b.typ === "absatz")
    .flatMap((b) => b.text.split("\n"));
  const alleZeilen = bloecke.filter((b) => b.typ === "absatz").flatMap((b) => b.text.split("\n"));

  const zeitZeile = kopfZeilen.find((z) => /zubereitungszeit/i.test(z)) ?? alleZeilen.find((z) => /zubereitungszeit/i.test(z));
  const zeit = parseZeit(zeitZeile ? zeitZeile.replace(/^.*?zubereitungszeit\s*:?\s*/i, "") : "");
  if (!zeit.text) warn("zeit", "Keine Zubereitungszeit gefunden.");
  else if (zeit.minuten === null) warn("zeit", `Zubereitungszeit „${zeit.text}“ nicht als Minuten erkannt.`);

  const mengenText = kopfZeilen.find((z) => /^mengen\s+für/i.test(z));

  // Zutaten: erste Tabelle nach "Zutaten" (und vor "Zubereitung")
  const tabelle = bloecke
    .slice(zutatenIdx >= 0 ? zutatenIdx : 0, zubereitungIdx >= 0 ? zubereitungIdx : undefined)
    .find((b) => b.typ === "tabelle");
  const { mengenArt, zutaten } = parseZutatenTabelle(tabelle?.zeilen, warn);
  if (!zutaten.length) warn("menge", "Keine Zutaten gefunden.");

  // Zubereitung: alles nach "Zubereitung"
  const zubereitung = parseZubereitung(zubereitungIdx >= 0 ? bloecke.slice(zubereitungIdx + 1) : [], warn);
  if (!zubereitung.schritte.length) warn("zeile", "Keine Zubereitungsschritte gefunden.");

  return {
    titel,
    zeit,
    mengenArt,
    ...(mengenText ? { mengenText } : {}),
    zutaten,
    basiszutaten: zubereitung.basiszutaten,
    schritte: zubereitung.schritte,
    tipps: zubereitung.tipps,
    hinweise: zubereitung.hinweise,
    warnungen,
  };
}
