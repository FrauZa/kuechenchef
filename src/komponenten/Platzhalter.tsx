interface Props {
  titel: string;
  abschnitt?: number;
}

/** Vorläufige Seite für Bereiche, die in späteren Bauabschnitten entstehen. */
export default function Platzhalter({ titel, abschnitt }: Props) {
  return (
    <section>
      <h1>{titel}</h1>
      <p className="leise">
        {abschnitt ? `Dieser Bereich entsteht in Bauabschnitt ${abschnitt}.` : "Hier gibt es nichts zu sehen."}
      </p>
    </section>
  );
}
