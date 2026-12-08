import type { Rezept, SammlungsArt, SammlungsEintrag } from "../types/rezept";
import { fuerSuche } from "./filter";

/**
 * Sammlungen (Salate, Dips, Soßen): Suche und Filter.
 * Gesucht wird in Name, Salatsoße, Soßen-Gruppe, Zutaten und den Rezepten,
 * zu denen der Eintrag gehört bzw. passt. Alle Suchwörter müssen vorkommen.
 */

export const SAMMLUNGS_REIHENFOLGE: SammlungsArt[] = ["salate", "dips", "sossen"];

export interface SammlungsFilter {
  art: SammlungsArt | "alle";
  suche: string;
  nurFavoriten: boolean;
}

export const LEERER_SAMMLUNGS_FILTER: SammlungsFilter = { art: "alle", suche: "", nurFavoriten: false };

function suchText(e: SammlungsEintrag, rezepte: Map<string, Rezept>): string {
  const verknuepft = [...e.gehoertZu, ...e.passtAuchZuRezepte].map((id) => rezepte.get(id)?.titel ?? "");
  return fuerSuche(
    [e.name, e.salatsosse, e.gruppe, e.gehoertZuText, e.passtAuchZu, ...verknuepft, ...e.zutaten.map((z) => z.name)]
      .filter(Boolean)
      .join(" "),
  );
}

export function filtereSammlungen(
  eintraege: SammlungsEintrag[],
  filter: SammlungsFilter,
  rezepte: Map<string, Rezept>,
  favoriten: string[],
): SammlungsEintrag[] {
  const woerter = fuerSuche(filter.suche).split(/\s+/).filter(Boolean);
  return eintraege.filter(
    (e) =>
      (filter.art === "alle" || e.sammlung === filter.art) &&
      (!filter.nurFavoriten || favoriten.includes(e.id)) &&
      (!woerter.length || woerter.every((w) => suchText(e, rezepte).includes(w))),
  );
}

export interface SammlungsAbschnitt {
  art: SammlungsArt;
  /** Untergruppen (bei Soßen z. B. "Sahne- & Rahmsoßen"), sonst eine Gruppe ohne Namen. */
  gruppen: { name?: string; eintraege: SammlungsEintrag[] }[];
}

/**
 * Nach Sammlung und (bei Soßen) Gruppe ordnen – Reihenfolge wie in deinen Dokumenten (Nummer).
 * Gruppen erscheinen in der Reihenfolge ihres ersten Eintrags.
 */
export function ordneSammlungen(eintraege: SammlungsEintrag[]): SammlungsAbschnitt[] {
  return SAMMLUNGS_REIHENFOLGE.map((art) => {
    const liste = eintraege.filter((e) => e.sammlung === art).sort((a, b) => a.nummer - b.nummer);
    const gruppen: SammlungsAbschnitt["gruppen"] = [];
    for (const e of liste) {
      const vorhanden = gruppen.find((g) => g.name === e.gruppe);
      if (vorhanden) vorhanden.eintraege.push(e);
      else gruppen.push({ name: e.gruppe, eintraege: [e] });
    }
    return { art, gruppen };
  }).filter((a) => a.gruppen.length > 0);
}
