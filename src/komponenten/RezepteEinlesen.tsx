import { useId, useState, type ChangeEvent } from "react";
import { FileUp, RefreshCw } from "lucide-react";
import { rezepteEinlesen } from "../daten/rezeptdaten";
import styles from "./RezepteEinlesen.module.css";

/**
 * Knopf „Rezepte-Datei auswählen“ / „Rezepte aktualisieren“ (nur Datenquelle „lokal“).
 *
 * Ein normales Datei-Feld (kein Ordner-Picker): funktioniert auf iPad (App „Dateien“, auch OneDrive)
 * und Android (Auswahlfenster, auch OneDrive/Google Drive). Ohne `accept`, weil manche
 * Android-Auswahlfenster .json-Dateien sonst ausgrauen – geprüft wird der Inhalt.
 */
export default function RezepteEinlesen({ art }: { art: "erstes-mal" | "aktualisieren" }) {
  const id = useId();
  const [laeuft, setLaeuft] = useState(false);
  const [meldung, setMeldung] = useState<{ ok: boolean; text: string } | null>(null);

  async function gewaehlt(e: ChangeEvent<HTMLInputElement>) {
    const datei = e.target.files?.[0];
    e.target.value = ""; // dieselbe Datei später erneut wählen können
    if (!datei) return;
    setLaeuft(true);
    setMeldung(null);
    try {
      const daten = await rezepteEinlesen(datei);
      setMeldung({ ok: true, text: `${daten.rezepte.length} Rezepte eingelesen.` });
    } catch (fehler) {
      setMeldung({ ok: false, text: fehler instanceof Error ? fehler.message : String(fehler) });
    } finally {
      setLaeuft(false);
    }
  }

  const erstesMal = art === "erstes-mal";
  const Symbol = erstesMal ? FileUp : RefreshCw;

  return (
    <div className={erstesMal ? styles.gross : styles.klein}>
      <label
        htmlFor={id}
        className={`knopf ${erstesMal ? `knopf-haupt ${styles.grosserKnopf}` : ""} ${laeuft ? styles.laeuft : ""}`}
        aria-disabled={laeuft}
      >
        <Symbol size={erstesMal ? 26 : 18} aria-hidden="true" />
        {laeuft ? "Wird eingelesen …" : erstesMal ? "Rezepte-Datei auswählen" : "Rezepte aktualisieren"}
      </label>
      <input id={id} type="file" className="unsichtbar" onChange={gewaehlt} disabled={laeuft} />
      {meldung && (
        <p className={meldung.ok ? styles.ok : "hinweis"} role="status">
          {meldung.text}
        </p>
      )}
    </div>
  );
}

/** Begrüßung, solange auf diesem Gerät noch keine Rezepte eingelesen wurden. */
export function ErstesEinlesen() {
  return (
    <div className={styles.willkommen}>
      <h1>Willkommen in der Küchenchef-App!</h1>
      <p>
        Wähle einmal die Datei <strong>rezepte.json</strong> aus. Danach merkt sich dieses Gerät alle Rezepte – auch ohne
        Internet.
      </p>
      <RezepteEinlesen art="erstes-mal" />
      <p className={styles.tipp}>
        Die Datei erstellst du am PC mit <code>npm run export</code>. Sie liegt dann in deinem OneDrive-Ordner „Rezepte“.
        <br />
        <strong>iPad:</strong> Im Auswahlfenster auf „Durchsuchen“ → „OneDrive“.{" "}
        <strong>Android:</strong> Im Auswahlfenster über das Menü ☰ „OneDrive“ wählen.
      </p>
    </div>
  );
}
