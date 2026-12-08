import { Link, useParams } from "react-router";
import Ladezustand from "../komponenten/Ladezustand";
import ZurueckKnopf from "../komponenten/ZurueckKnopf";
import FavoritKnopf from "../komponenten/FavoritKnopf";
import DruckKnopf from "../komponenten/DruckKnopf";
import PersonenWaehler from "../komponenten/rezept/PersonenWaehler";
import ZutatenTabelle from "../komponenten/rezept/ZutatenTabelle";
import SchrittListe from "../komponenten/rezept/SchrittListe";
import Zusaetze from "../komponenten/rezept/Zusaetze";
import Notiz from "../komponenten/rezept/Notiz";
import { useZiel } from "../daten/ziel";
import { SAMMLUNGS_NAMEN, type Rezept, type SammlungsEintrag } from "../types/rezept";
import r from "../komponenten/rezept/rezept.module.css";
import styles from "./RezeptAnsicht.module.css";

/** Ein Salat, Dip oder eine Soße aus den Sammlungen (Übersicht: seiten/Sammlungen.tsx). */
export default function SammlungsEintragAnsicht() {
  const { id } = useParams();
  return (
    <section>
      <ZurueckKnopf ersatz="/sammlungen" />
      <Ladezustand>
        {(daten) => {
          const eintrag = daten.sammlungen.find((s) => s.id === id);
          if (!eintrag) return <p className="hinweis">Diesen Eintrag gibt es nicht (mehr).</p>;
          return <Inhalt eintrag={eintrag} rezepte={daten.rezepte} />;
        }}
      </Ladezustand>
    </section>
  );
}

function Inhalt({ eintrag, rezepte }: { eintrag: SammlungsEintrag; rezepte: Rezept[] }) {
  const [ziel, setZiel] = useZiel("personen");
  const gehoertZu = eintrag.gehoertZu.map((id) => rezepte.find((x) => x.id === id)).filter((x): x is Rezept => !!x);
  const passtAuch = eintrag.passtAuchZuRezepte.map((id) => rezepte.find((x) => x.id === id)).filter((x): x is Rezept => !!x);

  return (
    <article>
      <p className={styles.zeitDetail} style={{ marginTop: 8 }}>
        {SAMMLUNGS_NAMEN[eintrag.sammlung]}
        {eintrag.gruppe && ` · ${eintrag.gruppe}`}
      </p>
      <header className={styles.kopf}>
        <h1 className={styles.titel}>{eintrag.name}</h1>
        <div className={styles.kopfKnoepfe}>
          <DruckKnopf rund />
          <FavoritKnopf id={eintrag.id} titel={eintrag.name} />
        </div>
      </header>
      <Notiz id={eintrag.id} />
      {eintrag.salatsosse && (
        <p>
          <strong>Salatsoße:</strong> {eintrag.salatsosse}
        </p>
      )}

      {gehoertZu.length > 0 && (
        <p>
          <strong>Gehört zu:</strong>{" "}
          {gehoertZu.map((x, i) => (
            <span key={x.id}>
              {i > 0 && ", "}
              <Link to={`/rezept/${x.id}?p=${ziel}`}>{x.titel}</Link>
            </span>
          ))}
        </p>
      )}
      {eintrag.passtAuchZu && (
        <p className="leise">
          <strong>Passt auch gut zu:</strong> {eintrag.passtAuchZu}
          {passtAuch.length > 0 && (
            <>
              {" "}
              (
              {passtAuch.map((x, i) => (
                <span key={x.id}>
                  {i > 0 && ", "}
                  <Link to={`/rezept/${x.id}?p=${ziel}`}>Rezept {x.nummer}</Link>
                </span>
              ))}
              )
            </>
          )}
        </p>
      )}

      <section className={r.abschnitt}>
        <div className={styles.zutatenKopf}>
          <h2>Zutaten</h2>
          <div className="nicht-drucken">
            <PersonenWaehler art="personen" ziel={ziel} setZiel={setZiel} />
          </div>
          <span className="nur-drucken">für {ziel} {ziel === 1 ? "Person" : "Personen"}</span>
        </div>
        <ZutatenTabelle zutaten={eintrag.zutaten} basiszutaten={eintrag.basiszutaten} ziel={ziel} art="personen" />
      </section>

      <section className={r.abschnitt}>
        <h2>Zubereitung</h2>
        <SchrittListe schritte={eintrag.schritte} ziel={ziel} />
        <Zusaetze tipps={eintrag.tipps} hinweise={eintrag.hinweise} ziel={ziel} />
      </section>
    </article>
  );
}
