import type { Text } from "../../types/rezept";
import { berechneMenge } from "../../logik/mengen";

/**
 * Zeigt einen Text aus Teilen an:
 * - Mengen wie "1 EL [1,5 EL | 2 EL]" passend zur Personenzahl, hervorgehoben
 * - Basiszutaten (im Word-Rezept mit *) ohne Sternchen, dezent markiert
 * Zeilenumbrüche bleiben erhalten (CSS white-space: pre-line am Elternelement).
 */
export default function TextAnzeige({ teile, ziel }: { teile: Text; ziel: number }) {
  return (
    <>
      {teile.map((t, i) => {
        if (t.art === "text") return <span key={i}>{t.text}</span>;
        if (t.art === "basis") {
          return (
            <span key={i} className="basis" title="Hast du im Haus">
              {t.text}
            </span>
          );
        }
        const m = berechneMenge(t.mengen, ziel);
        return (
          <mark key={i} className="menge">
            {m.fehlt ? "Menge fehlt" : m.text}
          </mark>
        );
      })}
    </>
  );
}
