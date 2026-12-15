import { Link, useParams } from "react-router";
import { ChefHat } from "lucide-react";
import Ladezustand from "../komponenten/Ladezustand";
import ZeitBadge from "../komponenten/ZeitBadge";
import FavoritKnopf from "../komponenten/FavoritKnopf";
import NeuKnopf from "../komponenten/NeuKnopf";
import DruckKnopf from "../komponenten/DruckKnopf";
import { formatiereZahl } from "../logik/mengen";
import ZurueckKnopf from "../komponenten/ZurueckKnopf";
import PersonenWaehler from "../komponenten/rezept/PersonenWaehler";
import ZutatenTabelle from "../komponenten/rezept/ZutatenTabelle";
import SchrittListe from "../komponenten/rezept/SchrittListe";
import Zusaetze from "../komponenten/rezept/Zusaetze";
import Bewertung from "../komponenten/rezept/Bewertung";
import PasstDazu from "../komponenten/rezept/PasstDazu";
import Notiz from "../komponenten/rezept/Notiz";
import { useZiel } from "../daten/ziel";
import type { Rezept, SammlungsEintrag } from "../types/rezept";
import r from "../komponenten/rezept/rezept.module.css";
import styles from "./RezeptAnsicht.module.css";

export default function RezeptAnsicht() {
  const { id } = useParams();
  return (
    <section>
      <ZurueckKnopf />
      <Ladezustand>
        {(daten) => {
          const rezept = daten.rezepte.find((x) => x.id === id);
          if (!rezept) return <p className="hinweis">Dieses Rezept gibt es nicht (mehr). Vielleicht wurde es beim letzten Import umbenannt.</p>;
          return <Inhalt rezept={rezept} sammlungen={daten.sammlungen} />;
        }}
      </Ladezustand>
    </section>
  );
}

/** "für 3 Personen" bzw. "1× Rezept" – für den Ausdruck */
function mengenFuer(art: Rezept["mengenArt"], ziel: number): string {
  return art === "faktor" ? `${formatiereZahl(ziel)}× Rezept` : `für ${ziel} ${ziel === 1 ? "Person" : "Personen"}`;
}

function Inhalt({ rezept, sammlungen }: { rezept: Rezept; sammlungen: SammlungsEintrag[] }) {
  const [ziel, setZiel] = useZiel(rezept.mengenArt);
  const finde = (ids: string[]) => ids.map((i) => sammlungen.find((s) => s.id === i)).filter((s): s is SammlungsEintrag => !!s);
  // Zusatztext zur Zeit, z. B. "(plus Auftauzeit für die Garnelen)" oder die Brot-Zeiten
  const zeitDetail = /\(|\+/.test(rezept.zeit.text) ? rezept.zeit.text : "";

  return (
    <article>
      {rezept.bild && <img src={rezept.bild} alt="" className={`${styles.foto} nicht-drucken`} decoding="async" />}
      <header className={styles.kopf}>
        <h1 className={styles.titel}>{rezept.titel}</h1>
        <div className={styles.kopfKnoepfe}>
          <DruckKnopf rund text="Rezept drucken" />
          <FavoritKnopf id={rezept.id} titel={rezept.titel} />
        </div>
      </header>

      <div className={styles.meta}>
        <ZeitBadge zeit={rezept.zeit} />
        {rezept.kategorien.map((k) => (
          <Link key={k} to={`/?kat=${encodeURIComponent(k)}`} className="chip chip-klein">
            {k}
          </Link>
        ))}
      </div>
      {zeitDetail && <p className={styles.zeitDetail}>{zeitDetail}</p>}

      <NeuKnopf id={rezept.id} titel={rezept.titel} art="text" />
      <div className="nicht-drucken">
        <Bewertung id={rezept.id} />
      </div>
      <Notiz id={rezept.id} />

      <Link to={`/rezept/${rezept.id}/kochen?p=${ziel}`} className={`knopf knopf-haupt ${styles.kochen} nicht-drucken`}>
        <ChefHat size={20} aria-hidden="true" /> Kochmodus starten
      </Link>

      <section className={r.abschnitt}>
        <div className={styles.zutatenKopf}>
          <h2>Zutaten</h2>
          <div className="nicht-drucken">
            <PersonenWaehler art={rezept.mengenArt} ziel={ziel} setZiel={setZiel} />
          </div>
          <span className="nur-drucken">{mengenFuer(rezept.mengenArt, ziel)}</span>
        </div>
        {rezept.mengenArt === "faktor" && rezept.mengenText && <p className="leise">{rezept.mengenText} (1× Rezept)</p>}
        <ZutatenTabelle zutaten={rezept.zutaten} basiszutaten={rezept.basiszutaten} ziel={ziel} art={rezept.mengenArt} />
      </section>

      <section className={r.abschnitt}>
        <h2>Zubereitung</h2>
        <SchrittListe schritte={rezept.schritte} ziel={ziel} />
        <Zusaetze tipps={rezept.tipps} hinweise={rezept.hinweise} ziel={ziel} />
      </section>

      <div className="nicht-drucken">
        <PasstDazu gehoertDazu={finde(rezept.passtDazu)} passtAuch={finde(rezept.passtAuchDazu)} ziel={ziel} />
      </div>
    </article>
  );
}
