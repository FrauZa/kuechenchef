import { create } from "zustand";
import { nurDaten, useSpeicher } from "../speicher";
import { Abgleicher, leererStand, type AbgleichStand } from "./kern";
import { abmelden, anmelden, gegenstelle, liveAdresse, normalisiereAdresse, pruefeAdresse, ServerFehler } from "./verbindung";

/**
 * Abgleich im Browser
 * ===================
 * Verbindet den Speicher (src/daten/speicher.ts) mit dem Küchenchef-Server:
 * - Jede Änderung wird nach einer halben Sekunde gesendet (offline: sobald wieder Netz da ist).
 * - Eine Live-Verbindung meldet Änderungen anderer Geräte sofort.
 * - Beim Zurückkehren in die App, bei wieder vorhandenem Netz und jede Minute wird nachgesehen.
 */

const SPEICHER_SCHLUESSEL = "kuechenchef-abgleich";
const SENDE_VERZOEGERUNG = 500;
const NACHSEHEN_ALLE = 60_000;
const LIVE_NEUVERSUCH = 30_000;

export type AbgleichZustand = "aus" | "verbindet" | "ok" | "offline" | "anmelden" | "fehler";

interface Status {
  zustand: AbgleichZustand;
  adresse: string | null;
  /** Noch nicht gesendete Änderungen */
  ausstehend: number;
  letzterAbgleich: number | null;
  fehler: string | null;
}

export const useAbgleich = create<Status>(() => ({
  zustand: "aus",
  adresse: null,
  ausstehend: 0,
  letzterAbgleich: null,
  fehler: null,
}));

interface Gespeichert {
  adresse: string;
  token: string;
  stand: AbgleichStand;
}

let gespeichert: Gespeichert | null = null;
let abgleicher: Abgleicher | null = null;
let laeuft = false;
let nochmal = false;
let sendeTimer: ReturnType<typeof setTimeout> | undefined;
let liveTimer: ReturnType<typeof setTimeout> | undefined;
let quelle: EventSource | null = null;
let gestartet = false;

// ---------- Speichern im Browser ----------

function laden(): Gespeichert | null {
  try {
    const x = JSON.parse(localStorage.getItem(SPEICHER_SCHLUESSEL) ?? "null");
    if (!x || typeof x.adresse !== "string" || typeof x.token !== "string" || typeof x.stand !== "object" || !x.stand) return null;
    const s = x.stand;
    return {
      adresse: x.adresse,
      token: x.token,
      stand: {
        stand: typeof s.stand === "number" ? s.stand : 0,
        vollstaendig: s.vollstaendig === true,
        zeiten: s.zeiten && typeof s.zeiten === "object" ? s.zeiten : {},
        ausstehend: Array.isArray(s.ausstehend) ? s.ausstehend.filter((k: unknown) => typeof k === "string") : [],
      },
    };
  } catch {
    return null;
  }
}

function speichern() {
  try {
    if (gespeichert) localStorage.setItem(SPEICHER_SCHLUESSEL, JSON.stringify(gespeichert));
    else localStorage.removeItem(SPEICHER_SCHLUESSEL);
  } catch {
    // Speicher voll oder gesperrt – der Abgleich läuft trotzdem weiter
  }
}

function status(teil: Partial<Status>) {
  useAbgleich.setState({ ...teil, ausstehend: abgleicher?.anzahlAusstehend ?? 0 });
}

// ---------- Abgleichen ----------

/** Jetzt abgleichen (läuft schon einer, folgt direkt danach ein weiterer). */
export async function jetztAbgleichen(): Promise<void> {
  clearTimeout(sendeTimer);
  const a = abgleicher;
  if (!a) return;
  if (laeuft) {
    nochmal = true;
    return;
  }
  laeuft = true;
  if (useAbgleich.getState().zustand !== "ok") status({ zustand: "verbindet" });
  try {
    do {
      nochmal = false;
      await a.abgleichen();
    } while (nochmal && abgleicher === a);
    if (abgleicher === a) status({ zustand: "ok", letzterAbgleich: Date.now(), fehler: null });
  } catch (e) {
    if (abgleicher !== a) return;
    if (e instanceof ServerFehler && e.status === 401) {
      liveSchliessen();
      status({ zustand: "anmelden", fehler: "Bitte gebt das Passwort auf diesem Gerät noch einmal ein." });
    } else if (e instanceof ServerFehler && e.status === 0) {
      status({ zustand: "offline", fehler: null });
    } else {
      status({ zustand: "fehler", fehler: e instanceof Error ? e.message : String(e) });
    }
  } finally {
    laeuft = false;
  }
}

function planeSenden() {
  clearTimeout(sendeTimer);
  sendeTimer = setTimeout(jetztAbgleichen, SENDE_VERZOEGERUNG);
}

// ---------- Live-Verbindung ----------

function liveOeffnen() {
  clearTimeout(liveTimer);
  if (!gespeichert || quelle || document.visibilityState === "hidden" || typeof EventSource === "undefined") return;
  if (useAbgleich.getState().zustand === "anmelden") return;
  const q = new EventSource(liveAdresse(gespeichert.adresse, gespeichert.token));
  quelle = q;
  q.addEventListener("aenderung", () => jetztAbgleichen());
  // Kommt beim (Wieder-)Verbinden: Gibt es inzwischen Neues?
  q.addEventListener("stand", (ev) => {
    try {
      if (JSON.parse((ev as MessageEvent).data).stand !== abgleicher?.stand.stand) jetztAbgleichen();
    } catch {
      jetztAbgleichen();
    }
  });
  q.onerror = () => {
    // Der Browser versucht es selbst erneut. Nur wenn er aufgibt, später neu starten.
    if (q.readyState === EventSource.CLOSED) {
      liveSchliessen();
      liveTimer = setTimeout(liveOeffnen, LIVE_NEUVERSUCH);
    }
  };
}

function liveSchliessen() {
  clearTimeout(liveTimer);
  quelle?.close();
  quelle = null;
}

// ---------- Ein/Aus ----------

function aktivieren() {
  const g = gespeichert;
  if (!g) return;
  abgleicher = new Abgleicher({
    gegenstelle: gegenstelle(g.adresse, g.token),
    lesen: () => nurDaten(useSpeicher.getState()),
    schreiben: (daten) => useSpeicher.setState(daten),
    stand: g.stand,
    standSpeichern: (stand) => {
      if (gespeichert !== g) return;
      g.stand = stand;
      speichern();
    },
  });
  status({ zustand: "verbindet", adresse: g.adresse, fehler: null });
  liveOeffnen();
  void jetztAbgleichen();
}

function stoppen() {
  abgleicher = null;
  clearTimeout(sendeTimer);
  liveSchliessen();
}

/** Beim Start der App einmal aufrufen. */
export function starteAbgleich() {
  if (gestartet) return;
  gestartet = true;
  gespeichert = laden();

  useSpeicher.subscribe((s) => {
    if (abgleicher?.lokalGeaendert(nurDaten(s))) {
      status({});
      planeSenden();
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (!abgleicher) return;
    if (document.visibilityState === "visible") {
      liveOeffnen();
      void jetztAbgleichen();
    } else {
      // App wird verlassen: Ausstehendes sofort senden, Live-Verbindung schließen (spart Akku)
      if (abgleicher.anzahlAusstehend) void jetztAbgleichen();
      liveSchliessen();
    }
  });
  window.addEventListener("online", () => void jetztAbgleichen());
  setInterval(() => {
    if (document.visibilityState === "visible") void jetztAbgleichen();
  }, NACHSEHEN_ALLE);

  if (gespeichert) aktivieren();
}

/** Mit dem Server verbinden. Gibt einen Fehlertext zurück oder null, wenn es geklappt hat. */
export async function verbinden(adresseEingabe: string, passwort: string): Promise<string | null> {
  const adresse = normalisiereAdresse(adresseEingabe, location.protocol);
  if (!adresse) return "Bitte gib die Adresse des Servers ein.";
  if (!(await pruefeAdresse(adresse))) {
    return "Unter dieser Adresse antwortet kein Küchenchef-Server. Stimmt die Adresse, und läuft der Server?";
  }
  let token: string;
  try {
    token = await anmelden(adresse, passwort);
  } catch (e) {
    return e instanceof Error ? e.message : "Anmelden hat nicht geklappt.";
  }
  // Erneute Anmeldung am selben Server: Noch nicht gesendete Änderungen bleiben erhalten
  const stand = gespeichert?.adresse === adresse ? gespeichert.stand : leererStand();
  stoppen();
  gespeichert = { adresse, token, stand };
  speichern();
  aktivieren();
  return null;
}

/** Verbindung trennen. Die Daten bleiben auf diesem Gerät. */
export function trennen() {
  const g = gespeichert;
  stoppen();
  gespeichert = null;
  speichern();
  useAbgleich.setState({ zustand: "aus", adresse: null, ausstehend: 0, letzterAbgleich: null, fehler: null });
  if (g) abmelden(g.adresse, g.token).catch(() => {});
}
