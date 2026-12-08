import { Star } from "lucide-react";
import { useSpeicher } from "../../daten/speicher";
import type { Bewertung as Wert } from "../../types/persoenlich";
import styles from "./rezept.module.css";

/** 1–5 Sterne. Ein Tipp auf den aktuell gewählten Stern entfernt die Bewertung wieder. */
export default function Bewertung({ id }: { id: string }) {
  const aktuell = useSpeicher((s) => s.bewertungen[id] ?? 0);
  const bewerten = useSpeicher((s) => s.bewerten);

  return (
    <div className={styles.bewertung} role="group" aria-label="Deine Bewertung">
      {([1, 2, 3, 4, 5] as Wert[]).map((n) => (
        <button
          key={n}
          type="button"
          className={styles.stern}
          aria-pressed={aktuell === n}
          aria-label={aktuell === n ? `Bewertung ${n} Sterne entfernen` : `Mit ${n} ${n === 1 ? "Stern" : "Sternen"} bewerten`}
          onClick={() => bewerten(id, aktuell === n ? null : n)}
        >
          <Star size={28} fill={n <= aktuell ? "currentColor" : "none"} aria-hidden="true" />
        </button>
      ))}
      <span className={styles.bewertungText}>{aktuell ? `${aktuell} von 5` : "Noch nicht bewertet"}</span>
    </div>
  );
}
