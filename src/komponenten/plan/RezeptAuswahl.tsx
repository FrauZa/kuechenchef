import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { Rezept } from "../../types/rezept";
import type { DauerGruppe } from "../../types/persoenlich";
import { fuerSuche } from "../../logik/filter";
import { dauerGruppe, passtZuZeitlimit } from "../../logik/dauer";
import { planbar } from "../../logik/wochenplan";
import { useSpeicher } from "../../daten/speicher";
import { WOCHENTAGE } from "../../types/persoenlich";
import ZeitBadge from "../ZeitBadge";
import styles from "./plan.module.css";

interface Props {
  rezepte: Rezept[];
  zeitlimit: DauerGruppe | null;
  /** Rezept-ID → Index des Tages, an dem es schon im Plan steht */
  imPlan: Map<string, number>;
  onWaehlen: (id: string) => void;
}

/** „Selbst auswählen“: Liste mit Suche und optional nur Rezepte im Zeitlimit des Tages. */
export default function RezeptAuswahl({ rezepte, zeitlimit, imPlan, onWaehlen }: Props) {
  const [suche, setSuche] = useState("");
  const [nurImLimit, setNurImLimit] = useState(zeitlimit !== null);
  const [nurFavoriten, setNurFavoriten] = useState(false);
  const grenzen = useSpeicher((s) => s.einstellungen.dauer);
  const favoriten = useSpeicher((s) => s.favoriten);

  const liste = useMemo(() => {
    const woerter = fuerSuche(suche).split(/\s+/).filter(Boolean);
    return rezepte
      .filter(planbar)
      .filter((r) => !nurImLimit || passtZuZeitlimit(dauerGruppe(r.zeit.minuten, grenzen), zeitlimit))
      .filter((r) => !nurFavoriten || favoriten.includes(r.id))
      .filter((r) => {
        const text = fuerSuche([r.titel, ...r.kategorien, ...r.zutaten.map((z) => z.name)].join(" "));
        return woerter.every((w) => text.includes(w));
      })
      .sort((a, b) => a.titel.localeCompare(b.titel, "de"));
  }, [rezepte, suche, nurImLimit, nurFavoriten, zeitlimit, grenzen, favoriten]);

  return (
    <>
      <label className={styles.suche}>
        <Search size={20} aria-hidden="true" />
        <span className="unsichtbar">Suchen</span>
        <input type="search" value={suche} onChange={(e) => setSuche(e.target.value)} placeholder="Rezept, Zutat oder Kategorie" />
      </label>
      <div className={styles.chips}>
        {zeitlimit && (
          <button type="button" className="chip" aria-pressed={nurImLimit} onClick={() => setNurImLimit(!nurImLimit)}>
            Nur {zeitlimit === "schnell" ? "schnelle" : "schnelle & mittlere"}
          </button>
        )}
        <button type="button" className="chip" aria-pressed={nurFavoriten} onClick={() => setNurFavoriten(!nurFavoriten)}>
          Nur Favoriten
        </button>
      </div>
      <ul className={styles.auswahlListe}>
        {liste.map((r) => (
          <li key={r.id}>
            <button type="button" className={styles.auswahlZeile} onClick={() => onWaehlen(r.id)}>
              <span className={styles.auswahlTitel}>{r.titel}</span>
              <span className={styles.auswahlMeta}>
                <ZeitBadge zeit={r.zeit} />
                {imPlan.has(r.id) && <span className={styles.schonDa}>schon am {WOCHENTAGE[imPlan.get(r.id)!]}</span>}
              </span>
            </button>
          </li>
        ))}
        {!liste.length && <li className="leise">Nichts gefunden.</li>}
      </ul>
    </>
  );
}
