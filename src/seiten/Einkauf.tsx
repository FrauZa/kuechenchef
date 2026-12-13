import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { CalendarDays, Copy, Plus, Printer, RotateCcw, Share2, X } from "lucide-react";
import Ladezustand from "../komponenten/Ladezustand";
import Dialog from "../komponenten/Dialog";
import AbgleichStatus from "../komponenten/AbgleichStatus";
import { useAktuellerPlan, useSpeicher } from "../daten/speicher";
import { datumLang, leererPlan, standardWocheAb, tageAusVorlage } from "../daten/plan";
import { kopiere, teile } from "../daten/zwischenablage";
import { alsText, istAbgehakt, mengeGeaendert, type Posten } from "../logik/einkauf";
import { useEinkaufsliste } from "../daten/einkauf";
import EinkaufsDruck from "../komponenten/druck/EinkaufsDruck";
import { WOCHENTAGE, type Einkaufsliste, type Wochenplan } from "../types/persoenlich";
import type { Rezept, SammlungsEintrag } from "../types/rezept";
import styles from "./Einkauf.module.css";

export default function Einkauf() {
  return (
    <section>
      <h1 className="nicht-drucken">Einkaufsliste</h1>
      <AbgleichStatus />
      <Ladezustand>{(daten) => <Inhalt rezepte={daten.rezepte} sammlungen={daten.sammlungen} />}</Ladezustand>
    </section>
  );
}

function Inhalt({ rezepte, sammlungen }: { rezepte: Rezept[]; sammlungen: SammlungsEintrag[] }) {
  const plan = useAktuellerPlan();
  const standardPersonen = useSpeicher((s) => s.einstellungen.standardPersonen);
  const planHinzufuegen = useSpeicher((s) => s.planHinzufuegen);
  const hinzufuegen = useSpeicher((s) => s.eigenenEintragHinzufuegen);
  if (!plan) {
    // Ohne Plan: Beim ersten Eintrag einen leeren Plan für diese Woche anlegen – die Liste gehört immer zu einem Plan.
    const ersterEintrag = (text: string) => {
      const neu = leererPlan(standardWocheAb(), tageAusVorlage(standardPersonen));
      planHinzufuegen(neu);
      hinzufuegen(neu.id, text);
    };
    return (
      <>
        <p>Die Einkaufsliste entsteht aus deinem Wochenplan. Leg zuerst einen Plan an – oder schreib gleich auf, was du brauchst.</p>
        <Link to="/wochenplan" className={`knopf knopf-haupt ${styles.zumPlan}`}>
          <CalendarDays size={20} aria-hidden="true" /> Zum Wochenplan
        </Link>
        <EintragFormular onEintragen={ersterEintrag} />
      </>
    );
  }
  return <Liste plan={plan} rezepte={rezepte} sammlungen={sammlungen} />;
}

function Liste({ plan, rezepte, sammlungen }: { plan: Wochenplan; rezepte: Rezept[]; sammlungen: SammlungsEintrag[] }) {
  const abhaken = useSpeicher((s) => s.einkaufAbhaken);
  const hinzufuegen = useSpeicher((s) => s.eigenenEintragHinzufuegen);
  const eigenAbhaken = useSpeicher((s) => s.eigenenEintragAbhaken);
  const eigenLoeschen = useSpeicher((s) => s.eigenenEintragLoeschen);
  const hakenEntfernen = useSpeicher((s) => s.einkaufHakenEntfernen);

  const [meldung, setMeldung] = useState("");
  const [textZumKopieren, setTextZumKopieren] = useState<string | null>(null);

  const { liste, gespeichert, erledigt } = useEinkaufsliste(plan, rezepte, sammlungen);
  const alle = [...liste.gruppen.flatMap((g) => g.posten), ...liste.vorrat];
  const anzahlErledigt = alle.filter(erledigt).length;
  const titel = `Einkaufsliste – Woche ab ${datumLang(plan.wocheAb)}`;

  const umschalten = (p: Posten) => {
    setMeldung("");
    if (p.eigenId) eigenAbhaken(plan.id, p.eigenId, !erledigt(p));
    else abhaken(plan.id, p.schluessel, erledigt(p) ? null : p.mengenText);
  };

  const kopieren = async () => {
    const text = alsText(titel, liste, erledigt);
    if (await kopiere(text)) setMeldung("Kopiert – du kannst die Liste jetzt z. B. in WhatsApp oder Notizen einfügen.");
    else setTextZumKopieren(text);
  };

  const teilen = async () => {
    const text = alsText(titel, liste, erledigt);
    const ergebnis = await teile(titel, text);
    if (ergebnis === "nicht-verfuegbar") await kopieren();
  };

  return (
    <>
      <div className="nur-drucken">
        <EinkaufsDruck
          titel="Einkaufsliste"
          unterzeile={`Woche ab ${datumLang(plan.wocheAb)}`}
          liste={liste}
          erledigt={erledigt}
        />
      </div>
      <div className="nicht-drucken">
      <p className={styles.unterzeile}>
        Woche ab {datumLang(plan.wocheAb)} · {liste.gerichte} {liste.gerichte === 1 ? "Gericht" : "Gerichte"} ·{" "}
        <Link to="/wochenplan" className="nicht-drucken">
          Plan ansehen
        </Link>
      </p>

      {alle.length > 0 && (
        <div className={`${styles.fortschritt} nicht-drucken`}>
          <span>
            {anzahlErledigt === alle.length ? "Alles erledigt 🎉" : `${anzahlErledigt} von ${alle.length} erledigt`}
          </span>
          <div className={styles.balken} aria-hidden="true">
            <div style={{ width: `${(anzahlErledigt / alle.length) * 100}%` }} />
          </div>
        </div>
      )}

      <div className={`${styles.knoepfe} nicht-drucken`}>
        {typeof navigator.share === "function" && (
          <button type="button" className="knopf" onClick={teilen}>
            <Share2 size={18} aria-hidden="true" /> Teilen
          </button>
        )}
        <button type="button" className="knopf" onClick={kopieren}>
          <Copy size={18} aria-hidden="true" /> Kopieren
        </button>
        <button type="button" className="knopf" onClick={() => window.print()}>
          <Printer size={18} aria-hidden="true" /> Drucken
        </button>
      </div>
      {meldung && (
        <p className={`${styles.meldung} nicht-drucken`} role="status">
          {meldung}
        </p>
      )}

      <EintragFormular onEintragen={(text) => hinzufuegen(plan.id, text)} />

      {liste.gerichte === 0 && !liste.gruppen.length && (
        <p className="leise">Dein Wochenplan hat noch keine Gerichte – sobald du welche einplanst, erscheinen hier die Zutaten.</p>
      )}

      <div className={styles.gruppen}>
        {liste.gruppen.map((g) => (
          <Gruppe
            key={g.name}
            titel={g.name}
            posten={g.posten}
            gespeichert={gespeichert}
            onUmschalten={umschalten}
            onLoeschen={(id) => eigenLoeschen(plan.id, id)}
          />
        ))}

        {liste.vorrat.length > 0 && (
          <Gruppe
            titel="Vorrat prüfen"
            hinweis="Basiszutaten aus den Rezepten – kurz nachsehen, ob noch genug da ist."
            posten={liste.vorrat}
            gespeichert={gespeichert}
            onUmschalten={umschalten}
            onLoeschen={() => {}}
          />
        )}
      </div>

      {anzahlErledigt > 0 && (
        <button
          type="button"
          className={`knopf knopf-flach ${styles.zuruecksetzen} nicht-drucken`}
          onClick={() => {
            if (window.confirm("Alle Haken entfernen? Deine eigenen Einträge bleiben erhalten.")) hakenEntfernen(plan.id);
          }}
        >
          <RotateCcw size={18} aria-hidden="true" /> Alle Haken entfernen
        </button>
      )}

      </div>

      <Dialog offen={textZumKopieren !== null} titel="Liste kopieren" onSchliessen={() => setTextZumKopieren(null)}>
        <p className="leise">
          Automatisches Kopieren geht hier leider nicht. Halte im Feld lange gedrückt, wähle „Alles auswählen“ und dann
          „Kopieren“.
        </p>
        <textarea
          className={styles.kopierfeld}
          readOnly
          value={textZumKopieren ?? ""}
          rows={12}
          onFocus={(e) => e.target.select()}
        />
      </Dialog>
    </>
  );
}

/** Eingabefeld für eigene Einträge ("Milch", "2 l Apfelsaft"). */
function EintragFormular({ onEintragen }: { onEintragen: (text: string) => void }) {
  const [neu, setNeu] = useState("");
  const eintragen = (e: FormEvent) => {
    e.preventDefault();
    const text = neu.trim();
    if (!text) return;
    onEintragen(text);
    setNeu("");
  };
  return (
    <form className={`${styles.eingabe} nicht-drucken`} onSubmit={eintragen}>
      <label htmlFor="eigener-eintrag" className="unsichtbar">
        Eigenen Eintrag hinzufügen
      </label>
      <input
        id="eigener-eintrag"
        type="text"
        value={neu}
        onChange={(e) => setNeu(e.target.value)}
        placeholder="Noch etwas? z. B. Milch, Kaffee …"
        enterKeyHint="done"
        autoComplete="off"
      />
      <button type="submit" className="knopf knopf-haupt" disabled={!neu.trim()} aria-label="Hinzufügen">
        <Plus size={20} aria-hidden="true" />
      </button>
    </form>
  );
}

interface GruppeProps {
  titel: string;
  hinweis?: string;
  posten: Posten[];
  gespeichert: Einkaufsliste | undefined;
  onUmschalten: (p: Posten) => void;
  onLoeschen: (eigenId: string) => void;
}

function Gruppe({ titel, hinweis, posten, gespeichert, onUmschalten, onLoeschen }: GruppeProps) {
  // Offene zuerst, erledigte rutschen nach unten
  const sortiert = [...posten].sort((a, b) => Number(istAbgehakt(a, gespeichert)) - Number(istAbgehakt(b, gespeichert)));
  const offen = posten.filter((p) => !istAbgehakt(p, gespeichert)).length;

  return (
    <section className={styles.gruppe}>
      <h2>
        {titel} <span className={styles.anzahl}>{offen > 0 ? offen : "✓"}</span>
      </h2>
      {hinweis && <p className={styles.hinweis}>{hinweis}</p>}
      <ul>
        {sortiert.map((p) => {
          const erledigt = istAbgehakt(p, gespeichert);
          const geaendert = mengeGeaendert(p, gespeichert);
          const tage = p.tage.map((t) => WOCHENTAGE[t].slice(0, 2)).join(", ");
          return (
            <li key={p.schluessel} className={erledigt ? styles.erledigt : undefined}>
              <label className={styles.zeile}>
                <input type="checkbox" checked={erledigt} onChange={() => onUmschalten(p)} />
                <span className={styles.text}>
                  <span className={styles.oben}>
                    <span className={styles.name}>{p.name}</span>
                    {p.mengenText && <span className={styles.menge}>{p.mengenText}</span>}
                  </span>
                  {(tage || geaendert || p.eigenId) && (
                    <span className={styles.details}>
                      {p.eigenId ? "eigener Eintrag" : tage}
                      {geaendert && <span className={styles.geaendert}> · Menge hat sich geändert</span>}
                    </span>
                  )}
                </span>
              </label>
              {p.eigenId && (
                <button
                  type="button"
                  className={`knopf-rund ${styles.loeschen} nicht-drucken`}
                  onClick={() => onLoeschen(p.eigenId!)}
                  aria-label={`${p.name} löschen`}
                >
                  <X size={20} aria-hidden="true" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
