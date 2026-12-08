import { Link, useSearchParams } from "react-router";
import { ChefHat, Heart, Search, X } from "lucide-react";
import Ladezustand from "../komponenten/Ladezustand";
import FavoritKnopf from "../komponenten/FavoritKnopf";
import PersonenWaehler from "../komponenten/rezept/PersonenWaehler";
import { useSpeicher } from "../daten/speicher";
import { useZiel } from "../daten/ziel";
import {
  filtereSammlungen,
  ordneSammlungen,
  SAMMLUNGS_REIHENFOLGE,
  type SammlungsFilter,
} from "../logik/sammlungen";
import { SAMMLUNGS_NAMEN, type Rezept, type SammlungsArt, type SammlungsEintrag } from "../types/rezept";
import styles from "./Sammlungen.module.css";

export default function Sammlungen() {
  return (
    <section>
      <h1>Sammlungen</h1>
      <Ladezustand>{(daten) => <Inhalt eintraege={daten.sammlungen} rezepte={daten.rezepte} />}</Ladezustand>
    </section>
  );
}

/** Filter steht in der Adresse (?s=dips&q=joghurt&fav=1), damit „Zurück“ ihn behält. */
function useSammlungsFilter() {
  const [params, setParams] = useSearchParams();
  const s = params.get("s");
  const filter: SammlungsFilter = {
    art: SAMMLUNGS_REIHENFOLGE.includes(s as SammlungsArt) ? (s as SammlungsArt) : "alle",
    suche: params.get("q") ?? "",
    nurFavoriten: params.get("fav") === "1",
  };
  const setFilter = (aenderung: Partial<SammlungsFilter>) => {
    const neu = { ...filter, ...aenderung };
    const p = new URLSearchParams(params);
    if (neu.art === "alle") p.delete("s");
    else p.set("s", neu.art);
    if (neu.suche) p.set("q", neu.suche);
    else p.delete("q");
    if (neu.nurFavoriten) p.set("fav", "1");
    else p.delete("fav");
    setParams(p, { replace: true });
  };
  return [filter, setFilter] as const;
}

function Inhalt({ eintraege, rezepte }: { eintraege: SammlungsEintrag[]; rezepte: Rezept[] }) {
  const [filter, setFilter] = useSammlungsFilter();
  const [ziel, setZiel] = useZiel("personen");
  const favoriten = useSpeicher((s) => s.favoriten);
  const nachId = new Map(rezepte.map((r) => [r.id, r]));

  const treffer = filtereSammlungen(eintraege, filter, nachId, favoriten);
  const abschnitte = ordneSammlungen(treffer);
  const anzahl = (art: SammlungsArt) => eintraege.filter((e) => e.sammlung === art).length;
  const filterAktiv = filter.suche || filter.art !== "alle" || filter.nurFavoriten;

  if (!eintraege.length) {
    return <p className="leise">Noch keine Sammlungen importiert. Sie kommen aus deinen Word-Dateien für Salate, Dips und Soßen.</p>;
  }

  return (
    <>
      <p className={styles.einleitung}>Salate, Dips und Soßen – zum Nachschlagen oder als Beilage im Wochenplan.</p>

      <div className={styles.suche}>
        <Search size={20} className={styles.sucheIcon} aria-hidden="true" />
        <input
          type="search"
          value={filter.suche}
          onChange={(e) => setFilter({ suche: e.target.value })}
          placeholder="Name, Zutat oder Gericht suchen"
          aria-label="In den Sammlungen suchen"
          enterKeyHint="search"
        />
        {filter.suche && (
          <button type="button" className="knopf-rund" onClick={() => setFilter({ suche: "" })} aria-label="Suche leeren">
            <X size={20} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className={styles.chips} role="group" aria-label="Sammlung wählen">
        <button type="button" className="chip" aria-pressed={filter.art === "alle"} onClick={() => setFilter({ art: "alle" })}>
          Alle {eintraege.length}
        </button>
        {SAMMLUNGS_REIHENFOLGE.map((art) => (
          <button key={art} type="button" className="chip" aria-pressed={filter.art === art} onClick={() => setFilter({ art })}>
            {SAMMLUNGS_NAMEN[art]} {anzahl(art)}
          </button>
        ))}
        <button
          type="button"
          className="chip"
          aria-pressed={filter.nurFavoriten}
          onClick={() => setFilter({ nurFavoriten: !filter.nurFavoriten })}
        >
          <Heart size={16} aria-hidden="true" /> Favoriten
        </button>
      </div>

      <div className={styles.personen}>
        <span>Mengen für</span>
        <PersonenWaehler art="personen" ziel={ziel} setZiel={setZiel} />
      </div>

      {treffer.length === 0 ? (
        <div className={styles.leer}>
          <p>
            {filter.nurFavoriten && !filter.suche
              ? "Du hast hier noch keine Favoriten. Tippe bei einem Eintrag aufs Herz, um ihn dir zu merken."
              : "Nichts gefunden."}
          </p>
          {filterAktiv && (
            <button type="button" className="knopf" onClick={() => setFilter({ art: "alle", suche: "", nurFavoriten: false })}>
              Suche und Filter zurücksetzen
            </button>
          )}
        </div>
      ) : (
        abschnitte.map((a) => (
          <section key={a.art} className={styles.abschnitt}>
            {filter.art === "alle" && <h2>{SAMMLUNGS_NAMEN[a.art]}</h2>}
            {a.gruppen.map((g) => (
              <div key={g.name ?? "-"}>
                {g.name && <h3 className={styles.gruppe}>{g.name}</h3>}
                <ul className={styles.liste}>
                  {g.eintraege.map((e) => (
                    <li key={e.id}>
                      <Karte eintrag={e} rezepte={nachId} ziel={ziel} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))
      )}
    </>
  );
}

function Karte({ eintrag, rezepte, ziel }: { eintrag: SammlungsEintrag; rezepte: Map<string, Rezept>; ziel: number }) {
  const gehoertZu = eintrag.gehoertZu.map((id) => rezepte.get(id)).filter((r): r is Rezept => !!r);

  return (
    <article className={styles.karte}>
      <Link to={`/sammlung/${eintrag.id}?p=${ziel}`} className={styles.link}>
        <h3 className={styles.titel}>{eintrag.name}</h3>
        {eintrag.salatsosse && <p className={styles.unter}>mit {eintrag.salatsosse}</p>}
        <p className={styles.unter}>
          {eintrag.zutaten.length} Zutaten
          {eintrag.passtAuchZuRezepte.length > 0 &&
            ` · passt auch zu ${eintrag.passtAuchZuRezepte.length} weiteren ${eintrag.passtAuchZuRezepte.length === 1 ? "Gericht" : "Gerichten"}`}
        </p>
      </Link>
      {gehoertZu.map((r) => (
        <Link key={r.id} to={`/rezept/${r.id}?p=${ziel}`} className={styles.gehoertZu}>
          <ChefHat size={16} aria-hidden="true" />
          <span>
            Gehört zu: <strong>{r.titel}</strong>
          </span>
        </Link>
      ))}
      <FavoritKnopf id={eintrag.id} titel={eintrag.name} className={styles.herz} />
    </article>
  );
}
