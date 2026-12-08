import { Link } from "react-router";
import { Cloud, CloudAlert, CloudOff, RefreshCw } from "lucide-react";
import { jetztAbgleichen, useAbgleich } from "../daten/abgleich";
import styles from "./AbgleichStatus.module.css";

const aenderungen = (n: number) => `${n} ${n === 1 ? "Änderung wartet" : "Änderungen warten"}`;

/** Kleine Zeile: Ist dieses Gerät mit den anderen abgeglichen? Nichts, wenn der Abgleich aus ist. */
export default function AbgleichStatus() {
  const { zustand, ausstehend } = useAbgleich();

  switch (zustand) {
    case "aus":
      return null;
    case "ok":
      return (
        <p className={styles.status} role="status">
          <Cloud size={16} aria-hidden="true" /> {ausstehend ? "Wird gesendet …" : "Abgeglichen"}
        </p>
      );
    case "verbindet":
      return (
        <p className={styles.status} role="status">
          <RefreshCw size={16} aria-hidden="true" className={styles.dreht} /> Gleiche ab …
        </p>
      );
    case "offline":
      return (
        <p className={`${styles.status} ${styles.offline}`} role="status">
          <CloudOff size={16} aria-hidden="true" /> Offline{ausstehend ? ` – ${aenderungen(ausstehend)}` : ""}
        </p>
      );
    case "anmelden":
      return (
        <p className={`${styles.status} ${styles.problem}`} role="status">
          <CloudAlert size={16} aria-hidden="true" /> Abgleich angehalten –{" "}
          <Link to="/einstellungen">bitte neu anmelden</Link>
        </p>
      );
    case "fehler":
      return (
        <p className={`${styles.status} ${styles.problem}`} role="status">
          <CloudAlert size={16} aria-hidden="true" /> Abgleich gestört
          {ausstehend ? ` (${aenderungen(ausstehend)})` : ""} –{" "}
          <button type="button" className={styles.erneut} onClick={() => void jetztAbgleichen()}>
            erneut versuchen
          </button>
        </p>
      );
  }
}
