import { useState } from "react";
import { ArrowUpDown, Heart, Leaf, Search, SlidersHorizontal, Sparkles, X } from "lucide-react";
import {
  anzahlAktiverFilter,
  gruppeVon,
  KATEGORIE_GRUPPEN,
  LEERER_FILTER,
  SORTIERUNGEN,
  type RezeptFilter,
  type Sortierung,
} from "../logik/filter";
import { useSpeicher } from "../daten/speicher";
import type { DauerGruppe } from "../types/persoenlich";
import styles from "./FilterLeiste.module.css";

interface Props {
  filter: RezeptFilter;
  setFilter: (aenderung: Partial<RezeptFilter>) => void;
  /** Alle Kategorien, die in den Rezepten vorkommen, mit Anzahl */
  kategorien: { name: string; anzahl: number }[];
}

const umschalten = <T,>(liste: T[], wert: T) => (liste.includes(wert) ? liste.filter((x) => x !== wert) : [...liste, wert]);

export default function FilterLeiste({ filter, setFilter, kategorien }: Props) {
  const [offen, setOffen] = useState(false);
  const grenzen = useSpeicher((s) => s.einstellungen.dauer);
  const anzahl = anzahlAktiverFilter(filter);

  const DAUER: { wert: DauerGruppe; text: string }[] = [
    { wert: "schnell", text: `schnell (bis ${grenzen.schnellBis} Min.)` },
    { wert: "mittel", text: `mittel (bis ${grenzen.mittelBis} Min.)` },
    { wert: "lang", text: `lang (über ${grenzen.mittelBis} Min.)` },
  ];

  // Kategorien nach Gruppen ordnen (Hauptzutat, Beilage, Art)
  const gruppen = KATEGORIE_GRUPPEN.map((g) => ({
    name: g.name,
    kategorien: kategorien.filter((k) => gruppeVon(k.name) === g.name),
  })).filter((g) => g.kategorien.length);

  const aktiveChips: { text: string; entfernen: () => void }[] = [
    ...filter.kategorien.map((k) => ({
      text: k,
      entfernen: () => setFilter({ kategorien: filter.kategorien.filter((x) => x !== k) }),
    })),
    ...filter.dauer.map((d) => ({ text: d, entfernen: () => setFilter({ dauer: filter.dauer.filter((x) => x !== d) }) })),
    ...(filter.nurFavoriten ? [{ text: "Favoriten", entfernen: () => setFilter({ nurFavoriten: false }) }] : []),
    ...(filter.nurNeue ? [{ text: "Neu", entfernen: () => setFilter({ nurNeue: false }) }] : []),
    ...(filter.nurVegetarisch ? [{ text: "vegetarisch", entfernen: () => setFilter({ nurVegetarisch: false }) }] : []),
  ];

  return (
    <div className={styles.leiste}>
      <div className={styles.suche}>
        <Search size={20} className={styles.sucheIcon} aria-hidden="true" />
        <input
          type="search"
          value={filter.suche}
          onChange={(e) => setFilter({ suche: e.target.value })}
          placeholder="Rezept oder Zutat suchen"
          aria-label="Rezept oder Zutat suchen"
          enterKeyHint="search"
        />
        {filter.suche && (
          <button type="button" className="knopf-rund" onClick={() => setFilter({ suche: "" })} aria-label="Suche leeren">
            <X size={20} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className={styles.zeile}>
        <button
          type="button"
          className="knopf"
          aria-expanded={offen}
          aria-controls="filter-bereich"
          onClick={() => setOffen(!offen)}
        >
          <SlidersHorizontal size={18} aria-hidden="true" />
          Filter
          {anzahl > 0 && <span className={styles.zahl}>{anzahl}</span>}
        </button>

        <label className={styles.sortierung}>
          <ArrowUpDown size={18} aria-hidden="true" />
          <span className="unsichtbar">Sortieren</span>
          <select value={filter.sortierung} onChange={(e) => setFilter({ sortierung: e.target.value as Sortierung })}>
            {SORTIERUNGEN.map((s) => (
              <option key={s.wert} value={s.wert}>
                {s.text}
              </option>
            ))}
          </select>
        </label>
      </div>

      {!offen && aktiveChips.length > 0 && (
        <div className={styles.aktiv}>
          {aktiveChips.map((c) => (
            <button key={c.text} type="button" className="chip" aria-pressed="true" onClick={c.entfernen} aria-label={`Filter ${c.text} entfernen`}>
              {c.text} <X size={16} aria-hidden="true" />
            </button>
          ))}
        </div>
      )}

      {offen && (
        <div id="filter-bereich" className={styles.bereich}>
          <fieldset>
            <legend>Schnellauswahl</legend>
            <div className={styles.chips}>
              <button
                type="button"
                className="chip"
                aria-pressed={filter.nurFavoriten}
                onClick={() => setFilter({ nurFavoriten: !filter.nurFavoriten })}
              >
                <Heart size={16} aria-hidden="true" /> Nur Favoriten
              </button>
              <button
                type="button"
                className="chip"
                aria-pressed={filter.nurNeue}
                onClick={() => setFilter({ nurNeue: !filter.nurNeue })}
              >
                <Sparkles size={16} aria-hidden="true" /> Nur neue zum Ausprobieren
              </button>
              <button
                type="button"
                className="chip"
                aria-pressed={filter.nurVegetarisch}
                onClick={() => setFilter({ nurVegetarisch: !filter.nurVegetarisch })}
              >
                <Leaf size={16} aria-hidden="true" /> Nur vegetarisch
              </button>
            </div>
          </fieldset>

          <fieldset>
            <legend>Dauer</legend>
            <div className={styles.chips}>
              {DAUER.map((d) => (
                <button
                  key={d.wert}
                  type="button"
                  className="chip"
                  aria-pressed={filter.dauer.includes(d.wert)}
                  onClick={() => setFilter({ dauer: umschalten(filter.dauer, d.wert) })}
                >
                  {d.text}
                </button>
              ))}
            </div>
          </fieldset>

          {gruppen.map((g) => (
            <fieldset key={g.name}>
              <legend>{g.name}</legend>
              <div className={styles.chips}>
                {g.kategorien.map((k) => (
                  <button
                    key={k.name}
                    type="button"
                    className="chip"
                    aria-pressed={filter.kategorien.includes(k.name)}
                    onClick={() => setFilter({ kategorien: umschalten(filter.kategorien, k.name) })}
                  >
                    {k.name} <span className={styles.anzahl}>{k.anzahl}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          ))}

          <p className={styles.erklaerung}>
            Mehrere Kategorien in einer Gruppe: eine davon reicht (Nudeln <em>oder</em> Reis). Aus verschiedenen Gruppen: alle
            müssen passen (Hähnchen <em>mit</em> Nudeln).
          </p>

          <div className={styles.knoepfe}>
            <button
              type="button"
              className="knopf knopf-flach"
              onClick={() => setFilter({ ...LEERER_FILTER, suche: filter.suche, sortierung: filter.sortierung })}
              disabled={anzahl === 0}
            >
              Zurücksetzen
            </button>
            <button type="button" className="knopf knopf-haupt" onClick={() => setOffen(false)}>
              Fertig
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
