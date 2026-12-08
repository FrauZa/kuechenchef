/**
 * Rezeptdaten – werden vom Import-Skript (scripts/import-rezepte.mjs) aus den
 * Word-Dateien erzeugt und in public/data/rezepte.json gespeichert.
 * Die App liest diese Daten nur, sie ändert sie nie.
 */

/** Eine einzelne Mengenangabe, z. B. "ca. 85 g" oder "1,5 Stück". */
export interface Menge {
  /** Originaltext aus der Word-Datei (Sternchen entfernt), z. B. "ca. 85 g". */
  roh: string;
  /**
   * Zahlenwert, z. B. 85 oder 0.5 für "½".
   * `null` = keine Zahl: bei "–"/leer heißt das „Menge fehlt“, sonst wird `roh` angezeigt.
   */
  wert: number | null;
  /** Einheit, z. B. "g", "ml", "Stück", "EL", "TL". Leer, wenn keine Einheit. */
  einheit: string;
  /** true, wenn "ca." davorstand. Bleibt auch nach dem Umrechnen erhalten. */
  ca: boolean;
}

/**
 * Mengen je Bezugsgröße.
 * - Bei normalen Rezepten: Schlüssel = Personenzahl (2, 3, 4).
 * - Bei Brot (mengenArt "faktor"): nur Schlüssel 1 = Grundrezept (1 Blech).
 */
export type Mengen = Partial<Record<number, Menge>>;

export interface Zutat {
  name: string;
  mengen: Mengen;
}

/**
 * Ein Text (Schritt, Tipp, Hinweis) als Abfolge von Teilen, damit die App
 * Mengen passend zur Personenzahl anzeigen kann.
 * Beispiel: "Erhitze 1 EL [1,5 EL | 2 EL] Öl* in einer Pfanne."
 *   → text "Erhitze " · menge {2: 1 EL, 3: 1,5 EL, 4: 2 EL} · text " " · basis "Öl" · text " in einer Pfanne."
 * Zeilenumbrüche stehen als "\n" im Text.
 */
export type TextTeil =
  | { art: "text"; text: string }
  | { art: "menge"; mengen: Mengen }
  | { art: "basis"; text: string };

export type Text = TextTeil[];

export interface Schritt {
  nr: number;
  /** Kurztitel vor dem Doppelpunkt, z. B. "Kartoffeln backen". Fehlt manchmal. */
  titel?: string;
  teile: Text;
  /** "Tipp: …"-Sätze aus diesem Schritt (ohne das Wort "Tipp:"). */
  tipps: Text[];
}

/**
 * Bekannte Ordner der Rezeptsammlung in Anzeige-Reihenfolge.
 * Neue Ordner funktionieren auch ohne Eintrag hier – sie werden dann hinten angehängt.
 */
export const KATEGORIEN: readonly string[] = [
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

/** Hauptbestandteil – für die Abwechslung im Wochenplan. */
export type Hauptbestandteil = "haehnchen" | "schwein" | "rind" | "fisch" | "vegetarisch" | "sonstiges";

/** Beilage – für die Abwechslung im Wochenplan. */
export type Beilage = "nudeln" | "reis" | "kartoffeln" | "gnocchi";

export interface Zubereitungszeit {
  /** Originaltext, z. B. "ca. 25 Min. (plus Auftauzeit für die Garnelen)". */
  text: string;
  /**
   * Minuten für Filter und Sortierung. Bei Spannen ("25–30 Min.") der Mittelwert.
   * Bei Brot: nur Arbeitszeit + Backzeit (ohne Ruhezeit). `null` = nicht erkannt.
   */
  minuten: number | null;
  /** true, wenn zusätzlich eine lange Ruhezeit nötig ist (z. B. Teig über Nacht). */
  mitRuhezeit: boolean;
}

export interface Rezept {
  /** Stabile ID aus der Dateinummer, z. B. "rezept-07". Ändert sich bei Neu-Importen nicht. */
  id: string;
  nummer: number;
  titel: string;
  /** Alle Ordner, in denen das Rezept liegt. */
  kategorien: string[];
  zeit: Zubereitungszeit;
  /** "personen" = Tabelle mit 2/3/4 Pers., "faktor" = Brot (½×, 1×, 2×). */
  mengenArt: "personen" | "faktor";
  /** Untertitel, z. B. "Mengen für ein Blech Brötchen". */
  mengenText?: string;
  zutaten: Zutat[];
  /** Basiszutaten aus dem Text (mit * markiert), z. B. ["Öl", "Salz", "Pfeffer"]. */
  basiszutaten: string[];
  schritte: Schritt[];
  /** Eigene "Tipp: …"-Absätze nach den Schritten. */
  tipps: Text[];
  /** Hinweis-Absätze, z. B. "Mengen laut Original-Rezeptkarte (nicht berechnet)." */
  hinweise: Text[];

  // --- Abgeleitet aus den Ordnern (überschreibbar in config/rezept-korrekturen.json) ---
  /** Meist einer, bei gemischtem Hack z. B. ["rind", "schwein"]. */
  hauptbestandteile: Hauptbestandteil[];
  beilagen: Beilage[];
  vegetarisch: boolean;
  suppe: boolean;
  /** "Brot & Backen" – kommt nie in den Wochenplan. */
  backen: boolean;

  /**
   * Foto des Gerichts als Daten-Adresse ("data:image/jpeg;base64,…").
   * Nur in der rezepte.json aus `npm run export` (Tablet-Version), und nur wenn ein Bild gefunden wurde.
   */
  bild?: string;

  /** IDs der Sammlungseinträge, die zu diesem Rezept gehören ("Gehört zu"). */
  passtDazu: string[];
  /** IDs der Sammlungseinträge, die laut "Passt auch gut zu" ebenfalls passen. */
  passtAuchDazu: string[];
}

export type SammlungsArt = "salate" | "dips" | "sossen";

export const SAMMLUNGS_NAMEN: Record<SammlungsArt, string> = {
  salate: "Salate & Salatsoßen",
  dips: "Dips",
  sossen: "Soßen",
};

export interface SammlungsEintrag {
  /** Stabile ID aus Sammlung + Name, z. B. "dips-saurer-sahne-dip". */
  id: string;
  sammlung: SammlungsArt;
  nummer: number;
  name: string;
  /** Gruppenüberschrift (nur Soßen), z. B. "Sahne- & Rahmsoßen". */
  gruppe?: string;
  /** IDs der Rezepte aus "Gehört zu: Rezept NN …" bzw. "aus Rezept NN". */
  gehoertZu: string[];
  /** Originaltext der Zeile "Gehört zu: …" bzw. "aus Rezept …". */
  gehoertZuText?: string;
  /** Text aus "Passt auch gut zu: …". */
  passtAuchZu?: string;
  /** IDs der Rezepte, die in "Passt auch gut zu" genannt werden. */
  passtAuchZuRezepte: string[];
  /** Nur Salate: Name der Salatsoße, z. B. "Kräuter-Mayo-Dressing". */
  salatsosse?: string;
  zutaten: Zutat[];
  basiszutaten: string[];
  schritte: Schritt[];
  tipps: Text[];
  hinweise: Text[];
}

/** Inhalt von public/data/rezepte.json. */
export interface RezeptDaten {
  version: 1;
  /** Zeitpunkt des Imports (ISO-Datum) oder null, wenn noch nie importiert. */
  importiertAm: string | null;
  rezepte: Rezept[];
  sammlungen: SammlungsEintrag[];
}
