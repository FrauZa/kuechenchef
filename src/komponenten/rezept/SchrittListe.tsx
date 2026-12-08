import { Lightbulb } from "lucide-react";
import type { Schritt } from "../../types/rezept";
import TextAnzeige from "./TextAnzeige";
import styles from "./rezept.module.css";

export default function SchrittListe({ schritte, ziel }: { schritte: Schritt[]; ziel: number }) {
  return (
    <ol className={styles.schritte}>
      {schritte.map((s) => (
        <li key={s.nr} className={styles.schritt}>
          <span className={styles.nummer} aria-hidden="true">
            {s.nr}
          </span>
          <div className={styles.schrittText}>
            {s.titel && <strong className={styles.schrittTitel}>{s.titel}</strong>}
            <p>
              <TextAnzeige teile={s.teile} ziel={ziel} />
            </p>
            {s.tipps.map((t, i) => (
              <p key={i} className={styles.tipp}>
                <Lightbulb size={16} aria-hidden="true" />
                <span>
                  <strong>Tipp:</strong> <TextAnzeige teile={t} ziel={ziel} />
                </span>
              </p>
            ))}
          </div>
        </li>
      ))}
    </ol>
  );
}
