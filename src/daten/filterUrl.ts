import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router";
import { LEERER_FILTER, SORTIERUNGEN, type RezeptFilter, type Sortierung } from "../logik/filter";
import type { DauerGruppe } from "../types/persoenlich";

/**
 * Der Filter steht in der Adresse (z. B. #/?kat=Reis&dauer=schnell).
 * So bleibt er erhalten, wenn du ein Rezept öffnest und zurückgehst,
 * und die Kategorie-Kacheln können direkt auf eine gefilterte Liste verlinken.
 */

const DAUER: DauerGruppe[] = ["schnell", "mittel", "lang"];

export function filterAusUrl(p: URLSearchParams): RezeptFilter {
  const sort = p.get("sort") as Sortierung | null;
  return {
    suche: p.get("q") ?? "",
    kategorien: p.getAll("kat"),
    dauer: p.getAll("dauer").filter((d): d is DauerGruppe => DAUER.includes(d as DauerGruppe)),
    nurFavoriten: p.get("fav") === "1",
    nurNeue: p.get("neu") === "1",
    nurVegetarisch: p.get("veg") === "1",
    sortierung: SORTIERUNGEN.some((s) => s.wert === sort) ? sort! : LEERER_FILTER.sortierung,
  };
}

export function filterZuUrl(f: RezeptFilter): URLSearchParams {
  const p = new URLSearchParams();
  if (f.suche) p.set("q", f.suche);
  for (const k of f.kategorien) p.append("kat", k);
  for (const d of f.dauer) p.append("dauer", d);
  if (f.nurFavoriten) p.set("fav", "1");
  if (f.nurNeue) p.set("neu", "1");
  if (f.nurVegetarisch) p.set("veg", "1");
  if (f.sortierung !== LEERER_FILTER.sortierung) p.set("sort", f.sortierung);
  return p;
}

export function useRezeptFilter() {
  const [params, setParams] = useSearchParams();
  const filter = useMemo(() => filterAusUrl(params), [params]);
  const setFilter = useCallback(
    (aenderung: Partial<RezeptFilter>) => setParams(filterZuUrl({ ...filterAusUrl(params), ...aenderung }), { replace: true }),
    [params, setParams],
  );
  return [filter, setFilter] as const;
}
