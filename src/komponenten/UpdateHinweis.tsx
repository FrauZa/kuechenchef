import { useRegisterSW } from "virtual:pwa-register/react";
import { RefreshCw, WifiOff, X } from "lucide-react";
import styles from "./UpdateHinweis.module.css";

/**
 * Meldet den Service Worker an (Offline-Fähigkeit) und zeigt kurze Hinweise:
 * - „Funktioniert jetzt offline“ beim ersten Mal
 * - „Neue Version verfügbar“ nach einem Update (z. B. neue Rezepte) – geladen wird erst auf Knopfdruck
 */
export default function UpdateHinweis() {
  const {
    offlineReady: [offlineBereit, setOfflineBereit],
    needRefresh: [neueVersion, setNeueVersion],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registrierung) {
      // Einmal pro Stunde nach Updates schauen, solange die App offen ist
      if (registrierung) setInterval(() => registrierung.update().catch(() => {}), 60 * 60 * 1000);
    },
  });

  if (!offlineBereit && !neueVersion) return null;

  return (
    <div className={`${styles.hinweis} nicht-drucken`} role="status">
      {neueVersion ? (
        <>
          <RefreshCw size={20} aria-hidden="true" />
          <span className={styles.text}>Neue Version verfügbar (z. B. neue Rezepte).</span>
          <button type="button" className="knopf knopf-haupt" onClick={() => updateServiceWorker(true)}>
            Neu laden
          </button>
        </>
      ) : (
        <>
          <WifiOff size={20} aria-hidden="true" />
          <span className={styles.text}>Die App funktioniert jetzt auch ohne Internet.</span>
        </>
      )}
      <button
        type="button"
        className="knopf-rund"
        aria-label="Hinweis schließen"
        onClick={() => {
          setOfflineBereit(false);
          setNeueVersion(false);
        }}
      >
        <X size={20} aria-hidden="true" />
      </button>
    </div>
  );
}
