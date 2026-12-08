import { useEffect, useState } from "react";
import { DATENQUELLE } from "../../datenquelle.config";
import type { RezeptDaten } from "../types/rezept";
import { ladeVomServer } from "./quelle/nas";
import { ladeAusGeraet, leseDateiEin } from "./quelle/lokal";

/**
 * Zugriff auf die Rezeptdaten – die einzige Stelle, die weiß, woher sie kommen.
 * Welche Quelle aktiv ist, steht in datenquelle.config.ts:
 *   "nas"   → public/data/rezepte.json vom Server (src/daten/quelle/nas.ts)
 *   "lokal" → eingelesene rezepte.json aus dem Gerät (src/daten/quelle/lokal.ts)
 */
export const datenquelle = DATENQUELLE;

let cache: Promise<RezeptDaten> | null = null;
const zuhoerer = new Set<() => void>();

/** Lädt die Rezeptdaten (einmal pro Sitzung). */
export function ladeRezeptDaten(): Promise<RezeptDaten> {
  if (!cache) cache = datenquelle === "nas" ? ladeVomServer() : ladeAusGeraet();
  return cache;
}

/** Nur „lokal“: eine neue rezepte.json einlesen. Alle Seiten zeigen danach sofort die neuen Rezepte. */
export async function rezepteEinlesen(datei: File): Promise<RezeptDaten> {
  const daten = await leseDateiEin(datei);
  cache = Promise.resolve(daten);
  zuhoerer.forEach((f) => f());
  return daten;
}

export function useRezeptDaten() {
  const [daten, setDaten] = useState<RezeptDaten | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);

  useEffect(() => {
    let aktiv = true;
    const laden = () =>
      ladeRezeptDaten()
        .then((d) => {
          if (!aktiv) return;
          setDaten(d);
          setFehler(null);
        })
        .catch((e: unknown) => aktiv && setFehler(e instanceof Error ? e.message : String(e)));
    laden();
    zuhoerer.add(laden);
    return () => {
      aktiv = false;
      zuhoerer.delete(laden);
    };
  }, []);

  return { daten, fehler };
}
