import type { Rezept } from "../types/rezept";
import type { Bewertung, DauerGrenzen, DauerGruppe } from "../types/persoenlich";
import { dauerGruppe } from "./dauer";

export type Sortierung = "titel" | "dauer-auf" | "dauer-ab" | "bewertung";

export const SORTIERUNGEN: { wert: Sortierung; text: string }[] = [
  { wert: "titel", text: "Titel A–Z" },
  { wert: "dauer-auf", text: "Schnellste zuerst" },
  { wert: "dauer-ab", text: "Längste zuerst" },
  { wert: "bewertung", text: "Beste Bewertung" },
];

export interface RezeptFilter {
  suche: string;
  kategorien: string[];
  dauer: DauerGruppe[];
  nurFavoriten: boolean;
  /** Nur Rezepte mit der Markierung „Neu“ */
  nurNeue: boolean;
  nurVegetarisch: boolean;
  sortierung: Sortierung;
}

export const LEERER_FILTER: RezeptFilter = {
  suche: "",
  kategorien: [],
  dauer: [],
  nurFavoriten: false,
  nurNeue: false,
  nurVegetarisch: false,
  sortierung: "titel",
};

export interface FilterKontext {
  favoriten: string[];
  ausprobieren: string[];
  bewertungen: Record<string, Bewertung>;
  grenzen: DauerGrenzen;
}

/**
 * Kategorien sind in Gruppen eingeteilt. Innerhalb einer Gruppe gilt „oder“,
 * zwischen den Gruppen „und“:
 *   Hähnchen + Nudeln  → Hähnchen MIT Nudeln
 *   Nudeln + Reis      → Nudeln ODER Reis
 */
export const KATEGORIE_GRUPPEN: { name: string; kategorien: string[] }[] = [
  { name: "Hauptzutat", kategorien: ["Hähnchen", "Schwein", "Rind", "Fisch & Meeresfrüchte", "Vegetarisch"] },
  { name: "Beilage", kategorien: ["Nudeln", "Reis", "Kartoffeln", "Gnocchi"] },
  { name: "Art", kategorien: ["Burger", "Mexikanisch & Tortillas", "Suppen & Eintöpfe", "Brot & Backen"] },
];

/** Gruppe einer Kategorie; unbekannte (neue) Ordner zählen zu „Art“. */
export function gruppeVon(kategorie: string): string {
  return KATEGORIE_GRUPPEN.find((g) => g.kategorien.includes(kategorie))?.name ?? "Art";
}

/** Für die Suche: klein, ohne Akzente/Umlaute ("Käse" findet man auch mit "kase"). */
export function fuerSuche(text: string): string {
  return text
    .toLowerCase()
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

function passtZurSuche(rezept: Rezept, suche: string): boolean {
  const woerter = fuerSuche(suche).split(/\s+/).filter(Boolean);
  if (!woerter.length) return true;
  const heuhaufen = fuerSuche([rezept.titel, ...rezept.zutaten.map((z) => z.name)].join(" "));
  return woerter.every((w) => heuhaufen.includes(w));
}

function passtZuKategorien(rezept: Rezept, kategorien: string[]): boolean {
  if (!kategorien.length) return true;
  const nachGruppe = new Map<string, string[]>();
  for (const k of kategorien) nachGruppe.set(gruppeVon(k), [...(nachGruppe.get(gruppeVon(k)) ?? []), k]);
  return [...nachGruppe.values()].every((liste) => liste.some((k) => rezept.kategorien.includes(k)));
}

export function filtereRezepte(rezepte: Rezept[], filter: RezeptFilter, kontext: FilterKontext): Rezept[] {
  return rezepte.filter((r) => {
    if (filter.nurFavoriten && !kontext.favoriten.includes(r.id)) return false;
    if (filter.nurNeue && !kontext.ausprobieren.includes(r.id)) return false;
    if (filter.nurVegetarisch && !r.vegetarisch) return false;
    if (filter.dauer.length) {
      const gruppe = dauerGruppe(r.zeit.minuten, kontext.grenzen);
      if (!gruppe || !filter.dauer.includes(gruppe)) return false;
    }
    return passtZuKategorien(r, filter.kategorien) && passtZurSuche(r, filter.suche);
  });
}

const nachTitel = (a: Rezept, b: Rezept) => a.titel.localeCompare(b.titel, "de");

/** Sortiert eine Kopie der Liste. Unbekannte Zeiten und fehlende Bewertungen kommen ans Ende. */
export function sortiereRezepte(rezepte: Rezept[], sortierung: Sortierung, kontext: FilterKontext): Rezept[] {
  const liste = [...rezepte];
  const minuten = (r: Rezept) => r.zeit.minuten ?? Infinity;
  switch (sortierung) {
    case "dauer-auf":
      return liste.sort((a, b) => minuten(a) - minuten(b) || nachTitel(a, b));
    case "dauer-ab":
      return liste.sort((a, b) => {
        const ma = a.zeit.minuten ?? -Infinity;
        const mb = b.zeit.minuten ?? -Infinity;
        return mb - ma || nachTitel(a, b);
      });
    case "bewertung":
      return liste.sort(
        (a, b) => (kontext.bewertungen[b.id] ?? 0) - (kontext.bewertungen[a.id] ?? 0) || nachTitel(a, b),
      );
    default:
      return liste.sort(nachTitel);
  }
}

/** Anzahl aktiver Filter (ohne Suche und Sortierung) – für das Abzeichen am Filter-Knopf. */
export function anzahlAktiverFilter(filter: RezeptFilter): number {
  return (
    filter.kategorien.length +
    filter.dauer.length +
    Number(filter.nurFavoriten) +
    Number(filter.nurNeue) +
    Number(filter.nurVegetarisch)
  );
}
