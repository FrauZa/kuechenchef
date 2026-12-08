import { Printer } from "lucide-react";

interface Props {
  onClick?: () => void;
  text?: string;
  /** Nur das Drucker-Symbol als runder Knopf (z. B. neben dem Herz) */
  rund?: boolean;
}

/** Öffnet den Druckdialog des Browsers (dort lässt sich auch „Als PDF speichern“ wählen). */
export default function DruckKnopf({ onClick, text = "Drucken", rund = false }: Props) {
  const drucken = onClick ?? (() => window.print());
  if (rund) {
    return (
      <button type="button" className="knopf-rund nicht-drucken" onClick={drucken} aria-label={text} title={text}>
        <Printer size={22} aria-hidden="true" />
      </button>
    );
  }
  return (
    <button type="button" className="knopf nicht-drucken" onClick={drucken}>
      <Printer size={18} aria-hidden="true" /> {text}
    </button>
  );
}
