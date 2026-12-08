import { NavLink } from "react-router";
import { LayoutGrid, List } from "lucide-react";
import styles from "./AnsichtUmschalter.module.css";

/** Umschalter oben auf der Rezeptseite: Liste aller Rezepte oder Kategorie-Kacheln. */
export default function AnsichtUmschalter() {
  const klasse = ({ isActive }: { isActive: boolean }) => (isActive ? `${styles.knopf} ${styles.aktiv}` : styles.knopf);
  return (
    <nav className={styles.umschalter} aria-label="Ansicht">
      <NavLink to="/" end className={klasse}>
        <List size={18} aria-hidden="true" /> Alle
      </NavLink>
      <NavLink to="/kategorien" className={klasse}>
        <LayoutGrid size={18} aria-hidden="true" /> Kategorien
      </NavLink>
    </nav>
  );
}
