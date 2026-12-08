import type { Gegenstelle, SendeErgebnis, ServerEintrag } from "./kern";

/**
 * Anfragen an den Küchenchef-Server (server/kuechenchef-server.mjs).
 */

export class ServerFehler extends Error {
  /** HTTP-Status, 0 = keine Verbindung */
  status: number;
  constructor(status: number, text: string) {
    super(text);
    this.status = status;
  }
}

const ZEITLIMIT = 20_000;

/** "meinname.synology.me/" → "https://meinname.synology.me" */
export function normalisiereAdresse(eingabe: string, standardProtokoll = "https:"): string {
  let a = eingabe.trim().replace(/\/+$/, "");
  if (a && !/^https?:\/\//i.test(a)) a = `${standardProtokoll}//${a}`;
  return a;
}

async function anfrage<T>(adresse: string, pfad: string, optionen: { token?: string; koerper?: unknown } = {}): Promise<T> {
  const steuerung = new AbortController();
  const zeit = setTimeout(() => steuerung.abort(), ZEITLIMIT);
  let antwort: Response;
  try {
    antwort = await fetch(`${adresse}${pfad}`, {
      method: optionen.koerper === undefined ? "GET" : "POST",
      headers: {
        ...(optionen.token ? { Authorization: `Bearer ${optionen.token}` } : {}),
        ...(optionen.koerper === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: optionen.koerper === undefined ? undefined : JSON.stringify(optionen.koerper),
      signal: steuerung.signal,
      cache: "no-store",
    });
  } catch {
    throw new ServerFehler(0, "Keine Verbindung zum Server.");
  } finally {
    clearTimeout(zeit);
  }
  let inhalt: unknown = null;
  try {
    inhalt = await antwort.json();
  } catch {
    // keine JSON-Antwort, z. B. eine Fehlerseite
  }
  if (!antwort.ok) {
    const text =
      inhalt && typeof inhalt === "object" && "fehler" in inhalt && typeof inhalt.fehler === "string"
        ? inhalt.fehler
        : `Der Server antwortet mit Fehler ${antwort.status}.`;
    throw new ServerFehler(antwort.status, text);
  }
  return inhalt as T;
}

/** Antwortet unter dieser Adresse ein Küchenchef-Server? */
export async function pruefeAdresse(adresse: string): Promise<boolean> {
  try {
    const a = await anfrage<{ app?: string }>(adresse, "/api/gesund");
    return a?.app === "kuechenchef";
  } catch {
    return false;
  }
}

/** Mit dem gemeinsamen Passwort anmelden – gibt den Zugangsschlüssel (Token) für dieses Gerät zurück. */
export async function anmelden(adresse: string, passwort: string): Promise<string> {
  const a = await anfrage<{ token: string }>(adresse, "/api/anmelden", { koerper: { passwort } });
  return a.token;
}

export async function abmelden(adresse: string, token: string): Promise<void> {
  await anfrage(adresse, "/api/abmelden", { token, koerper: {} });
}

export function gegenstelle(adresse: string, token: string): Gegenstelle {
  return {
    holen: (seit) =>
      anfrage<{ stand: number; eintraege: ServerEintrag[] }>(adresse, `/api/eintraege?seit=${seit}`, { token }),
    senden: (eintraege) =>
      anfrage<{ stand: number; ergebnisse: SendeErgebnis[] }>(adresse, "/api/eintraege", { token, koerper: { eintraege } }),
  };
}

export const liveAdresse = (adresse: string, token: string) => `${adresse}/api/live?token=${encodeURIComponent(token)}`;
