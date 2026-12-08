import type { Rezept } from "../types/rezept";
import { KATEGORIEN } from "../types/rezept";

/** Alle Kategorien, die in den Rezepten vorkommen, mit Anzahl – bekannte Ordner in fester Reihenfolge. */
export function kategorienMitAnzahl(rezepte: Rezept[]): { name: string; anzahl: number }[] {
  const zaehler = new Map<string, number>();
  for (const r of rezepte) for (const k of r.kategorien) zaehler.set(k, (zaehler.get(k) ?? 0) + 1);
  const rang = (k: string) => (KATEGORIEN.includes(k) ? KATEGORIEN.indexOf(k) : KATEGORIEN.length);
  return [...zaehler]
    .map(([name, anzahl]) => ({ name, anzahl }))
    .sort((a, b) => rang(a.name) - rang(b.name) || a.name.localeCompare(b.name, "de"));
}
