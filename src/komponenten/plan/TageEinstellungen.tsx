import { Minus, Plus } from "lucide-react";
import { WOCHENTAGE, type DauerGruppe, type PlanTag } from "../../types/persoenlich";
import { PERSONEN_MAX, PERSONEN_MIN } from "../../daten/standardwerte";
import { useSpeicher } from "../../daten/speicher";
import styles from "./plan.module.css";

interface Props {
  tage: PlanTag[];
  onAendern: (index: number, aenderung: Partial<PlanTag>) => void;
}

/** Welche Tage, wie viele Personen, welches Zeitlimit. */
export default function TageEinstellungen({ tage, onAendern }: Props) {
  const grenzen = useSpeicher((s) => s.einstellungen.dauer);
  const alleTage = (aenderung: (i: number) => Partial<PlanTag> | null) =>
    tage.forEach((_, i) => {
      const a = aenderung(i);
      if (a) onAendern(i, a);
    });

  return (
    <div className={styles.einstellungen}>
      <div className={styles.schnell}>
        <button type="button" className="chip" onClick={() => alleTage((i) => ({ zeitlimit: i < 5 ? "mittel" : null }))}>
          Mo–Fr bis mittel
        </button>
        <button type="button" className="chip" onClick={() => alleTage(() => ({ zeitlimit: null }))}>
          Kein Zeitlimit
        </button>
        <button type="button" className="chip" onClick={() => alleTage((i) => (tage[i].geplant ? null : { geplant: true }))}>
          Alle 7 Tage
        </button>
        <button
          type="button"
          className="chip"
          onClick={() =>
            alleTage((i) =>
              i < 5
                ? tage[i].geplant
                  ? null
                  : { geplant: true }
                : { geplant: false, rezeptId: null, beilageId: undefined, gesperrt: false },
            )
          }
        >
          Nur Mo–Fr
        </button>
      </div>

      <ul className={styles.einstellListe}>
        {tage.map((t, i) => (
          <li key={i} className={styles.einstellZeile}>
            <label className={styles.einstellTag}>
              <input
                type="checkbox"
                checked={t.geplant}
                onChange={(e) =>
                  onAendern(i, e.target.checked ? { geplant: true } : { geplant: false, rezeptId: null, beilageId: undefined, gesperrt: false })
                }
              />
              {WOCHENTAGE[i].slice(0, 2)}
            </label>

            <div className={styles.miniPersonen} role="group" aria-label={`Personen am ${WOCHENTAGE[i]}`}>
              <button
                type="button"
                onClick={() => onAendern(i, { personen: t.personen - 1 })}
                disabled={!t.geplant || t.personen <= PERSONEN_MIN}
                aria-label="Eine Person weniger"
              >
                <Minus size={16} aria-hidden="true" />
              </button>
              <span>{t.personen} P.</span>
              <button
                type="button"
                onClick={() => onAendern(i, { personen: t.personen + 1 })}
                disabled={!t.geplant || t.personen >= PERSONEN_MAX}
                aria-label="Eine Person mehr"
              >
                <Plus size={16} aria-hidden="true" />
              </button>
            </div>

            <select
              value={t.zeitlimit ?? ""}
              onChange={(e) => onAendern(i, { zeitlimit: (e.target.value || null) as DauerGruppe | null })}
              disabled={!t.geplant}
              aria-label={`Zeitlimit am ${WOCHENTAGE[i]}`}
            >
              <option value="">Zeit egal</option>
              <option value="schnell">schnell (≤ {grenzen.schnellBis} Min.)</option>
              <option value="mittel">bis mittel (≤ {grenzen.mittelBis} Min.)</option>
            </select>
          </li>
        ))}
      </ul>
    </div>
  );
}
