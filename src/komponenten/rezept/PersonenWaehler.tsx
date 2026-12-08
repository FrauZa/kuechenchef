import { Minus, Plus } from "lucide-react";
import { FAKTOREN } from "../../daten/ziel";
import { PERSONEN_MAX, PERSONEN_MIN } from "../../daten/standardwerte";
import { formatiereZahl } from "../../logik/mengen";
import styles from "./rezept.module.css";

interface Props {
  art: "personen" | "faktor";
  ziel: number;
  setZiel: (ziel: number) => void;
}

/** Personenzahl mit + / – (1 bis 8) oder bei Brot die Menge in Blechen (½×, 1×, 2×). */
export default function PersonenWaehler({ art, ziel, setZiel }: Props) {
  if (art === "faktor") {
    return (
      <div className={styles.faktoren} role="group" aria-label="Menge">
        {FAKTOREN.map((f) => (
          <button key={f} type="button" className="chip" aria-pressed={ziel === f} onClick={() => setZiel(f)}>
            {formatiereZahl(f)}× Rezept
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className={styles.personen} role="group" aria-label="Personenzahl">
      <button
        type="button"
        className={styles.plusMinus}
        onClick={() => setZiel(ziel - 1)}
        disabled={ziel <= PERSONEN_MIN}
        aria-label="Eine Person weniger"
      >
        <Minus size={22} aria-hidden="true" />
      </button>
      <output className={styles.personenZahl} aria-live="polite">
        {ziel} {ziel === 1 ? "Person" : "Personen"}
      </output>
      <button
        type="button"
        className={styles.plusMinus}
        onClick={() => setZiel(ziel + 1)}
        disabled={ziel >= PERSONEN_MAX}
        aria-label="Eine Person mehr"
      >
        <Plus size={22} aria-hidden="true" />
      </button>
    </div>
  );
}
