import type { RezeptDaten } from "../../types/rezept";

/**
 * Datenquelle „nas“ (bisheriger Weg, unverändert):
 * public/data/rezepte.json wird mit der App ausgeliefert und hier geladen.
 */
export async function ladeVomServer(): Promise<RezeptDaten> {
  const antwort = await fetch(`${import.meta.env.BASE_URL}data/rezepte.json`);
  if (!antwort.ok) throw new Error(`Rezeptdaten nicht gefunden (${antwort.status})`);
  return antwort.json() as Promise<RezeptDaten>;
}
