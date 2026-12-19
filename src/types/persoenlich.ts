/**
 * Persönliche Daten – werden im Browser gespeichert (localStorage)
 * und lassen sich in den Einstellungen als JSON-Datei sichern und wiederherstellen.
 * Ist das Gerät mit dem Küchenchef-Server verbunden, werden sie außerdem mit den anderen
 * Geräten abgeglichen (alles außer Hell/Dunkel), siehe src/daten/abgleich/.
 */

export type DauerGruppe = "schnell" | "mittel" | "lang";

/** 0 = Montag … 6 = Sonntag */
export type Wochentag = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const WOCHENTAGE: readonly string[] = [
  "Montag",
  "Dienstag",
  "Mittwoch",
  "Donnerstag",
  "Freitag",
  "Samstag",
  "Sonntag",
];

export interface DauerGrenzen {
  /** schnell = bis einschließlich so viele Minuten */
  schnellBis: number;
  /** mittel = über schnellBis bis einschließlich so viele Minuten, darüber = lang */
  mittelBis: number;
}

/** Regeln für einen „ausgewogenen“ Wochenplan (Details siehe src/logik/wochenplan.ts). */
export interface PlanRegeln {
  /** Mindestanzahl vegetarischer Gerichte pro Woche. */
  minVegetarisch: number;
  /** Gewünschte Fischgerichte pro Woche (wenn Fischrezepte vorhanden sind). */
  fischProWoche: number;
  /** Jede Beilage (Nudeln, Reis, …) höchstens so oft pro Woche. */
  maxGleicheBeilage: number;
  /** Höchstens so viele Suppen/Eintöpfe pro Woche. */
  maxSuppen: number;
  /** Rezepte aus so vielen vorherigen Plänen möglichst nicht wiederholen. */
  letztePlaeneMeiden: number;
  /** Nicht zweimal derselbe Hauptbestandteil an aufeinanderfolgenden Tagen. */
  keinGleicherHauptbestandteilHintereinander: boolean;
}

export interface Einstellungen {
  /** Standard-Personenzahl in der Rezeptansicht und im Wochenplan. */
  standardPersonen: number;
  dauer: DauerGrenzen;
  planRegeln: PlanRegeln;
  design: "system" | "hell" | "dunkel";
}

/** Ein Gericht, das nicht in den Rezepten steht, z. B. "Pizza bestellen" oder "Omas Gulasch". */
export interface EigenesGericht {
  titel: string;
  /** Optional: Zutaten für die Einkaufsliste, je Eintrag eine Zeile ("500 g Rinderhack"). */
  zutaten: string[];
}

/**
 * Zusätzlich an einem Tag: Brot, Kuchen, Torte, Dessert … – unabhängig vom Hauptgericht.
 * Entweder ein Rezept aus der Sammlung (meist „Brot & Backen“) oder selbst eingetragen.
 * Die Zutaten kommen mit auf die Einkaufsliste; der Plan-Vorschlag lässt Extras in Ruhe.
 */
export interface PlanExtra {
  id: string;
  /** Rezept aus der Sammlung – oder null, dann ist `eigenes` gesetzt. */
  rezeptId: string | null;
  /** Selbst eingetragen, z. B. „Schwarzwälder Kirschtorte“ mit Zutaten. */
  eigenes?: EigenesGericht;
  /** Menge: bei Brot-Rezepten der Faktor (½, 1, 2), bei anderen Rezepten die Personenzahl. */
  menge: number;
}

export interface PlanTag {
  wochentag: Wochentag;
  /** Ist dieser Tag angehakt (soll geplant werden)? */
  geplant: boolean;
  personen: number;
  /** Höchste erlaubte Dauer-Gruppe an diesem Tag, null = egal. */
  zeitlimit: DauerGruppe | null;
  rezeptId: string | null;
  /** Statt eines Rezepts: ein selbst eingetragenes Gericht (dann ist rezeptId null). */
  eigenesGericht?: EigenesGericht;
  /** Gesperrt: "Neu vorschlagen" ändert diesen Tag nicht. */
  gesperrt: boolean;
  /** Optional dazugelegter Salat oder Dip (ID eines Sammlungseintrags). */
  beilageId?: string;
  /** Backen & Dessert an diesem Tag – auch an freien Tagen möglich. Bleibt beim Tauschen und Neu-Vorschlagen am Tag. */
  extras?: PlanExtra[];
}

export interface Wochenplan {
  id: string;
  /** ISO-Zeitpunkt der Erstellung */
  erstelltAm: string;
  /** Montag der geplanten Woche (JJJJ-MM-TT) */
  wocheAb: string;
  /** Immer 7 Einträge, Montag bis Sonntag. */
  tage: PlanTag[];
  // Begründung ("2× vegetarisch, …") und Hinweise werden nicht gespeichert,
  // sondern jedes Mal aus dem Plan berechnet (src/logik/wochenplan.ts).
}

/** Ein selbst hinzugefügter Eintrag, z. B. "Milch" oder "2 l Apfelsaft". */
export interface EigenerEintrag {
  id: string;
  text: string;
  abgehakt: boolean;
}

/**
 * Einkaufsliste zu einem Plan.
 * Die Zutaten selbst werden jedes Mal aus dem Plan berechnet (src/logik/einkauf.ts) –
 * gespeichert werden nur deine Haken und deine eigenen Einträge.
 */
export interface Einkaufsliste {
  /** Abgehakte Zutaten: Schlüssel → Mengen-Text beim Abhaken.
   *  Ändert sich die Menge später (Plan geändert), ist der Haken wieder weg. */
  abgehakt: Record<string, string>;
  eigene: EigenerEintrag[];
}

export type Bewertung = 1 | 2 | 3 | 4 | 5;

export interface PersoenlicheDaten {
  /** Version des Speicherformats – für spätere Umstellungen. */
  version: 1;
  /** IDs von Rezepten (und Sammlungseinträgen). */
  favoriten: string[];
  /** IDs von Rezepten, die als „neu, möchte ich ausprobieren“ markiert sind. */
  ausprobieren: string[];
  bewertungen: Record<string, Bewertung>;
  /** Eigene Notizen zu Rezepten und Sammlungseinträgen, z. B. "weniger Salz". */
  notizen: Record<string, string>;
  einstellungen: Einstellungen;
  /** Alle gespeicherten Wochenpläne, neuester zuerst. */
  plaene: Wochenplan[];
  /** ID des aktuell bearbeiteten Plans. */
  aktuellerPlanId: string | null;
  /** Einkaufslisten je Plan-ID. */
  einkaufslisten: Record<string, Einkaufsliste>;
}
