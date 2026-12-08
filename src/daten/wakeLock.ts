import { useEffect, useState } from "react";

export type WakeLockStatus = "aktiv" | "nicht-verfuegbar" | "aus";

/**
 * Hält den Bildschirm an, solange die Komponente angezeigt wird (Kochmodus).
 * Funktioniert nur über https oder localhost und nicht in jedem Browser.
 * Nach dem Wechsel in eine andere App wird die Sperre neu angefordert.
 */
export function useWakeLock(): WakeLockStatus {
  const [status, setStatus] = useState<WakeLockStatus>("aus");

  useEffect(() => {
    if (!("wakeLock" in navigator)) {
      setStatus("nicht-verfuegbar");
      return;
    }
    let sperre: WakeLockSentinel | null = null;
    let beendet = false;

    const anfordern = async () => {
      try {
        sperre = await navigator.wakeLock.request("screen");
        if (beendet) {
          await sperre.release();
          return;
        }
        setStatus("aktiv");
        sperre.addEventListener("release", () => {
          if (!beendet) setStatus("aus");
        });
      } catch {
        setStatus("nicht-verfuegbar");
      }
    };

    const beiSichtbarkeit = () => {
      if (document.visibilityState === "visible") void anfordern();
    };

    void anfordern();
    document.addEventListener("visibilitychange", beiSichtbarkeit);
    return () => {
      beendet = true;
      document.removeEventListener("visibilitychange", beiSichtbarkeit);
      void sperre?.release();
    };
  }, []);

  return status;
}
