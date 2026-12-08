import { Clock } from "lucide-react";
import { dauerGruppe } from "../logik/dauer";
import { useSpeicher } from "../daten/speicher";
import type { Zubereitungszeit } from "../types/rezept";

/** Zeit-Abzeichen: „schnell · 20 Min.“ in der Farbe der Dauer-Gruppe. */
export default function ZeitBadge({ zeit }: { zeit: Zubereitungszeit }) {
  const grenzen = useSpeicher((s) => s.einstellungen.dauer);
  const gruppe = dauerGruppe(zeit.minuten, grenzen);

  return (
    <span className={`zeit zeit-${gruppe ?? "unbekannt"}`} title={zeit.text}>
      <Clock size={14} aria-hidden="true" />
      {gruppe ? `${gruppe} · ${zeit.minuten} Min.` : "Zeit unbekannt"}
      {zeit.mitRuhezeit && " + Ruhezeit"}
    </span>
  );
}
