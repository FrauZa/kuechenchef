import { Printer } from "lucide-react";

/**
 * Runder Knopf mit Drucker-Symbol (neben dem Herz).
 * Öffnet den Druckdialog des Browsers (dort lässt sich auch „Als PDF speichern“ wählen).
 */
export default function DruckKnopf({ text = "Drucken" }: { text?: string }) {
  return (
    <button type="button" className="knopf-rund nicht-drucken" onClick={() => window.print()} aria-label={text} title={text}>
      <Printer size={22} aria-hidden="true" />
    </button>
  );
}
