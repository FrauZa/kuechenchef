import { Link } from "react-router";
import { ChevronRight } from "lucide-react";
import { SAMMLUNGS_NAMEN, type SammlungsEintrag } from "../../types/rezept";
import styles from "./rezept.module.css";

interface Props {
  gehoertDazu: SammlungsEintrag[];
  passtAuch: SammlungsEintrag[];
  ziel: number;
}

function Eintrag({ e, ziel }: { e: SammlungsEintrag; ziel: number }) {
  return (
    <li>
      <Link to={`/sammlung/${e.id}?p=${ziel}`} className={styles.passtLink}>
        <span>
          <span className={styles.passtArt}>{SAMMLUNGS_NAMEN[e.sammlung]}</span>
          <span className={styles.passtName}>{e.name}</span>
        </span>
        <ChevronRight size={20} aria-hidden="true" />
      </Link>
    </li>
  );
}

/** „Passt dazu“: Salate, Dips und Soßen aus den Sammlungen. */
export default function PasstDazu({ gehoertDazu, passtAuch, ziel }: Props) {
  if (!gehoertDazu.length && !passtAuch.length) return null;
  return (
    <section className={styles.abschnitt}>
      <h2>Passt dazu</h2>
      {gehoertDazu.length > 0 && (
        <ul className={styles.passtListe}>
          {gehoertDazu.map((e) => (
            <Eintrag key={e.id} e={e} ziel={ziel} />
          ))}
        </ul>
      )}
      {passtAuch.length > 0 && (
        <>
          <p className={styles.passtUnter}>Passt auch gut:</p>
          <ul className={styles.passtListe}>
            {passtAuch.map((e) => (
              <Eintrag key={e.id} e={e} ziel={ziel} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
