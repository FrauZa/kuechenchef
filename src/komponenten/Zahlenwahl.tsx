import { Minus, Plus } from "lucide-react";
import styles from "./Zahlenwahl.module.css";

interface Props {
  /** Beschriftung für Vorlesehilfen, z. B. "Mindestens vegetarisch" */
  label: string;
  wert: number;
  min: number;
  max: number;
  schritt?: number;
  /** Anzeige, z. B. (n) => `${n} Min.` */
  anzeige?: (wert: number) => string;
  onAendern: (wert: number) => void;
}

/** Zahl mit − und + verändern (große Tipp-Flächen statt Eingabefeld). */
export default function Zahlenwahl({ label, wert, min, max, schritt = 1, anzeige = String, onAendern }: Props) {
  return (
    <div className={styles.wahl} role="group" aria-label={label}>
      <button
        type="button"
        onClick={() => onAendern(Math.max(min, wert - schritt))}
        disabled={wert <= min}
        aria-label={`${label}: weniger`}
      >
        <Minus size={20} aria-hidden="true" />
      </button>
      <output aria-live="polite">{anzeige(wert)}</output>
      <button
        type="button"
        onClick={() => onAendern(Math.min(max, wert + schritt))}
        disabled={wert >= max}
        aria-label={`${label}: mehr`}
      >
        <Plus size={20} aria-hidden="true" />
      </button>
    </div>
  );
}
