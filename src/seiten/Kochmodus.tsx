import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { ChevronLeft, ChevronRight, Lightbulb, NotebookPen, Sun, SunDim, X } from "lucide-react";
import Ladezustand from "../komponenten/Ladezustand";
import ZutatenTabelle from "../komponenten/rezept/ZutatenTabelle";
import TextAnzeige from "../komponenten/rezept/TextAnzeige";
import { useZiel } from "../daten/ziel";
import { useWakeLock } from "../daten/wakeLock";
import { useSpeicher } from "../daten/speicher";
import { formatiereZahl } from "../logik/mengen";
import type { Rezept } from "../types/rezept";
import styles from "./Kochmodus.module.css";

export default function Kochmodus() {
  const { id } = useParams();
  return (
    <Ladezustand>
      {(daten) => {
        const rezept = daten.rezepte.find((r) => r.id === id);
        if (!rezept) return <p className="hinweis">Dieses Rezept gibt es nicht (mehr).</p>;
        return <Schritte rezept={rezept} />;
      }}
    </Ladezustand>
  );
}

/**
 * Ein Schritt pro Bildschirm, große Schrift.
 * Bildschirm 0 = Zutaten bereitlegen, dann die Schritte, am Ende „Guten Appetit!“.
 * Weiter/Zurück per Knopf, Wischen oder Pfeiltasten.
 */
function Schritte({ rezept }: { rezept: Rezept }) {
  const [ziel] = useZiel(rezept.mengenArt);
  const [seite, setSeite] = useState(0);
  const wakeLock = useWakeLock();
  const notiz = useSpeicher((s) => s.notizen[rezept.id]);
  const letzte = rezept.schritte.length + 1;
  const inhalt = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);

  /** Eine Seite vor (+1) oder zurück (-1) */
  const blaettern = useCallback(
    (richtung: number) => setSeite((s) => Math.max(0, Math.min(letzte, s + richtung))),
    [letzte],
  );

  useEffect(() => {
    inhalt.current?.scrollTo({ top: 0 });
  }, [seite]);

  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") blaettern(1);
      if (e.key === "ArrowLeft") blaettern(-1);
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [blaettern]);

  const wischStart = (e: React.TouchEvent) => {
    start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const wischEnde = (e: React.TouchEvent) => {
    if (!start.current) return;
    const dx = e.changedTouches[0].clientX - start.current.x;
    const dy = e.changedTouches[0].clientY - start.current.y;
    start.current = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) blaettern(dx < 0 ? 1 : -1);
  };

  const schritt = seite >= 1 && seite <= rezept.schritte.length ? rezept.schritte[seite - 1] : null;
  const mengeText =
    rezept.mengenArt === "faktor" ? `${formatiereZahl(ziel)}× Rezept` : `${ziel} ${ziel === 1 ? "Person" : "Personen"}`;

  return (
    <div className={styles.kochmodus}>
      <header className={styles.kopf}>
        <Link to={`/rezept/${rezept.id}?p=${ziel}`} replace className="knopf-rund" aria-label="Kochmodus beenden">
          <X size={26} aria-hidden="true" />
        </Link>
        <div className={styles.kopfText}>
          <span className={styles.rezeptTitel}>{rezept.titel}</span>
          <span className={styles.status}>
            {mengeText} ·{" "}
            {wakeLock === "aktiv" ? (
              <>
                <Sun size={14} aria-hidden="true" /> Bildschirm bleibt an
              </>
            ) : (
              <>
                <SunDim size={14} aria-hidden="true" /> Bildschirm kann ausgehen
              </>
            )}
          </span>
        </div>
      </header>

      <div className={styles.fortschritt} aria-hidden="true">
        <div style={{ width: `${(seite / letzte) * 100}%` }} />
      </div>

      <div ref={inhalt} className={styles.inhalt} onTouchStart={wischStart} onTouchEnd={wischEnde} aria-live="polite">
        {seite === 0 && (
          <>
            <p className={styles.schrittNr}>Bereitlegen</p>
            <h1 className={styles.schrittTitel}>Zutaten</h1>
            {notiz && (
              <p className={`${styles.tipp} ${styles.notiz}`}>
                <NotebookPen size={22} aria-hidden="true" />
                <span>
                  <strong>Unsere Notiz:</strong> {notiz}
                </span>
              </p>
            )}
            <ZutatenTabelle
              zutaten={rezept.zutaten}
              basiszutaten={rezept.basiszutaten}
              ziel={ziel}
              art={rezept.mengenArt}
              gross
            />
          </>
        )}

        {schritt && (
          <>
            <p className={styles.schrittNr}>
              Schritt {schritt.nr} von {rezept.schritte.length}
            </p>
            {schritt.titel && <h1 className={styles.schrittTitel}>{schritt.titel}</h1>}
            <p className={styles.text}>
              <TextAnzeige teile={schritt.teile} ziel={ziel} />
            </p>
            {schritt.tipps.map((t, i) => (
              <p key={i} className={styles.tipp}>
                <Lightbulb size={22} aria-hidden="true" />
                <span>
                  <TextAnzeige teile={t} ziel={ziel} />
                </span>
              </p>
            ))}
          </>
        )}

        {seite === letzte && (
          <div className={styles.fertig}>
            <h1>Guten Appetit!</h1>
            {rezept.tipps.map((t, i) => (
              <p key={i} className={styles.tipp}>
                <Lightbulb size={22} aria-hidden="true" />
                <span>
                  <TextAnzeige teile={t} ziel={ziel} />
                </span>
              </p>
            ))}
            <Link to={`/rezept/${rezept.id}?p=${ziel}`} replace className="knopf knopf-haupt">
              Zurück zum Rezept
            </Link>
          </div>
        )}
      </div>

      <nav className={styles.fuss} aria-label="Schritte">
        <button type="button" className="knopf" onClick={() => blaettern(-1)} disabled={seite === 0}>
          <ChevronLeft size={24} aria-hidden="true" /> Zurück
        </button>
        <button type="button" className="knopf knopf-haupt" onClick={() => blaettern(1)} disabled={seite === letzte}>
          {seite === 0 ? "Los geht's" : seite === rezept.schritte.length ? "Fertig" : "Weiter"}
          <ChevronRight size={24} aria-hidden="true" />
        </button>
      </nav>
    </div>
  );
}
