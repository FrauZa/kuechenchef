import { useId, useState, type FormEvent } from "react";
import { NotebookPen, Pencil, Trash2 } from "lucide-react";
import { useSpeicher } from "../../daten/speicher";
import { MAX_NOTIZ } from "../../daten/sicherung";
import styles from "./rezept.module.css";

/**
 * Eigene Notiz zu einem Rezept, z. B. „weniger Salz, 10 Min. länger backen“.
 * Erscheint auch im Kochmodus und im Ausdruck. Wird mit den anderen Geräten abgeglichen.
 */
export default function Notiz({ id }: { id: string }) {
  const notiz = useSpeicher((s) => s.notizen[id]);
  const setzen = useSpeicher((s) => s.notizSetzen);
  const [entwurf, setEntwurf] = useState<string | null>(null);
  const feldId = useId();

  if (entwurf !== null) {
    const speichern = (e: FormEvent) => {
      e.preventDefault();
      setzen(id, entwurf);
      setEntwurf(null);
    };
    return (
      <form className={`${styles.notizForm} nicht-drucken`} onSubmit={speichern}>
        <label htmlFor={feldId} className={styles.notizTitel}>
          Unsere Notiz
        </label>
        <textarea
          id={feldId}
          value={entwurf}
          onChange={(e) => setEntwurf(e.target.value)}
          maxLength={MAX_NOTIZ}
          rows={3}
          placeholder="z. B. weniger Salz, 10 Minuten länger backen, Kinder mögen es ohne Zwiebeln"
          autoFocus
        />
        <div className={styles.notizKnoepfe}>
          <button type="submit" className="knopf knopf-haupt">
            Speichern
          </button>
          <button type="button" className="knopf" onClick={() => setEntwurf(null)}>
            Abbrechen
          </button>
          {notiz && (
            <button
              type="button"
              className="knopf knopf-flach"
              onClick={() => {
                setzen(id, "");
                setEntwurf(null);
              }}
            >
              <Trash2 size={18} aria-hidden="true" /> Löschen
            </button>
          )}
        </div>
      </form>
    );
  }

  if (!notiz) {
    return (
      <button type="button" className={`knopf knopf-flach ${styles.notizNeu} nicht-drucken`} onClick={() => setEntwurf("")}>
        <NotebookPen size={18} aria-hidden="true" /> Notiz hinzufügen
      </button>
    );
  }

  return (
    <div className={styles.notiz}>
      <NotebookPen size={18} aria-hidden="true" />
      <div className={styles.notizInhalt}>
        <span className={styles.notizTitel}>Unsere Notiz</span>
        <p className={styles.notizText}>{notiz}</p>
      </div>
      <button
        type="button"
        className="knopf-rund nicht-drucken"
        aria-label="Notiz bearbeiten"
        onClick={() => setEntwurf(notiz)}
      >
        <Pencil size={20} aria-hidden="true" />
      </button>
    </div>
  );
}
