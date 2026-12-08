import type { DauerGrenzen, DauerGruppe } from "../types/persoenlich";

/**
 * Ordnet eine Zubereitungszeit einer Dauer-Gruppe zu.
 * schnell: bis einschließlich schnellBis
 * mittel:  bis einschließlich mittelBis
 * lang:    darüber
 * Unbekannte Zeit (null) → null.
 */
export function dauerGruppe(minuten: number | null, grenzen: DauerGrenzen): DauerGruppe | null {
  if (minuten === null || Number.isNaN(minuten)) return null;
  if (minuten <= grenzen.schnellBis) return "schnell";
  if (minuten <= grenzen.mittelBis) return "mittel";
  return "lang";
}

const REIHENFOLGE: Record<DauerGruppe, number> = { schnell: 0, mittel: 1, lang: 2 };

/** true, wenn `gruppe` das Zeitlimit einhält (z. B. "schnell" passt zu Limit "mittel"). */
export function passtZuZeitlimit(gruppe: DauerGruppe | null, limit: DauerGruppe | null): boolean {
  if (limit === null) return true;
  if (gruppe === null) return false;
  return REIHENFOLGE[gruppe] <= REIHENFOLGE[limit];
}
