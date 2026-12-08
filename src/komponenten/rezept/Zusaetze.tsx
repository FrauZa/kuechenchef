import { Info, Lightbulb } from "lucide-react";
import type { Text } from "../../types/rezept";
import TextAnzeige from "./TextAnzeige";
import styles from "./rezept.module.css";

/** Tipps und Hinweise am Ende – dezent dargestellt. */
export default function Zusaetze({ tipps, hinweise, ziel }: { tipps: Text[]; hinweise: Text[]; ziel: number }) {
  if (!tipps.length && !hinweise.length) return null;
  return (
    <div className={styles.zusaetze}>
      {tipps.map((t, i) => (
        <p key={`t${i}`} className={styles.tipp}>
          <Lightbulb size={16} aria-hidden="true" />
          <span>
            <strong>Tipp:</strong> <TextAnzeige teile={t} ziel={ziel} />
          </span>
        </p>
      ))}
      {hinweise.map((h, i) => (
        <p key={`h${i}`} className={styles.hinweisZeile}>
          <Info size={16} aria-hidden="true" />
          <span>
            <TextAnzeige teile={h} ziel={ziel} />
          </span>
        </p>
      ))}
    </div>
  );
}
