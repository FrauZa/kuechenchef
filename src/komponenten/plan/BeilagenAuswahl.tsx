import { useState } from "react";
import { Search } from "lucide-react";
import { SAMMLUNGS_NAMEN, type Rezept, type SammlungsEintrag } from "../../types/rezept";
import { fuerSuche } from "../../logik/filter";
import styles from "./plan.module.css";

interface Props {
  rezept: Rezept | undefined;
  sammlungen: SammlungsEintrag[];
  onWaehlen: (id: string) => void;
}

/** Salat oder Dip zum Gericht dazulegen – passende zuerst. */
export default function BeilagenAuswahl({ rezept, sammlungen, onWaehlen }: Props) {
  const [suche, setSuche] = useState("");
  const woerter = fuerSuche(suche).split(/\s+/).filter(Boolean);
  const passtZurSuche = (e: SammlungsEintrag) => {
    const text = fuerSuche([e.name, e.salatsosse ?? "", ...e.zutaten.map((z) => z.name)].join(" "));
    return woerter.every((w) => text.includes(w));
  };

  const salateUndDips = sammlungen.filter((e) => e.sammlung === "salate" || e.sammlung === "dips");
  const passendeIds = new Set([...(rezept?.passtDazu ?? []), ...(rezept?.passtAuchDazu ?? [])]);
  const passende = salateUndDips.filter((e) => passendeIds.has(e.id) && passtZurSuche(e));
  const andere = (art: "salate" | "dips") =>
    salateUndDips.filter((e) => e.sammlung === art && !passendeIds.has(e.id) && passtZurSuche(e));

  const gruppe = (titel: string, liste: SammlungsEintrag[]) =>
    liste.length > 0 && (
      <>
        <h3 className={styles.auswahlGruppe}>{titel}</h3>
        <ul className={styles.auswahlListe}>
          {liste.map((e) => (
            <li key={e.id}>
              <button type="button" className={styles.auswahlZeile} onClick={() => onWaehlen(e.id)}>
                <span className={styles.auswahlTitel}>{e.name}</span>
                <span className={styles.auswahlMeta}>
                  <span className="leise">{SAMMLUNGS_NAMEN[e.sammlung]}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </>
    );

  return (
    <>
      <label className={styles.suche}>
        <Search size={20} aria-hidden="true" />
        <span className="unsichtbar">Suchen</span>
        <input type="search" value={suche} onChange={(e) => setSuche(e.target.value)} placeholder="Salat oder Dip suchen" />
      </label>
      {gruppe("Passt zu diesem Gericht", passende)}
      {gruppe("Weitere Salate", andere("salate"))}
      {gruppe("Weitere Dips", andere("dips"))}
    </>
  );
}
