import { Sparkles } from "lucide-react";
import { useSpeicher } from "../daten/speicher";
import styles from "./NeuKnopf.module.css";

interface Props {
  id: string;
  titel: string;
  /**
   * schild = rund, wird markiert zum Schild „Neu“ (große Karte)
   * rund   = immer nur das Symbol (kompakte Karte)
   * text   = ausgeschriebener Knopf (Rezeptseite)
   */
  art: "schild" | "rund" | "text";
  className?: string;
}

/** Rezept als „neu, möchte ich ausprobieren“ markieren. */
export default function NeuKnopf({ id, titel, art, className }: Props) {
  const istNeu = useSpeicher((s) => s.ausprobieren.includes(id));
  const umschalten = useSpeicher((s) => s.ausprobierenUmschalten);
  const text = art === "text" ? "Neu – möchte ich ausprobieren" : art === "schild" && istNeu ? "Neu" : null;

  return (
    <button
      type="button"
      className={`${art === "text" ? "knopf" : "knopf-rund"} nicht-drucken ${styles.knopf} ${styles[art]} ${className ?? ""}`}
      aria-pressed={istNeu}
      aria-label={art === "text" ? undefined : `Neu – möchte ich ausprobieren: ${titel}`}
      onClick={() => umschalten(id)}
    >
      <Sparkles size={art === "text" ? 20 : 24} aria-hidden="true" />
      {text}
    </button>
  );
}
