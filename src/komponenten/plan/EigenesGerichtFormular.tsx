import { useState, type FormEvent } from "react";
import { Check } from "lucide-react";
import type { EigenesGericht } from "../../types/persoenlich";
import { bereinigeEigenesGericht, MAX_EIGENER_TEXT } from "../../daten/sicherung";
import styles from "./plan.module.css";

interface Props {
  /** Bisheriges eigenes Gericht des Tages (zum Bearbeiten) */
  gericht?: EigenesGericht;
  onSpeichern: (gericht: EigenesGericht) => void;
  /** Beschriftung und Beispiele (Standard: Hauptgericht) */
  bezeichnung?: string;
  titelBeispiel?: string;
  zutatenBeispiel?: string;
}

/** Gericht eintragen, das nicht in den Rezepten steht – optional mit Zutaten für die Einkaufsliste. */
export default function EigenesGerichtFormular({
  gericht,
  onSpeichern,
  bezeichnung = "Gericht",
  titelBeispiel = "z. B. Omas Gulasch, Pizza bestellen, Reste",
  zutatenBeispiel = "500 g Rindergulasch\n2 Zwiebeln\n1 Becher Schmand",
}: Props) {
  const [titel, setTitel] = useState(gericht?.titel ?? "");
  const [zutaten, setZutaten] = useState(gericht?.zutaten.join("\n") ?? "");

  const speichern = (e: FormEvent) => {
    e.preventDefault();
    const sauber = bereinigeEigenesGericht({ titel, zutaten: zutaten.split("\n") });
    if (sauber) onSpeichern(sauber);
  };

  return (
    <form className={styles.eigenesFormular} onSubmit={speichern}>
      <label>
        {bezeichnung}
        <input
          type="text"
          value={titel}
          onChange={(e) => setTitel(e.target.value)}
          placeholder={titelBeispiel}
          maxLength={MAX_EIGENER_TEXT}
          autoComplete="off"
          autoFocus
          required
        />
      </label>
      <label>
        Zutaten für die Einkaufsliste <span className="leise">(optional, eine pro Zeile)</span>
        <textarea
          value={zutaten}
          onChange={(e) => setZutaten(e.target.value)}
          rows={6}
          placeholder={zutatenBeispiel}
        />
      </label>
      <button type="submit" className="knopf knopf-haupt" disabled={!titel.trim()}>
        <Check size={20} aria-hidden="true" /> Übernehmen
      </button>
    </form>
  );
}
