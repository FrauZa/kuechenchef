import type { ReactNode } from "react";
import { datenquelle, useRezeptDaten } from "../daten/rezeptdaten";
import type { RezeptDaten } from "../types/rezept";
import { ErstesEinlesen } from "./RezepteEinlesen";

/**
 * Lädt die Rezeptdaten und zeigt solange einen Hinweis.
 * Erst wenn Daten da sind, wird `children(daten)` angezeigt.
 */
export default function Ladezustand({ children }: { children: (daten: RezeptDaten) => ReactNode }) {
  const { daten, fehler } = useRezeptDaten();

  if (fehler) return <p className="hinweis">Die Rezeptdaten konnten nicht geladen werden: {fehler}</p>;
  if (!daten) return <p className="leise">Rezepte werden geladen …</p>;
  if (!daten.rezepte.length) {
    // Tablet-Version: Auf diesem Gerät wurde noch keine rezepte.json eingelesen
    if (datenquelle === "lokal") return <ErstesEinlesen />;
    return (
      <p className="hinweis">
        Noch keine Rezepte da. Starte im Terminal <code>npm run import</code>, um deine Word-Rezepte einzulesen.
      </p>
    );
  }
  return <>{children(daten)}</>;
}
