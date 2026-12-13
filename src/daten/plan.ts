import { useMemo } from "react";
import type { Rezept } from "../types/rezept";
import type { PlanTag, Wochenplan, Wochentag } from "../types/persoenlich";
import type { PlanKontext } from "../logik/wochenplan";
import { useSpeicher } from "./speicher";

import { neueId } from "./id";
export { neueId };

function alsDatum(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function ausDatum(text: string): Date {
  const [j, m, t] = text.split("-").map(Number);
  return new Date(j, m - 1, t);
}

/** Standard für „Woche ab“: heute, wenn Montag ist – sonst der nächste Montag. */
export function standardWocheAb(heute = new Date()): string {
  const d = new Date(heute.getFullYear(), heute.getMonth(), heute.getDate());
  const bisMontag = (8 - d.getDay()) % 7; // So=0 → 1, Mo=1 → 0, Di=2 → 6 …
  d.setDate(d.getDate() + bisMontag);
  return alsDatum(d);
}

/** Datum um n Tage verschieben */
export function plusTage(text: string, n: number): string {
  const d = ausDatum(text);
  d.setDate(d.getDate() + n);
  return alsDatum(d);
}

/** Auf den Montag derselben Woche setzen (falls im Datumsfeld ein anderer Tag gewählt wurde). */
export function aufMontag(text: string): string {
  const d = ausDatum(text);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return alsDatum(d);
}

/** "23.11." für Tag i der Woche */
export function tagesDatum(wocheAb: string, i: number): string {
  const d = ausDatum(plusTage(wocheAb, i));
  return `${d.getDate()}.${d.getMonth() + 1}.`;
}

/** "23.11.2026" */
export function datumLang(text: string): string {
  const d = ausDatum(text.slice(0, 10));
  return d.toLocaleDateString("de-DE", { day: "numeric", month: "numeric", year: "numeric" });
}

/** Tage für einen neuen Plan – Einstellungen (geplant, Personen, Zeitlimit) aus der Vorlage übernehmen. */
export function tageAusVorlage(standardPersonen: number, vorlage?: PlanTag[]): PlanTag[] {
  return Array.from({ length: 7 }, (_, i) => {
    const v = vorlage?.[i];
    return {
      wochentag: i as Wochentag,
      geplant: v?.geplant ?? true,
      personen: v?.personen ?? standardPersonen,
      zeitlimit: v?.zeitlimit ?? null,
      rezeptId: null,
      gesperrt: false,
    };
  });
}

/** Für Partial<PlanTag>: Gericht, Beilage und Sperre eines Tages entfernen. */
export const OHNE_GERICHT = {
  rezeptId: null,
  eigenesGericht: undefined,
  beilageId: undefined,
  gesperrt: false,
} as const satisfies Partial<PlanTag>;

export function leererPlan(wocheAb: string, tage: PlanTag[]): Wochenplan {
  return { id: neueId(), erstelltAm: new Date().toISOString(), wocheAb, tage };
}

/** Rezepte aus den letzten n Plänen vor dem aktuellen (für die Regel „letzte Pläne meiden“). */
export function kuerzlicheRezepte(plaene: Wochenplan[], aktuellerId: string | null, anzahl: number): string[] {
  return plaene
    .filter((p) => p.id !== aktuellerId)
    .slice(0, anzahl)
    .flatMap((p) => p.tage.map((t) => t.rezeptId).filter((id): id is string => !!id));
}

/** Alles, was der Generator aus dem Speicher braucht. */
export function usePlanKontext(rezepte: Rezept[], aktuellerId: string | null): PlanKontext {
  const regeln = useSpeicher((s) => s.einstellungen.planRegeln);
  const grenzen = useSpeicher((s) => s.einstellungen.dauer);
  const favoriten = useSpeicher((s) => s.favoriten);
  const bewertungen = useSpeicher((s) => s.bewertungen);
  const plaene = useSpeicher((s) => s.plaene);
  return useMemo(
    () => ({
      rezepte,
      regeln,
      grenzen,
      favoriten,
      bewertungen,
      kuerzlich: kuerzlicheRezepte(plaene, aktuellerId, regeln.letztePlaeneMeiden),
    }),
    [rezepte, regeln, grenzen, favoriten, bewertungen, plaene, aktuellerId],
  );
}
