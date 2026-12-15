import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { Download, LogIn, RefreshCw, RotateCcw, ShieldCheck, Smartphone, Trash2, Unlink, Upload, Users } from "lucide-react";
import Dialog from "../komponenten/Dialog";
import AbgleichStatus from "../komponenten/AbgleichStatus";
import { jetztAbgleichen, trennen, useAbgleich, verbinden } from "../daten/abgleich";
import Zahlenwahl from "../komponenten/Zahlenwahl";
import { useSpeicher } from "../daten/speicher";
import { datenquelle, useRezeptDaten } from "../daten/rezeptdaten";
import RezepteEinlesen from "../komponenten/RezepteEinlesen";
import { STANDARD_EINSTELLUNGEN } from "../daten/standardwerte";
import { datumLang } from "../daten/plan";
import {
  erstelleSicherung,
  GRENZEN,
  leseSicherung,
  sicherungsDateiname,
  zusammenfassung,
  type ImportErgebnis,
} from "../daten/sicherung";
import type { Einstellungen as EinstellungenTyp, PlanRegeln } from "../types/persoenlich";
import styles from "./Einstellungen.module.css";

export default function Einstellungen() {
  return (
    <section>
      <h1>Einstellungen</h1>
      <Darstellung />
      {datenquelle === "lokal" && <RezepteAufDiesemGeraet />}
      <GemeinsamNutzen />
      <Allgemein />
      <Wochenplanregeln />
      <Datensicherung />
      <UeberDieApp />
    </section>
  );
}

function Abschnitt({ titel, hinweis, children }: { titel: string; hinweis?: ReactNode; children: ReactNode }) {
  return (
    <section className={styles.abschnitt}>
      <h2>{titel}</h2>
      {hinweis && <p className={styles.hinweis}>{hinweis}</p>}
      <div className={styles.karte}>{children}</div>
    </section>
  );
}

function Zeile({ titel, text, children }: { titel: string; text?: string; children: ReactNode }) {
  return (
    <div className={styles.zeile}>
      <div className={styles.beschriftung}>
        <span className={styles.titel}>{titel}</span>
        {text && <span className={styles.text}>{text}</span>}
      </div>
      {children}
    </div>
  );
}

function useEinstellungen() {
  const einstellungen = useSpeicher((s) => s.einstellungen);
  const aendern = useSpeicher((s) => s.einstellungenAendern);
  return [einstellungen, aendern] as const;
}

// ---------- Darstellung ----------

const DESIGNS: { wert: EinstellungenTyp["design"]; text: string }[] = [
  { wert: "system", text: "Wie das Gerät" },
  { wert: "hell", text: "Hell" },
  { wert: "dunkel", text: "Dunkel" },
];

function Darstellung() {
  const [e, aendern] = useEinstellungen();
  return (
    <Abschnitt titel="Darstellung">
      <div className={styles.zeile}>
        <div className={styles.chips} role="group" aria-label="Hell oder dunkel">
          {DESIGNS.map((d) => (
            <button
              key={d.wert}
              type="button"
              className="chip"
              aria-pressed={e.design === d.wert}
              onClick={() => aendern({ design: d.wert })}
            >
              {d.text}
            </button>
          ))}
        </div>
      </div>
    </Abschnitt>
  );
}

// ---------- Gemeinsam nutzen (Abgleich) ----------

function zuletzt(zeit: number | null, jetzt: number): string {
  if (!zeit) return "noch nie";
  const min = Math.floor((jetzt - zeit) / 60_000);
  if (min < 1) return "gerade eben";
  if (min < 60) return `vor ${min} Min.`;
  return new Date(zeit).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" });
}

function GemeinsamNutzen() {
  const { zustand, adresse, letzterAbgleich } = useAbgleich();
  const [adresseEingabe, setAdresseEingabe] = useState(() => (location.protocol.startsWith("http") ? location.origin : ""));
  const [passwort, setPasswort] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const [meldung, setMeldung] = useState("");
  const [trennenFragen, setTrennenFragen] = useState(false);
  const [jetzt, setJetzt] = useState(() => Date.now());

  // "vor 2 Min." aktuell halten
  useEffect(() => {
    const t = setInterval(() => setJetzt(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const anmelden = async (e: FormEvent) => {
    e.preventDefault();
    setLaeuft(true);
    setMeldung("");
    const fehler = await verbinden(adresse ?? adresseEingabe, passwort);
    setLaeuft(false);
    if (fehler) setMeldung(fehler);
    else setPasswort("");
  };

  const passwortFeld = (
    <label className={styles.feld}>
      <span className={styles.titel}>Gemeinsames Passwort</span>
      <input
        type="password"
        value={passwort}
        onChange={(e) => setPasswort(e.target.value)}
        autoComplete="current-password"
        required
      />
    </label>
  );

  if (zustand === "aus") {
    return (
      <Abschnitt
        titel="Gemeinsam nutzen"
        hinweis="Verbinde dieses Gerät mit eurem Küchenchef-Server auf der Synology. Dann sind Wochenpläne, Einkaufslisten, Notizen, Favoriten, Bewertungen, Personenzahl, Kochzeiten und Wochenplan-Regeln auf allen verbundenen Geräten gleich. Hell/Dunkel bleibt pro Gerät."
      >
        <form className={styles.formular} onSubmit={anmelden}>
          <label className={styles.feld}>
            <span className={styles.titel}>Adresse des Servers</span>
            <input
              type="url"
              inputMode="url"
              value={adresseEingabe}
              onChange={(e) => setAdresseEingabe(e.target.value)}
              placeholder="https://meinname.synology.me"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
            />
          </label>
          {passwortFeld}
          <p className={styles.text}>
            Beim ersten Verbinden wird übernommen, was schon auf dem Server liegt. Was es bisher nur auf diesem Gerät gibt,
            kommt dazu.
          </p>
          <div>
            <button type="submit" className="knopf knopf-haupt" disabled={laeuft}>
              <Users size={18} aria-hidden="true" /> {laeuft ? "Verbinde …" : "Verbinden"}
            </button>
          </div>
          {meldung && (
            <p className="hinweis" role="alert">
              {meldung}
            </p>
          )}
        </form>
      </Abschnitt>
    );
  }

  return (
    <Abschnitt titel="Gemeinsam nutzen">
      <div className={styles.zeile}>
        <div className={styles.beschriftung}>
          <AbgleichStatus />
          <span className={styles.text}>
            Verbunden mit {adresse} · zuletzt abgeglichen: {zuletzt(letzterAbgleich, jetzt)}
          </span>
        </div>
      </div>

      {zustand === "anmelden" && (
        <form className={`${styles.formular} ${styles.mitLinie}`} onSubmit={anmelden}>
          <p className={styles.text}>
            Das Passwort wurde geändert oder dieses Gerät abgemeldet. Gib das Passwort noch einmal ein. Deine noch nicht
            gesendeten Änderungen bleiben erhalten.
          </p>
          {passwortFeld}
          <div>
            <button type="submit" className="knopf knopf-haupt" disabled={laeuft}>
              <LogIn size={18} aria-hidden="true" /> {laeuft ? "Melde an …" : "Anmelden"}
            </button>
          </div>
          {meldung && (
            <p className="hinweis" role="alert">
              {meldung}
            </p>
          )}
        </form>
      )}

      <div className={`${styles.zeile} ${styles.knoepfe}`}>
        <button type="button" className="knopf" onClick={() => void jetztAbgleichen()} disabled={zustand === "anmelden"}>
          <RefreshCw size={18} aria-hidden="true" /> Jetzt abgleichen
        </button>
        <button type="button" className="knopf knopf-flach" onClick={() => setTrennenFragen(true)}>
          <Unlink size={18} aria-hidden="true" /> Trennen
        </button>
      </div>

      <Dialog offen={trennenFragen} titel="Verbindung trennen?" onSchliessen={() => setTrennenFragen(false)}>
        <p>
          Dieses Gerät gleicht dann nicht mehr mit den anderen ab. Deine Daten bleiben auf dem Gerät, auch auf dem Server
          wird nichts gelöscht.
        </p>
        <p className="hinweis">Noch nicht gesendete Änderungen dieses Geräts kommen dann nicht mehr bei den anderen an.</p>
        <div className={styles.dialogKnoepfe}>
          <button
            type="button"
            className="knopf knopf-haupt"
            onClick={() => {
              trennen();
              setTrennenFragen(false);
            }}
          >
            <Unlink size={18} aria-hidden="true" /> Trennen
          </button>
          <button type="button" className="knopf" onClick={() => setTrennenFragen(false)}>
            Abbrechen
          </button>
        </div>
      </Dialog>
    </Abschnitt>
  );
}

// ---------- Personen und Kochzeit ----------

function Allgemein() {
  const [e, aendern] = useEinstellungen();
  const minuten = (n: number) => `${n} Min.`;
  return (
    <Abschnitt titel="Personen und Kochzeit">
      <Zeile titel="Standard-Personenzahl" text="Für Rezepte und neue Wochenpläne">
        <Zahlenwahl
          label="Standard-Personenzahl"
          wert={e.standardPersonen}
          min={GRENZEN.standardPersonen[0]}
          max={GRENZEN.standardPersonen[1]}
          onAendern={(standardPersonen) => aendern({ standardPersonen })}
        />
      </Zeile>
      <Zeile titel="Schnell" text={`Bis einschließlich ${e.dauer.schnellBis} Minuten`}>
        <Zahlenwahl
          label="Schnell bis"
          wert={e.dauer.schnellBis}
          min={GRENZEN.schnellBis[0]}
          max={Math.min(GRENZEN.schnellBis[1], e.dauer.mittelBis - 5)}
          schritt={5}
          anzeige={minuten}
          onAendern={(schnellBis) => aendern({ dauer: { ...e.dauer, schnellBis } })}
        />
      </Zeile>
      <Zeile titel="Mittel" text={`Bis ${e.dauer.mittelBis} Minuten – darüber gilt ein Rezept als lang`}>
        <Zahlenwahl
          label="Mittel bis"
          wert={e.dauer.mittelBis}
          min={Math.max(GRENZEN.mittelBis[0], e.dauer.schnellBis + 5)}
          max={GRENZEN.mittelBis[1]}
          schritt={5}
          anzeige={minuten}
          onAendern={(mittelBis) => aendern({ dauer: { ...e.dauer, mittelBis } })}
        />
      </Zeile>
    </Abschnitt>
  );
}

// ---------- Wochenplan-Regeln ----------

const REGELN: { schluessel: Exclude<keyof PlanRegeln, "keinGleicherHauptbestandteilHintereinander">; titel: string; text: string }[] =
  [
    { schluessel: "minVegetarisch", titel: "Vegetarisch", text: "Mindestens so viele vegetarische Gerichte pro Woche" },
    { schluessel: "fischProWoche", titel: "Fisch", text: "So viele Fischgerichte pro Woche" },
    { schluessel: "maxGleicheBeilage", titel: "Gleiche Beilage", text: "Nudeln, Reis, Kartoffeln oder Gnocchi höchstens so oft" },
    { schluessel: "maxSuppen", titel: "Suppen & Eintöpfe", text: "Höchstens so viele pro Woche" },
    { schluessel: "letztePlaeneMeiden", titel: "Wiederholungen meiden", text: "Rezepte aus so vielen letzten Plänen möglichst nicht nehmen" },
  ];

const planAnzeige = (n: number) => (n === 0 ? "aus" : `${n} ${n === 1 ? "Plan" : "Pläne"}`);

function Wochenplanregeln() {
  const [e, aendern] = useEinstellungen();
  const r = e.planRegeln;
  const setzeRegel = (a: Partial<PlanRegeln>) => aendern({ planRegeln: { ...r, ...a } });
  const istStandard = JSON.stringify(r) === JSON.stringify(STANDARD_EINSTELLUNGEN.planRegeln);

  return (
    <Abschnitt
      titel="Wochenplan-Regeln"
      hinweis="Bei kurzen Plänen (z. B. nur 3 Tage) werden Vegetarisch und Fisch anteilig weniger verlangt. Passt einmal nicht alles, lockert der Plan die Regel und sagt dir Bescheid."
    >
      {REGELN.map((regel) => (
        <Zeile key={regel.schluessel} titel={regel.titel} text={regel.text}>
          <Zahlenwahl
            label={regel.titel}
            wert={r[regel.schluessel]}
            min={GRENZEN[regel.schluessel][0]}
            max={GRENZEN[regel.schluessel][1]}
            anzeige={regel.schluessel === "letztePlaeneMeiden" ? planAnzeige : (n) => `${n}×`}
            onAendern={(n) => setzeRegel({ [regel.schluessel]: n })}
          />
        </Zeile>
      ))}
      <label className={`${styles.zeile} ${styles.schalter}`}>
        <div className={styles.beschriftung}>
          <span className={styles.titel}>Abwechslung</span>
          <span className={styles.text}>Nicht zweimal hintereinander dieselbe Hauptzutat (z. B. Hähnchen)</span>
        </div>
        <input
          type="checkbox"
          checked={r.keinGleicherHauptbestandteilHintereinander}
          onChange={(ev) => setzeRegel({ keinGleicherHauptbestandteilHintereinander: ev.target.checked })}
        />
      </label>
      {!istStandard && (
        <div className={styles.zeile}>
          <button
            type="button"
            className="knopf knopf-flach"
            onClick={() => aendern({ planRegeln: { ...STANDARD_EINSTELLUNGEN.planRegeln } })}
          >
            <RotateCcw size={18} aria-hidden="true" /> Regeln auf Standard zurücksetzen
          </button>
        </div>
      )}
    </Abschnitt>
  );
}

// ---------- Datensicherung ----------

function herunterladen(dateiname: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = dateiname;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function Datensicherung() {
  const daten = useSpeicher();
  const verbunden = useAbgleich((s) => s.zustand !== "aus");
  const ersetzen = useSpeicher((s) => s.allesErsetzen);
  const loeschen = useSpeicher((s) => s.allesLoeschen);
  const dateiFeld = useRef<HTMLInputElement>(null);

  const [importErgebnis, setImportErgebnis] = useState<ImportErgebnis | null>(null);
  const [loeschenFragen, setLoeschenFragen] = useState(false);
  const [meldung, setMeldung] = useState("");

  const exportieren = () => {
    herunterladen(sicherungsDateiname(), erstelleSicherung(daten));
    setMeldung("Sicherung heruntergeladen. Leg sie am besten an einem sicheren Ort ab (z. B. in deiner Cloud).");
  };

  const dateiGewaehlt = async (ev: ChangeEvent<HTMLInputElement>) => {
    const datei = ev.target.files?.[0];
    ev.target.value = ""; // dieselbe Datei darf nochmal gewählt werden
    if (!datei) return;
    setMeldung("");
    setImportErgebnis(leseSicherung(await datei.text()));
  };

  return (
    <Abschnitt
      titel="Datensicherung"
      hinweis={
        verbunden
          ? "Deine Daten liegen auch auf eurem Küchenchef-Server. Eine Sicherung als Datei schadet trotzdem nicht. Achtung: Wiederherstellen und Löschen gelten bei verbundenem Gerät für alle Geräte."
          : "Favoriten, Neu-Markierungen, Bewertungen, Notizen, Wochenpläne, Einkaufslisten und Einstellungen sind nur in diesem Browser gespeichert. Mit einer Sicherung kannst du sie auf ein anderes Gerät mitnehmen oder nach dem Löschen des Browserverlaufs wiederherstellen."
      }
    >
      <div className={styles.zeile}>
        <span className={styles.text}>Gerade gespeichert: {zusammenfassung(daten)}</span>
      </div>
      <div className={`${styles.zeile} ${styles.knoepfe}`}>
        <button type="button" className="knopf" onClick={exportieren}>
          <Download size={18} aria-hidden="true" /> Sicherung herunterladen
        </button>
        <button type="button" className="knopf" onClick={() => dateiFeld.current?.click()}>
          <Upload size={18} aria-hidden="true" /> Sicherung wiederherstellen
        </button>
        <input
          ref={dateiFeld}
          type="file"
          accept="application/json,.json"
          onChange={dateiGewaehlt}
          className="unsichtbar"
          tabIndex={-1}
          aria-hidden="true"
        />
      </div>
      {meldung && (
        <p className={styles.meldung} role="status">
          {meldung}
        </p>
      )}
      <div className={styles.zeile}>
        <button type="button" className={`knopf knopf-flach ${styles.gefahr}`} onClick={() => setLoeschenFragen(true)}>
          <Trash2 size={18} aria-hidden="true" /> Alle persönlichen Daten löschen
        </button>
      </div>

      <Dialog offen={importErgebnis !== null} titel="Sicherung wiederherstellen" onSchliessen={() => setImportErgebnis(null)}>
        {importErgebnis && !importErgebnis.ok && (
          <>
            <p className="hinweis">{importErgebnis.fehler}</p>
            <button type="button" className="knopf" onClick={() => setImportErgebnis(null)}>
              OK
            </button>
          </>
        )}
        {importErgebnis?.ok && (
          <>
            <p>
              Sicherung
              {importErgebnis.erstelltAm ? ` vom ${datumLang(importErgebnis.erstelltAm)}` : ""} mit{" "}
              <strong>{importErgebnis.zusammenfassung}</strong>.
            </p>
            <p className="hinweis">
              Deine jetzigen Daten auf diesem Gerät ({zusammenfassung(daten)}) werden dabei <strong>ersetzt</strong>.
              {verbunden && " Weil dieses Gerät verbunden ist, gilt das auch für alle anderen Geräte."}
            </p>
            <div className={styles.dialogKnoepfe}>
              <button
                type="button"
                className="knopf knopf-haupt"
                onClick={() => {
                  ersetzen(importErgebnis.daten);
                  setImportErgebnis(null);
                  setMeldung("Sicherung wiederhergestellt.");
                }}
              >
                Wiederherstellen
              </button>
              <button type="button" className="knopf" onClick={() => setImportErgebnis(null)}>
                Abbrechen
              </button>
            </div>
          </>
        )}
      </Dialog>

      <Dialog offen={loeschenFragen} titel="Alles löschen?" onSchliessen={() => setLoeschenFragen(false)}>
        <p>
          Gelöscht werden alle Favoriten, Neu-Markierungen, Bewertungen, Notizen, Wochenpläne, Einkaufslisten und Einstellungen auf diesem
          Gerät. Deine Rezepte selbst bleiben erhalten.
        </p>
        {verbunden && (
          <p className="hinweis">
            <strong>Dieses Gerät ist verbunden:</strong> Gelöscht wird dann auch auf allen anderen Geräten. Willst du nur
            dieses Gerät leeren, trenne vorher die Verbindung unter „Gemeinsam nutzen“.
          </p>
        )}
        <p className="hinweis">Das lässt sich nicht rückgängig machen. Lade vorher eine Sicherung herunter, wenn du unsicher bist.</p>
        <div className={styles.dialogKnoepfe}>
          <button
            type="button"
            className={`knopf ${styles.gefahrVoll}`}
            onClick={() => {
              loeschen();
              setLoeschenFragen(false);
              setMeldung("Alle persönlichen Daten wurden gelöscht.");
            }}
          >
            <Trash2 size={18} aria-hidden="true" /> Ja, alles löschen
          </button>
          <button type="button" className="knopf" onClick={() => setLoeschenFragen(false)}>
            Abbrechen
          </button>
        </div>
      </Dialog>
    </Abschnitt>
  );
}

// ---------- Rezepte auf diesem Gerät (nur Tablet-Version) ----------

function RezepteAufDiesemGeraet() {
  const { daten } = useRezeptDaten();
  const anzahl = daten?.rezepte.length ?? 0;
  return (
    <Abschnitt
      titel="Rezepte"
      hinweis="Die Rezepte liegen nur auf diesem Gerät. Hast du am PC mit „npm run export“ eine neue rezepte.json erstellt, lies sie hier ein."
    >
      <Zeile
        titel={anzahl ? `${anzahl} Rezepte auf diesem Gerät` : "Noch keine Rezepte eingelesen"}
        text={daten?.importiertAm ? `Datei erstellt am ${datumLang(daten.importiertAm)}` : undefined}
      >
        <RezepteEinlesen art="aktualisieren" />
      </Zeile>
    </Abschnitt>
  );
}

// ---------- Über die App ----------

function UeberDieApp() {
  const { daten } = useRezeptDaten();
  return (
    <Abschnitt titel="Über die App">
      <div className={styles.zeile}>
        <span className={styles.text}>
          {daten
            ? `${daten.rezepte.length} Rezepte und ${daten.sammlungen.length} Salate, Dips & Soßen` +
              (daten.importiertAm ? ` · importiert am ${datumLang(daten.importiertAm)}` : "")
            : "Rezeptdaten werden geladen …"}
        </span>
      </div>
      <div className={`${styles.zeile} ${styles.datenschutz}`}>
        <Smartphone size={22} aria-hidden="true" />
        <span className={styles.text}>
          <strong>Als App installieren:</strong> Auf dem iPhone in Safari auf „Teilen“ und dann „Zum Home-Bildschirm“ tippen. Auf
          Android in Chrome über das Menü ⋮ „App installieren“ wählen. Nach dem ersten Öffnen funktioniert die App auch ohne
          Internet.
        </span>
      </div>
      <div className={`${styles.zeile} ${styles.datenschutz}`}>
        <ShieldCheck size={22} aria-hidden="true" />
        <span className={styles.text}>
          Datenschutz: Die App lädt nichts von fremden Servern (Schrift und Symbole sind eingebaut) und nutzt keine
          Tracker. Persönliche Daten gehen höchstens an euren eigenen Küchenchef-Server, wenn du unter „Gemeinsam nutzen“
          verbunden bist.
        </span>
      </div>
    </Abschnitt>
  );
}
