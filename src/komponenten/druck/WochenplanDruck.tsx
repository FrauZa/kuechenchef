import { datumLang, tagesDatum } from "../../daten/plan";
import { begruendung } from "../../logik/wochenplan";
import type { BerechneteListe, Posten } from "../../logik/einkauf";
import { WOCHENTAGE, type Wochenplan } from "../../types/persoenlich";
import type { Rezept, SammlungsEintrag } from "../../types/rezept";
import EinkaufsDruck from "./EinkaufsDruck";
import styles from "./druck.module.css";

interface Props {
  plan: Wochenplan;
  rezepte: Rezept[];
  sammlungen: SammlungsEintrag[];
  /** Einkaufsliste als Seite 2 (oder null) */
  einkauf: { liste: BerechneteListe; erledigt: (p: Posten) => boolean } | null;
}

const zeitText = (r: Rezept) => (r.zeit.minuten ? `${r.zeit.minuten} Min.` : r.zeit.text || "–");

/** Wochenplan als A4-Tabelle (nur beim Drucken sichtbar), optional mit Einkaufsliste auf Seite 2. */
export default function WochenplanDruck({ plan, rezepte, sammlungen, einkauf }: Props) {
  const rezeptNachId = new Map(rezepte.map((r) => [r.id, r]));
  const beilageNachId = new Map(sammlungen.map((s) => [s.id, s]));
  const woche = `Woche ab ${datumLang(plan.wocheAb)}`;

  return (
    <div className="nur-drucken">
      <h1>Wochenplan</h1>
      <p className={styles.unterzeile}>{woche}</p>
      <table className={styles.tabelle}>
        <thead>
          <tr>
            <th>Tag</th>
            <th>Gericht</th>
            <th className={styles.zahl}>Zeit</th>
            <th className={styles.zahl}>Personen</th>
          </tr>
        </thead>
        <tbody>
          {plan.tage.map((t, i) => {
            const r = t.geplant && t.rezeptId ? rezeptNachId.get(t.rezeptId) : undefined;
            const titel = r?.titel ?? (t.geplant ? t.eigenesGericht?.titel : undefined);
            const beilage = titel && t.beilageId ? beilageNachId.get(t.beilageId) : undefined;
            const extras = (t.extras ?? [])
              .map((e) => (e.rezeptId ? rezeptNachId.get(e.rezeptId)?.titel : e.eigenes?.titel))
              .filter(Boolean)
              .join(", ");
            return (
              <tr key={i} className={titel ? undefined : styles.frei}>
                <td>
                  <strong>{WOCHENTAGE[i]}</strong>
                  <br />
                  {tagesDatum(plan.wocheAb, i)}
                </td>
                <td>
                  {titel ? (
                    <>
                      <span className={styles.gericht}>{titel}</span>
                      {beilage && <span className={styles.beilage}>+ {beilage.name}</span>}
                    </>
                  ) : t.geplant ? (
                    "noch offen"
                  ) : (
                    "–"
                  )}
                  {extras && <span className={styles.beilage}>Backen &amp; Dessert: {extras}</span>}
                </td>
                <td className={styles.zahl}>{r ? zeitText(r) : titel ? "–" : ""}</td>
                <td className={styles.zahl}>{titel ? t.personen : ""}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className={styles.fuss}>{begruendung(plan.tage, rezepte)}</p>

      {einkauf && (
        <div className={styles.neueSeite}>
          <EinkaufsDruck titel="Einkaufsliste" unterzeile={woche} liste={einkauf.liste} erledigt={einkauf.erledigt} />
        </div>
      )}
    </div>
  );
}
