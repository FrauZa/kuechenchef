import { Link } from "react-router";
import { Heart, Timer } from "lucide-react";
import Ladezustand from "../komponenten/Ladezustand";
import { kategorieIcon } from "../komponenten/kategorieIcon";
import RezepteKopf from "../komponenten/RezepteKopf";
import { kategorienMitAnzahl } from "../daten/kategorien";
import { useSpeicher } from "../daten/speicher";
import { dauerGruppe } from "../logik/dauer";
import { filterZuUrl } from "../daten/filterUrl";
import { gruppeVon, KATEGORIE_GRUPPEN, LEERER_FILTER, type RezeptFilter } from "../logik/filter";
import type { Rezept } from "../types/rezept";
import styles from "./Kategorien.module.css";

const link = (f: Partial<RezeptFilter>) => `/?${filterZuUrl({ ...LEERER_FILTER, ...f })}`;

export default function Kategorien() {
  return (
    <section>
      <RezepteKopf />
      <Ladezustand>{(daten) => <Kacheln rezepte={daten.rezepte} />}</Ladezustand>
    </section>
  );
}

function Kacheln({ rezepte }: { rezepte: Rezept[] }) {
  const favoriten = useSpeicher((s) => s.favoriten);
  const grenzen = useSpeicher((s) => s.einstellungen.dauer);
  const schnelle = rezepte.filter((r) => dauerGruppe(r.zeit.minuten, grenzen) === "schnell").length;
  const kategorien = kategorienMitAnzahl(rezepte);

  return (
    <>
      <h2 className={styles.ueberschrift}>Schnellzugriff</h2>
      <ul className={styles.raster}>
        <li>
          <Link to={link({ nurFavoriten: true })} className={styles.kachel}>
            <Heart size={28} className={styles.icon} aria-hidden="true" />
            <span className={styles.name}>Favoriten</span>
            <span className={styles.anzahl}>{favoriten.length === 1 ? "1 Rezept" : `${favoriten.length} Rezepte`}</span>
          </Link>
        </li>
        <li>
          <Link to={link({ dauer: ["schnell"], sortierung: "dauer-auf" })} className={styles.kachel}>
            <Timer size={28} className={styles.icon} aria-hidden="true" />
            <span className={styles.name}>Schnell</span>
            <span className={styles.anzahl}>
              {schnelle === 1 ? "1 Rezept" : `${schnelle} Rezepte`} · bis {grenzen.schnellBis} Min.
            </span>
          </Link>
        </li>
      </ul>

      {KATEGORIE_GRUPPEN.map((g) => {
        const liste = kategorien.filter((k) => gruppeVon(k.name) === g.name);
        if (!liste.length) return null;
        return (
          <div key={g.name}>
            <h2 className={styles.ueberschrift}>{g.name}</h2>
            <ul className={styles.raster}>
              {liste.map((k) => {
                const Icon = kategorieIcon(k.name);
                return (
                  <li key={k.name}>
                    <Link to={link({ kategorien: [k.name] })} className={styles.kachel}>
                      <Icon size={28} className={styles.icon} aria-hidden="true" />
                      <span className={styles.name}>{k.name}</span>
                      <span className={styles.anzahl}>{k.anzahl === 1 ? "1 Rezept" : `${k.anzahl} Rezepte`}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </>
  );
}
