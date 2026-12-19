import { useMemo, useState } from "react";
import { NotebookPen, Search } from "lucide-react";
import type { Rezept } from "../../types/rezept";
import type { EigenesGericht } from "../../types/persoenlich";
import { fuerSuche } from "../../logik/filter";
import ZeitBadge from "../ZeitBadge";
import EigenesGerichtFormular from "./EigenesGerichtFormular";
import styles from "./plan.module.css";

interface Props {
  rezepte: Rezept[];
  onRezept: (rezept: Rezept) => void;
  onEigenes: (eintrag: EigenesGericht) => void;
}

/** Selbst eingetragenes Extra: Beschriftung und Beispiele für das Formular. */
export const EXTRA_FORMULAR = {
  bezeichnung: "Was wird gebacken oder zubereitet?",
  titelBeispiel: "z. B. Käsekuchen, Schwarzwälder Torte, Mousse au Chocolat",
  zutatenBeispiel: "250 g Mehl\n200 g Zucker\n4 Eier\n500 g Quark",
} as const;

/**
 * Backen & Dessert für einen Tag: Rezepte aus „Brot & Backen“ – bei einer Suche auch alle anderen –
 * oder selbst eintragen (Torte, Dessert … mit Zutaten für die Einkaufsliste).
 */
export default function ExtraAuswahl({ rezepte, onRezept, onEigenes }: Props) {
  const [suche, setSuche] = useState("");
  const [eigenes, setEigenes] = useState(false);

  const { backen, andere } = useMemo(() => {
    const woerter = fuerSuche(suche).split(/\s+/).filter(Boolean);
    const treffer = rezepte
      .filter((r) => {
        const text = fuerSuche([r.titel, ...r.kategorien, ...r.zutaten.map((z) => z.name)].join(" "));
        return woerter.every((w) => text.includes(w));
      })
      .sort((a, b) => a.titel.localeCompare(b.titel, "de"));
    return {
      backen: treffer.filter((r) => r.backen),
      andere: woerter.length ? treffer.filter((r) => !r.backen) : [],
    };
  }, [rezepte, suche]);

  if (eigenes) return <EigenesGerichtFormular onSpeichern={onEigenes} {...EXTRA_FORMULAR} />;

  const gruppe = (titel: string, liste: Rezept[]) =>
    liste.length > 0 && (
      <>
        <h3 className={styles.auswahlGruppe}>{titel}</h3>
        <ul className={styles.auswahlListe}>
          {liste.map((r) => (
            <li key={r.id}>
              <button type="button" className={styles.auswahlZeile} onClick={() => onRezept(r)}>
                <span className={styles.auswahlTitel}>{r.titel}</span>
                <span className={styles.auswahlMeta}>
                  <ZeitBadge zeit={r.zeit} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      </>
    );

  return (
    <>
      <button type="button" className={`knopf knopf-flach ${styles.eigenesKnopf}`} onClick={() => setEigenes(true)}>
        <NotebookPen size={18} aria-hidden="true" /> Selbst eintragen – z. B. Torte oder Dessert
      </button>
      <label className={styles.suche}>
        <Search size={20} aria-hidden="true" />
        <span className="unsichtbar">Suchen</span>
        <input type="search" value={suche} onChange={(e) => setSuche(e.target.value)} placeholder="Rezept oder Zutat suchen" />
      </label>
      {gruppe("Brot & Backen", backen)}
      {gruppe("Weitere Rezepte", andere)}
      {!backen.length && !andere.length && (
        <p className="leise">
          {suche.trim() ? "Nichts gefunden." : "Keine Back-Rezepte vorhanden."} Du kannst oben selbst etwas eintragen.
        </p>
      )}
    </>
  );
}
