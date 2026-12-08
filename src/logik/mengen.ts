import type { Menge, Mengen } from "../types/rezept";

/**
 * Mengen-Umrechnung
 * =================
 * - Gibt es einen Wert genau für die gewählte Personenzahl (2, 3, 4 aus der Tabelle),
 *   wird er unverändert übernommen – so wie er in deinem Rezept steht.
 * - Sonst wird vom nächstliegenden vorhandenen Wert proportional umgerechnet
 *   (1 Person aus dem 2-Personen-Wert, 5–8 Personen aus dem 4-Personen-Wert)
 *   und sinnvoll gerundet (siehe `rundeMenge`).
 * - Brot (mengenArt "faktor"): Schlüssel 1 = ein Blech, Ziel = Faktor (½, 1, 2).
 *   Dieselbe Rechnung: Wert × Ziel ÷ Schlüssel.
 * - "ca." bleibt erhalten. Unbekannte Mengen ("–") bleiben unbekannt.
 *   Mengen ohne Zahl ("einige Zweige", "Hälfte") werden unverändert angezeigt.
 */

export interface BerechneteMenge {
  /** Zahlenwert oder null, wenn unbekannt bzw. keine Zahl */
  wert: number | null;
  einheit: string;
  ca: boolean;
  /** Anzeige-Text, z. B. "ca. 85 g", "½ Stück" oder "einige Zweige" */
  text: string;
  /** true = „Menge fehlt“ (in der Vorlage stand "–") */
  fehlt: boolean;
  /** true = umgerechnet (nicht direkt aus der Tabelle) */
  umgerechnet: boolean;
}

/** Rundet sinnvoll je nach Einheit. */
export function rundeMenge(wert: number, einheit: string): number {
  if (wert <= 0) return 0;
  const e = einheit.toLowerCase();
  let gerundet: number;
  if (e === "g" || e === "ml") {
    // kleine Mengen (unter 50) auf ganze g/ml, mittlere auf 5, große auf 10
    if (wert < 50) gerundet = Math.round(wert);
    else if (wert < 250) gerundet = Math.round(wert / 5) * 5;
    else gerundet = Math.round(wert / 10) * 10;
    return Math.max(gerundet, 1);
  }
  if (e === "kg" || e === "l") {
    return Math.max(Math.round(wert * 10) / 10, 0.1);
  }
  // Stück, EL, TL, ohne Einheit und alles andere: auf ½
  return Math.max(Math.round(wert * 2) / 2, 0.5);
}

/** 0,5 → "½", 1,5 → "1,5", 1000 → "1.000" */
export function formatiereZahl(wert: number): string {
  if (wert === 0.5) return "½";
  if (wert === 0.25) return "¼";
  if (wert === 0.75) return "¾";
  return wert.toLocaleString("de-DE", { maximumFractionDigits: 2 });
}

export function formatiereMenge(wert: number, einheit: string, ca = false): string {
  return `${ca ? "ca. " : ""}${formatiereZahl(wert)}${einheit ? ` ${einheit}` : ""}`;
}

const istFehlend = (m: Menge) => m.wert === null && /^[\s–—-]*$/.test(m.roh);

/** Nächstliegender vorhandener Schlüssel – bevorzugt einen mit Zahlenwert, bei Gleichstand den größeren. */
function naechsterSchluessel(mengen: Mengen, ziel: number): number | undefined {
  const schluessel = Object.keys(mengen)
    .map(Number)
    .filter((k) => mengen[k]);
  const sortiert = (liste: number[]) =>
    [...liste].sort((a, b) => Math.abs(a - ziel) - Math.abs(b - ziel) || b - a);
  const mitWert = schluessel.filter((k) => mengen[k]!.wert !== null);
  return sortiert(mitWert.length ? mitWert : schluessel)[0];
}

export function berechneMenge(mengen: Mengen, ziel: number): BerechneteMenge {
  const leer: BerechneteMenge = { wert: null, einheit: "", ca: false, text: "", fehlt: true, umgerechnet: false };

  const genau = mengen[ziel];
  if (genau && genau.wert !== null) {
    return { wert: genau.wert, einheit: genau.einheit, ca: genau.ca, text: genau.roh, fehlt: false, umgerechnet: false };
  }

  const k = naechsterSchluessel(mengen, ziel);
  if (k === undefined) return leer;
  const basis = mengen[k]!;

  if (basis.wert === null) {
    // Keine Zahl: unverändert anzeigen (oder als fehlend markieren)
    const quelle = genau ?? basis;
    return istFehlend(quelle)
      ? leer
      : { wert: null, einheit: "", ca: quelle.ca, text: quelle.roh, fehlt: false, umgerechnet: !genau };
  }

  const wert = rundeMenge((basis.wert * ziel) / k, basis.einheit);
  return {
    wert,
    einheit: basis.einheit,
    ca: basis.ca,
    text: formatiereMenge(wert, basis.einheit, basis.ca),
    fehlt: false,
    umgerechnet: true,
  };
}
