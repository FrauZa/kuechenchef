import { Link } from "react-router";
import { Clock, Leaf, Star } from "lucide-react";
import type { Rezept } from "../types/rezept";
import { useSpeicher } from "../daten/speicher";
import { dauerGruppe } from "../logik/dauer";
import { kategorieIcon } from "./kategorieIcon";
import FavoritKnopf from "./FavoritKnopf";
import NeuKnopf from "./NeuKnopf";
import styles from "./GrosseRezeptKarte.module.css";

/**
 * Große Karte für das Tablet (Tablet-Version): Bild, großer Titel, wenige klare Angaben.
 * Die ganze Karte ist eine Tippfläche – auch für Kinder gut zu treffen.
 * Ohne Foto erscheint das Symbol der Kategorie auf farbigem Grund.
 */
export default function GrosseRezeptKarte({ rezept }: { rezept: Rezept }) {
  const bewertung = useSpeicher((s) => s.bewertungen[rezept.id]);
  const istNeu = useSpeicher((s) => s.ausprobieren.includes(rezept.id));
  const grenzen = useSpeicher((s) => s.einstellungen.dauer);
  const gruppe = dauerGruppe(rezept.zeit.minuten, grenzen);
  const Symbol = kategorieIcon(rezept.kategorien[0] ?? "");

  return (
    <article className={`${styles.karte} ${istNeu ? styles.neu : ""}`}>
      <Link to={`/rezept/${rezept.id}`} className={styles.link}>
        <div className={styles.bild}>
          {rezept.bild ? (
            <img src={rezept.bild} alt="" loading="lazy" decoding="async" />
          ) : (
            <Symbol className={styles.symbol} size={72} strokeWidth={1.5} aria-hidden="true" />
          )}
        </div>
        <div className={styles.text}>
          <h2 className={styles.titel}>{rezept.titel}</h2>
          <div className={styles.meta}>
            {rezept.zeit.minuten != null && (
              <span className={`zeit zeit-${gruppe ?? "unbekannt"} ${styles.zeit}`}>
                <Clock size={18} aria-hidden="true" /> {rezept.zeit.minuten} Min.
              </span>
            )}
            {rezept.vegetarisch && (
              <span className={styles.veggie}>
                <Leaf size={18} aria-hidden="true" /> vegetarisch
              </span>
            )}
            {bewertung && (
              <span className={styles.sterne} aria-label={`${bewertung} von 5 Sternen`}>
                <Star size={18} fill="currentColor" aria-hidden="true" /> {bewertung}
              </span>
            )}
          </div>
        </div>
      </Link>
      <NeuKnopf id={rezept.id} titel={rezept.titel} art="schild" className={styles.neuKnopf} />
      <FavoritKnopf id={rezept.id} titel={rezept.titel} className={styles.herz} />
    </article>
  );
}
