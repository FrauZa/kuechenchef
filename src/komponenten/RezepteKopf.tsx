import AnsichtUmschalter from "./AnsichtUmschalter";
import titelbild800 from "../assets/titelbild-800.webp";
import titelbild1400 from "../assets/titelbild-1400.webp";
import styles from "./RezepteKopf.module.css";

/** Kopf der Rezeptseiten („Alle“ und „Kategorien“): Titelbild mit Überschrift und Ansicht-Umschalter. */
export default function RezepteKopf() {
  return (
    <header className={styles.kopf}>
      <div className={styles.titelbild}>
        <img
          src={titelbild800}
          srcSet={`${titelbild800} 800w, ${titelbild1400} 1400w`}
          sizes="(min-width: 752px) 720px, 100vw"
          width={1400}
          height={764}
          alt=""
          decoding="async"
        />
        <h1>Rezepte</h1>
      </div>
      <AnsichtUmschalter />
    </header>
  );
}
