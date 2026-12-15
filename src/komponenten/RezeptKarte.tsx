import { Link } from "react-router";
import { Leaf, NotebookPen, Star } from "lucide-react";
import type { Rezept } from "../types/rezept";
import { useSpeicher } from "../daten/speicher";
import ZeitBadge from "./ZeitBadge";
import FavoritKnopf from "./FavoritKnopf";
import NeuKnopf from "./NeuKnopf";
import styles from "./RezeptKarte.module.css";

export default function RezeptKarte({ rezept }: { rezept: Rezept }) {
  const bewertung = useSpeicher((s) => s.bewertungen[rezept.id]);
  const istNeu = useSpeicher((s) => s.ausprobieren.includes(rezept.id));
  const hatNotiz = useSpeicher((s) => rezept.id in s.notizen);

  return (
    <article className={`${styles.karte} ${istNeu ? styles.neu : ""}`}>
      <Link to={`/rezept/${rezept.id}`} className={styles.link}>
        <h2 className={styles.titel}>{rezept.titel}</h2>
        <div className={styles.meta}>
          <ZeitBadge zeit={rezept.zeit} />
          {rezept.vegetarisch && (
            <span className={styles.veggie}>
              <Leaf size={14} aria-hidden="true" /> vegetarisch
            </span>
          )}
          {bewertung && (
            <span className={styles.sterne} aria-label={`${bewertung} von 5 Sternen`}>
              <Star size={14} fill="currentColor" aria-hidden="true" /> {bewertung}
            </span>
          )}
          {hatNotiz && (
            <span className={styles.notiz} title="Mit eigener Notiz">
              <NotebookPen size={14} aria-hidden="true" />
              <span className="unsichtbar">Mit eigener Notiz</span>
            </span>
          )}
        </div>
        <div className={styles.chips}>
          {rezept.kategorien.map((k) => (
            <span key={k} className="chip chip-klein">
              {k}
            </span>
          ))}
        </div>
      </Link>
      <div className={styles.knoepfe}>
        <NeuKnopf id={rezept.id} titel={rezept.titel} art="rund" />
        <FavoritKnopf id={rezept.id} titel={rezept.titel} />
      </div>
    </article>
  );
}
