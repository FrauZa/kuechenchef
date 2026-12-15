import { useMemo } from "react";
import FilterLeiste from "../komponenten/FilterLeiste";
import Ladezustand from "../komponenten/Ladezustand";
import RezeptKarte from "../komponenten/RezeptKarte";
import GrosseRezeptKarte from "../komponenten/GrosseRezeptKarte";
import RezepteEinlesen from "../komponenten/RezepteEinlesen";
import RezepteKopf from "../komponenten/RezepteKopf";
import { useRezeptFilter } from "../daten/filterUrl";
import { kategorienMitAnzahl } from "../daten/kategorien";
import { useSpeicher } from "../daten/speicher";
import { datenquelle } from "../daten/rezeptdaten";
import { filtereRezepte, LEERER_FILTER, sortiereRezepte } from "../logik/filter";
import type { Rezept } from "../types/rezept";
import styles from "./Uebersicht.module.css";

export default function Uebersicht() {
  return (
    <section>
      <RezepteKopf />
      <Ladezustand>{(daten) => <Liste rezepte={daten.rezepte} />}</Ladezustand>
    </section>
  );
}

function Liste({ rezepte }: { rezepte: Rezept[] }) {
  const [filter, setFilter] = useRezeptFilter();
  const favoriten = useSpeicher((s) => s.favoriten);
  const ausprobieren = useSpeicher((s) => s.ausprobieren);
  const bewertungen = useSpeicher((s) => s.bewertungen);
  const grenzen = useSpeicher((s) => s.einstellungen.dauer);

  // Tablet-Version: große Karten mit Bild
  const gross = datenquelle === "lokal";
  const kategorien = useMemo(() => kategorienMitAnzahl(rezepte), [rezepte]);
  const treffer = useMemo(() => {
    const kontext = { favoriten, ausprobieren, bewertungen, grenzen };
    return sortiereRezepte(filtereRezepte(rezepte, filter, kontext), filter.sortierung, kontext);
  }, [rezepte, filter, favoriten, ausprobieren, bewertungen, grenzen]);

  return (
    <>
      <FilterLeiste filter={filter} setFilter={setFilter} kategorien={kategorien} />

      <p className={styles.anzahl} aria-live="polite">
        {treffer.length === rezepte.length ? `${rezepte.length} Rezepte` : `${treffer.length} von ${rezepte.length} Rezepten`}
      </p>

      {treffer.length > 0 ? (
        <ul className={gross ? styles.grosseListe : styles.liste}>
          {treffer.map((r) => (
            <li key={r.id}>{gross ? <GrosseRezeptKarte rezept={r} /> : <RezeptKarte rezept={r} />}</li>
          ))}
        </ul>
      ) : (
        <div className={styles.leer}>
          <p>Keine Rezepte gefunden.</p>
          {filter.nurFavoriten && !favoriten.length && (
            <p className="leise">Du hast noch keine Favoriten. Tippe bei einem Rezept auf das Herz.</p>
          )}
          {filter.nurNeue && !ausprobieren.length && (
            <p className="leise">Du hast noch kein Rezept als neu markiert. Tippe bei einem Rezept auf die Sternchen.</p>
          )}
          <button type="button" className="knopf" onClick={() => setFilter({ ...LEERER_FILTER, sortierung: filter.sortierung })}>
            Suche und Filter zurücksetzen
          </button>
        </div>
      )}

      {gross && (
        <div className={`${styles.aktualisieren} nicht-drucken`}>
          <RezepteEinlesen art="aktualisieren" />
        </div>
      )}
    </>
  );
}
