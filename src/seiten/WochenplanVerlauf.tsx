import { useNavigate } from "react-router";
import { Copy, Trash2 } from "lucide-react";
import Ladezustand from "../komponenten/Ladezustand";
import ZurueckKnopf from "../komponenten/ZurueckKnopf";
import { useSpeicher } from "../daten/speicher";
import { datumLang, leererPlan, plusTage, standardWocheAb } from "../daten/plan";
import { begruendung } from "../logik/wochenplan";
import { WOCHENTAGE, type Wochenplan } from "../types/persoenlich";
import type { Rezept } from "../types/rezept";
import styles from "./Wochenplan.module.css";

export default function WochenplanVerlauf() {
  return (
    <section>
      <ZurueckKnopf ersatz="/wochenplan" />
      <h1>Verlauf</h1>
      <Ladezustand>{(daten) => <Liste rezepte={daten.rezepte} />}</Ladezustand>
    </section>
  );
}

function Liste({ rezepte }: { rezepte: Rezept[] }) {
  const plaene = useSpeicher((s) => s.plaene);
  const aktuellerId = useSpeicher((s) => s.aktuellerPlanId);
  const hinzufuegen = useSpeicher((s) => s.planHinzufuegen);
  const loeschen = useSpeicher((s) => s.planLoeschen);
  const navigate = useNavigate();
  const titel = new Map(rezepte.map((r) => [r.id, r.titel]));

  if (!plaene.length) return <p className="leise">Noch keine Pläne gespeichert.</p>;

  /** Als neuen Plan für die kommende Woche übernehmen – mit denselben Gerichten. */
  const wiederverwenden = (p: Wochenplan) => {
    const aktuell = plaene.find((x) => x.id === aktuellerId);
    const naechste = aktuell ? plusTage(aktuell.wocheAb, 7) : standardWocheAb();
    const wocheAb = naechste > standardWocheAb() ? naechste : standardWocheAb();
    hinzufuegen(leererPlan(wocheAb, p.tage.map((t) => ({ ...t, gesperrt: false }))));
    navigate("/wochenplan");
  };

  return (
    <ul className={styles.verlauf}>
      {plaene.map((p) => (
        <li key={p.id} className={styles.verlaufKarte}>
          <h2>
            Woche ab {datumLang(p.wocheAb)}
            {p.id === aktuellerId && <span className={styles.aktuell}>aktuell</span>}
          </h2>
          <span className={styles.klein}>erstellt am {datumLang(p.erstelltAm)}</span>
          <ol>
            {p.tage.map((t, i) => {
              const gericht =
                t.geplant && t.rezeptId
                  ? (titel.get(t.rezeptId) ?? "(Rezept nicht mehr vorhanden)")
                  : t.geplant
                    ? t.eigenesGericht?.titel
                    : undefined;
              const extras = (t.extras ?? [])
                .map((e) => (e.rezeptId ? titel.get(e.rezeptId) : e.eigenes?.titel))
                .filter(Boolean)
                .join(", ");
              return gericht || extras ? (
                <li key={i}>
                  <span className={styles.verlaufTag}>{WOCHENTAGE[i].slice(0, 2)}</span>
                  {[gericht, extras && `🍰 ${extras}`].filter(Boolean).join(" · ")}
                </li>
              ) : null;
            })}
          </ol>
          <p className={styles.klein}>{begruendung(p.tage, rezepte)}</p>
          <div className={styles.knoepfe}>
            <button type="button" className="knopf" onClick={() => wiederverwenden(p)}>
              <Copy size={18} aria-hidden="true" /> Plan wiederverwenden
            </button>
            <button
              type="button"
              className="knopf knopf-flach"
              onClick={() => {
                if (window.confirm(`Plan „Woche ab ${datumLang(p.wocheAb)}“ wirklich löschen?`)) loeschen(p.id);
              }}
            >
              <Trash2 size={18} aria-hidden="true" /> Löschen
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
