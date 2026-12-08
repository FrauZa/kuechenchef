import type { Zutat } from "../../types/rezept";
import { berechneMenge, formatiereZahl } from "../../logik/mengen";
import styles from "./rezept.module.css";

interface Props {
  zutaten: Zutat[];
  basiszutaten: string[];
  ziel: number;
  art: "personen" | "faktor";
  /** Große Schrift für den Kochmodus */
  gross?: boolean;
}

export default function ZutatenTabelle({ zutaten, basiszutaten, ziel, art, gross }: Props) {
  const zeilen = zutaten.map((z) => ({ name: z.name, menge: berechneMenge(z.mengen, ziel) }));
  const umgerechnet = zeilen.some((z) => z.menge.umgerechnet);

  let erklaerung = "";
  if (umgerechnet) {
    erklaerung =
      art === "faktor"
        ? `Mengen für ${formatiereZahl(ziel)}× aus dem Grundrezept umgerechnet und gerundet.`
        : `Mengen für ${ziel} ${ziel === 1 ? "Person" : "Personen"} aus den Angaben für ${ziel < 2 ? 2 : 4} Personen umgerechnet und gerundet.`;
  }

  return (
    <div className={gross ? styles.gross : undefined}>
      {zeilen.length > 0 ? (
        <table className={styles.zutaten}>
          <tbody>
            {zeilen.map((z, i) => (
              <tr key={i}>
                <td>{z.name}</td>
                <td className={z.menge.fehlt ? styles.fehlt : styles.menge}>{z.menge.fehlt ? "Menge fehlt" : z.menge.text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="leise">Keine Zutaten angegeben.</p>
      )}

      {erklaerung && <p className={styles.erklaerung}>{erklaerung}</p>}

      {basiszutaten.length > 0 && (
        <p className={styles.basis}>
          <strong>Hast du im Haus:</strong> {basiszutaten.join(", ")}
        </p>
      )}
    </div>
  );
}
