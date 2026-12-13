import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import styles from "./Dialog.module.css";

interface Props {
  offen: boolean;
  titel: string;
  onSchliessen: () => void;
  children: ReactNode;
}

/** Auswahlfenster, auf dem Handy als Blatt von unten. Schließen mit ✕, Esc oder Tipp daneben. */
export default function Dialog({ offen, titel, onSchliessen, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  // Aktueller Stand von "offen" – das close-Ereignis kommt verzögert. Wurde das Fenster selbst
  // zugemacht (z. B. beim Wechsel in ein anderes Fenster), darf es den Wechsel nicht rückgängig machen.
  const offenRef = useRef(offen);
  offenRef.current = offen;

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (offen && !d.open) d.showModal();
    if (!offen && d.open) d.close();
  }, [offen]);

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      onClose={() => {
        if (offenRef.current) onSchliessen(); // nur, wenn Esc o. Ä. das Fenster geschlossen hat
      }}
      onClick={(e) => {
        if (e.target === ref.current) onSchliessen(); // Tipp auf den Hintergrund
      }}
      aria-label={titel}
    >
      {offen && (
        <div className={styles.innen}>
          <header className={styles.kopf}>
            <h2>{titel}</h2>
            <button type="button" className="knopf-rund" onClick={onSchliessen} aria-label="Schließen">
              <X size={24} aria-hidden="true" />
            </button>
          </header>
          <div className={styles.inhalt}>{children}</div>
        </div>
      )}
    </dialog>
  );
}
