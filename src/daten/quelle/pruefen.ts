import type { Rezept, RezeptDaten, SammlungsEintrag, Schritt } from "../../types/rezept";

/** Kennzeichen der Datei aus `npm run export` (scripts/export-rezepte.mjs). */
export const FORMAT = "kuechenchef-rezepte";

const NEU_ERZEUGEN = "Erzeuge die Datei am PC neu mit „npm run export“.";

/** Hat ein Rezept alles, was die App zum Anzeigen braucht? */
function vollstaendig(r: unknown): boolean {
  if (!r || typeof r !== "object") return false;
  const x = r as Record<string, unknown>;
  return (
    typeof x.id === "string" &&
    typeof x.titel === "string" &&
    Array.isArray(x.kategorien) &&
    Array.isArray(x.zutaten) &&
    Array.isArray(x.schritte) &&
    Array.isArray(x.basiszutaten) &&
    Array.isArray(x.tipps) &&
    Array.isArray(x.hinweise) &&
    (x.mengenArt === "personen" || x.mengenArt === "faktor") &&
    !!x.zeit &&
    typeof x.zeit === "object" &&
    (x.bild === undefined || (typeof x.bild === "string" && x.bild.startsWith("data:image/")))
  );
}

const liste = <T>(x: T[] | undefined): T[] => (Array.isArray(x) ? x : []);

const mitAllenListen = (schritte: Schritt[] | undefined): Schritt[] =>
  liste(schritte).map((s) => ({ ...s, teile: liste(s.teile), tipps: liste(s.tipps) }));

/**
 * Ergänzt Listen, die in einer von Hand bearbeiteten rezepte.json fehlen können
 * (z. B. „tipps“ bei einem Schritt). Die App verlässt sich überall darauf, dass sie da sind.
 */
export function ergaenzeFehlendes(d: RezeptDaten): RezeptDaten {
  return {
    ...d,
    rezepte: d.rezepte.map(
      (r): Rezept => ({
        ...r,
        schritte: mitAllenListen(r.schritte),
        hauptbestandteile: liste(r.hauptbestandteile),
        beilagen: liste(r.beilagen),
        passtDazu: liste(r.passtDazu),
        passtAuchDazu: liste(r.passtAuchDazu),
      }),
    ),
    sammlungen: liste(d.sammlungen).map(
      (s): SammlungsEintrag => ({
        ...s,
        gehoertZu: liste(s.gehoertZu),
        passtAuchZuRezepte: liste(s.passtAuchZuRezepte),
        zutaten: liste(s.zutaten),
        basiszutaten: liste(s.basiszutaten),
        schritte: mitAllenListen(s.schritte),
        tipps: liste(s.tipps),
        hinweise: liste(s.hinweise),
      }),
    ),
  };
}

/**
 * Prüft den Inhalt einer eingelesenen rezepte.json.
 * Wirft einen verständlichen Fehler, wenn es nicht die richtige Datei ist.
 * Angenommen werden die Datei aus `npm run export` und – ohne Fotos – public/data/rezepte.json aus `npm run import`.
 */
export function pruefeRezeptDaten(text: string): RezeptDaten {
  let x: unknown;
  try {
    x = JSON.parse(text.replace(/^﻿/, ""));
  } catch {
    throw new Error("Die Datei ist keine gültige rezepte.json (kein lesbares JSON).");
  }
  if (!x || typeof x !== "object" || Array.isArray(x)) {
    throw new Error("In dieser Datei stehen keine Küchenchef-Rezepte. Bitte wähle die rezepte.json aus.");
  }
  const d = x as Record<string, unknown>;
  if (d.format !== undefined && d.format !== FORMAT) {
    throw new Error(`Diese Datei stammt aus einer anderen App („${String(d.format)}“). Bitte wähle die rezepte.json aus „npm run export“.`);
  }
  if (!Array.isArray(d.rezepte)) {
    throw new Error("In dieser Datei stehen keine Küchenchef-Rezepte. Bitte wähle die rezepte.json aus.");
  }
  if (d.version !== 1) throw new Error(`Diese rezepte.json hat ein unbekanntes Format. ${NEU_ERZEUGEN}`);
  if (!d.rezepte.length) throw new Error("Die Datei enthält keine Rezepte.");

  d.rezepte.forEach((r, i) => {
    if (!vollstaendig(r)) throw new Error(`Rezept Nr. ${i + 1} in der Datei ist unvollständig. ${NEU_ERZEUGEN}`);
  });

  return ergaenzeFehlendes({
    version: 1,
    importiertAm: typeof d.importiertAm === "string" ? d.importiertAm : null,
    rezepte: d.rezepte as RezeptDaten["rezepte"],
    sammlungen: Array.isArray(d.sammlungen) ? (d.sammlungen as RezeptDaten["sammlungen"]) : [],
  });
}
