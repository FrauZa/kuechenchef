import type { BerechneteListe, Posten } from "../../logik/einkauf";
import styles from "./druck.module.css";

interface Props {
  titel: string;
  unterzeile: string;
  liste: BerechneteListe;
  erledigt: (p: Posten) => boolean;
}

/** Einkaufsliste für Papier: nur offene Einträge, Kästchen zum Abhaken mit dem Stift, zwei Spalten. */
export default function EinkaufsDruck({ titel, unterzeile, liste, erledigt }: Props) {
  const gruppen = liste.gruppen
    .map((g) => ({ ...g, posten: g.posten.filter((p) => !erledigt(p)) }))
    .filter((g) => g.posten.length > 0);
  const vorrat = liste.vorrat.filter((p) => !erledigt(p));

  return (
    <div className={styles.einkauf}>
      <h1>{titel}</h1>
      <p className={styles.unterzeile}>{unterzeile}</p>
      {gruppen.length === 0 && <p>Alles erledigt – nichts mehr zu kaufen.</p>}
      <div className={styles.spalten}>
        {gruppen.map((g) => (
          <section key={g.name} className={styles.gruppe}>
            <h2>{g.name}</h2>
            <ul>
              {g.posten.map((p) => (
                <li key={p.schluessel}>
                  <span className={styles.kaestchen} aria-hidden="true" />
                  <span className={styles.name}>{p.name}</span>
                  {p.mengenText && <span className={styles.menge}>{p.mengenText}</span>}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {vorrat.length > 0 && (
        <p className={styles.vorrat}>
          <strong>Vorrat prüfen:</strong> {vorrat.map((p) => p.name).join(", ")}
        </p>
      )}
    </div>
  );
}
