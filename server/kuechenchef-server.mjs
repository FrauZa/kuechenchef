/**
 * Küchenchef-Server
 * =================
 * Kleiner Server für die Synology (oder jeden anderen Rechner mit Node.js ab Version 22).
 * Er macht zwei Dinge:
 *
 * 1. Er liefert die App aus (der Inhalt von `dist` liegt im Ordner `app`).
 * 2. Er speichert die gemeinsamen Daten des Haushalts, damit mehrere Geräte
 *    dieselben Wochenpläne, Einkaufslisten, Notizen, Favoriten und Bewertungen sehen.
 *
 * Die Daten liegen als einzelne Einträge vor, z. B. "bewertung:<rezept-id>" → 4.
 * Jeder Eintrag hat einen Zeitpunkt der letzten Änderung ("geaendert", vom Gerät).
 * Schicken zwei Geräte Verschiedenes für denselben Eintrag, gilt die neuere Änderung.
 * Gelöschtes bleibt als Eintrag mit dem Wert null stehen, damit es auch auf
 * Geräten verschwindet, die gerade offline waren.
 *
 * Keine Abhängigkeiten außer Node.js selbst. Alles liegt in einer JSON-Datei.
 */

import { createServer } from "node:http";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const MIN_PASSWORT_LAENGE = 8;

const MAX_KOERPER = 5 * 1024 * 1024; // 5 MB pro Anfrage
const MAX_EINTRAEGE_PRO_ANFRAGE = 5000;
const MAX_SCHLUESSEL_LAENGE = 300;
const FEHLVERSUCHE_FENSTER = 15 * 60 * 1000; // 15 Minuten
const MAX_FEHLVERSUCHE = 5;
const PING_ALLE = 25 * 1000; // hält die Live-Verbindung durch Proxys hindurch offen

// ---------- Hilfsfunktionen ----------

const sha256 = (text) => createHash("sha256").update(text).digest("hex");

/**
 * Ist Änderung a neuer als b?
 * Gleiche Zeitpunkte (sehr selten) entscheidet der Wert, damit alle Geräte zum selben Ergebnis kommen.
 * Dieselbe Regel steht in src/daten/abgleich/kern.ts.
 */
export function istNeuer(a, b) {
  if (!b) return true;
  if (a.geaendert !== b.geaendert) return a.geaendert > b.geaendert;
  return JSON.stringify(a.wert) > JSON.stringify(b.wert);
}

function leereDaten() {
  return { version: 1, nr: 0, passwortKennung: null, sitzungen: [], eintraege: {} };
}

/** Datei lesen. Fehlt sie, wird neu begonnen. Ist sie beschädigt, startet der Server nicht (sonst gingen Daten verloren). */
function ladeDaten(datei) {
  let text;
  try {
    text = fs.readFileSync(datei, "utf8");
  } catch (e) {
    if (e.code === "ENOENT") return leereDaten();
    throw e;
  }
  const d = JSON.parse(text);
  if (!d || typeof d !== "object" || typeof d.eintraege !== "object" || typeof d.nr !== "number") {
    throw new Error(`Die Datei ${datei} ist keine Küchenchef-Datendatei.`);
  }
  return { ...leereDaten(), ...d, sitzungen: Array.isArray(d.sitzungen) ? d.sitzungen : [] };
}

/** Sicher speichern: erst in eine Zwischendatei, dann umbenennen. So ist die Datei nie halb geschrieben. */
function speichereDaten(datei, daten) {
  const zwischen = `${datei}.neu`;
  fs.writeFileSync(zwischen, JSON.stringify(daten));
  fs.renameSync(zwischen, datei);
}

function passwortKennung(passwort, salz = randomBytes(16).toString("hex")) {
  return { salz, hash: sha256(`${salz}:${passwort}`) };
}

function gleich(a, b) {
  const x = Buffer.from(sha256(a));
  const y = Buffer.from(sha256(b));
  return timingSafeEqual(x, y);
}

const warte = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Auslieferung der App ----------

const DATEITYPEN = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

// ---------- Server ----------

/**
 * @param {object} o
 * @param {string} o.passwort        gemeinsames Passwort des Haushalts
 * @param {string} o.datenDatei      Pfad zur JSON-Datei mit den Daten
 * @param {string} [o.appOrdner]     Ordner mit der fertigen App (Inhalt von dist)
 * @param {{ info: Function, warn: Function, error: Function }} [o.protokoll]
 */
export function erstelleServer({ passwort, datenDatei, appOrdner, protokoll = console }) {
  if (typeof passwort !== "string" || passwort.length < MIN_PASSWORT_LAENGE) {
    throw new Error(`Das Passwort muss mindestens ${MIN_PASSWORT_LAENGE} Zeichen lang sein.`);
  }

  fs.mkdirSync(path.dirname(datenDatei), { recursive: true });
  const daten = ladeDaten(datenDatei);

  // Beim Start eine Kopie anlegen – falls doch einmal etwas schiefgeht
  if (fs.existsSync(datenDatei)) fs.copyFileSync(datenDatei, datenDatei.replace(/\.json$/, "") + ".beim-start.json");

  // Passwort geändert? Dann müssen sich alle Geräte neu anmelden.
  const k = daten.passwortKennung;
  if (!k || passwortKennung(passwort, k.salz).hash !== k.hash) {
    if (k) protokoll.info("Passwort wurde geändert – alle Geräte müssen sich neu anmelden.");
    daten.passwortKennung = passwortKennung(passwort);
    daten.sitzungen = [];
    speichereDaten(datenDatei, daten);
  }

  const sitzungen = new Set(daten.sitzungen.map((s) => s.hash));
  const liveKunden = new Set();
  /** IP → Zeitpunkte fehlgeschlagener Anmeldungen */
  const fehlversuche = new Map();

  const speichern = () => {
    daten.sitzungen = daten.sitzungen.filter((s) => sitzungen.has(s.hash));
    speichereDaten(datenDatei, daten);
  };

  // ----- Antworten -----

  const kopfzeilenApi = {
    "Access-Control-Allow-Origin": "*", // Anmeldung läuft über einen Token, nicht über Cookies
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  };

  function json(res, status, inhalt) {
    res.writeHead(status, { ...kopfzeilenApi, "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(inhalt));
  }

  const fehler = (res, status, text) => json(res, status, { fehler: text });

  async function leseKoerper(req) {
    const teile = [];
    let groesse = 0;
    for await (const teil of req) {
      groesse += teil.length;
      if (groesse > MAX_KOERPER) throw Object.assign(new Error("zu gross"), { status: 413 });
      teile.push(teil);
    }
    try {
      return JSON.parse(Buffer.concat(teile).toString("utf8") || "{}");
    } catch {
      throw Object.assign(new Error("kein JSON"), { status: 400 });
    }
  }

  /** IP des Geräts. Hinter dem Reverse Proxy der Synology steht sie im letzten Eintrag von X-Forwarded-For. */
  function ipVon(req) {
    const weitergeleitet = req.headers["x-forwarded-for"];
    if (typeof weitergeleitet === "string" && weitergeleitet.trim()) {
      return weitergeleitet.split(",").at(-1).trim();
    }
    return req.socket.remoteAddress ?? "?";
  }

  function tokenAus(req, url) {
    const kopf = req.headers.authorization;
    if (typeof kopf === "string" && kopf.startsWith("Bearer ")) return kopf.slice(7).trim();
    return url.searchParams.get("token") ?? "";
  }

  const istAngemeldet = (token) => token.length > 0 && sitzungen.has(sha256(token));

  // ----- Anmelden -----

  async function anmelden(req, res) {
    const ip = ipVon(req);
    const jetzt = Date.now();
    const versuche = (fehlversuche.get(ip) ?? []).filter((t) => jetzt - t < FEHLVERSUCHE_FENSTER);
    if (versuche.length >= MAX_FEHLVERSUCHE) {
      return fehler(res, 429, "Zu viele falsche Versuche. Bitte in 15 Minuten noch einmal probieren.");
    }
    const koerper = await leseKoerper(req);
    if (typeof koerper.passwort !== "string" || !gleich(koerper.passwort, passwort)) {
      versuche.push(jetzt);
      fehlversuche.set(ip, versuche);
      protokoll.warn(`Falsches Passwort von ${ip}`);
      await warte(500);
      return fehler(res, 401, "Das Passwort stimmt nicht.");
    }
    fehlversuche.delete(ip);
    const token = randomBytes(32).toString("base64url");
    const hash = sha256(token);
    sitzungen.add(hash);
    daten.sitzungen.push({ hash, erstellt: new Date().toISOString() });
    speichern();
    protokoll.info(`Neues Gerät angemeldet (${ip})`);
    json(res, 200, { token });
  }

  function abmelden(res, token) {
    sitzungen.delete(sha256(token));
    speichern();
    json(res, 200, { ok: true });
  }

  // ----- Einträge -----

  function eintraegeHolen(res, url) {
    const seit = Number(url.searchParams.get("seit") ?? 0) || 0;
    const eintraege = Object.entries(daten.eintraege)
      .filter(([, e]) => e.nr > seit)
      .sort(([, a], [, b]) => a.nr - b.nr)
      .map(([schluessel, e]) => ({ schluessel, wert: e.wert, geaendert: e.geaendert, nr: e.nr }));
    json(res, 200, { stand: daten.nr, eintraege });
  }

  async function eintraegeSenden(req, res) {
    const koerper = await leseKoerper(req);
    const liste = koerper.eintraege;
    if (!Array.isArray(liste) || liste.length > MAX_EINTRAEGE_PRO_ANFRAGE) {
      return fehler(res, 400, "Ungültige Anfrage.");
    }
    for (const e of liste) {
      if (
        !e ||
        typeof e.schluessel !== "string" ||
        e.schluessel.length === 0 ||
        e.schluessel.length > MAX_SCHLUESSEL_LAENGE ||
        typeof e.geaendert !== "number" ||
        !Number.isFinite(e.geaendert) ||
        e.geaendert < 0
      ) {
        return fehler(res, 400, "Ungültiger Eintrag.");
      }
    }

    let geaendert = false;
    const ergebnisse = liste.map(({ schluessel, wert = null, geaendert: zeit }) => {
      const neu = { wert, geaendert: zeit };
      const bisher = daten.eintraege[schluessel];
      if (istNeuer(neu, bisher)) {
        daten.eintraege[schluessel] = { ...neu, nr: ++daten.nr };
        geaendert = true;
        return { schluessel, angenommen: true };
      }
      // Gleich wie auf dem Server (z. B. doppelt gesendet): gilt als angenommen
      if (bisher.geaendert === zeit && JSON.stringify(bisher.wert) === JSON.stringify(wert)) {
        return { schluessel, angenommen: true };
      }
      // Auf dem Server ist etwas Neueres – das bekommt das Gerät zurück
      return { schluessel, angenommen: false, eintrag: { schluessel, wert: bisher.wert, geaendert: bisher.geaendert, nr: bisher.nr } };
    });

    if (geaendert) {
      speichern();
      benachrichtigen();
    }
    json(res, 200, { stand: daten.nr, ergebnisse });
  }

  // ----- Live-Verbindung (Server-Sent Events) -----

  function live(req, res) {
    res.writeHead(200, {
      ...kopfzeilenApi,
      "Content-Type": "text/event-stream; charset=utf-8",
      "X-Accel-Buffering": "no", // Reverse Proxy (nginx) soll nichts zurückhalten
      Connection: "keep-alive",
    });
    res.write(`retry: 10000\nevent: stand\ndata: ${JSON.stringify({ stand: daten.nr })}\n\n`);
    liveKunden.add(res);
    req.on("close", () => liveKunden.delete(res));
  }

  function benachrichtigen() {
    const nachricht = `event: aenderung\ndata: ${JSON.stringify({ stand: daten.nr })}\n\n`;
    for (const res of liveKunden) res.write(nachricht);
  }

  const ping = setInterval(() => {
    for (const res of liveKunden) res.write(": ping\n\n");
  }, PING_ALLE);
  ping.unref();

  // ----- App ausliefern -----

  function statisch(req, res, url) {
    if (!appOrdner) return text(res, 404, "Nicht gefunden");
    let pfad;
    try {
      pfad = decodeURIComponent(url.pathname);
    } catch {
      return text(res, 400, "Ungültige Adresse");
    }
    const wurzel = path.resolve(appOrdner);
    let datei = path.resolve(wurzel, `.${pfad}`);
    if (datei !== wurzel && !datei.startsWith(wurzel + path.sep)) return text(res, 404, "Nicht gefunden");
    try {
      if (fs.statSync(datei).isDirectory()) datei = path.join(datei, "index.html");
      const groesse = fs.statSync(datei).size;
      const unveraenderlich = pfad.startsWith("/assets/");
      res.writeHead(200, {
        "Content-Type": DATEITYPEN[path.extname(datei).toLowerCase()] ?? "application/octet-stream",
        "Content-Length": groesse,
        // Dateien in assets/ haben einen Prüfwert im Namen und ändern sich nie.
        // Alles andere (index.html, sw.js, Rezeptdaten) immer frisch prüfen.
        "Cache-Control": unveraenderlich ? "public, max-age=31536000, immutable" : "no-cache",
        "X-Content-Type-Options": "nosniff",
      });
      if (req.method === "HEAD") return res.end();
      fs.createReadStream(datei).pipe(res);
    } catch {
      text(res, 404, appOrdnerFehlt() ? "Die App fehlt: Bitte den Inhalt von dist in den Ordner app kopieren." : "Nicht gefunden");
    }
  }

  const appOrdnerFehlt = () => !fs.existsSync(path.join(appOrdner, "index.html"));

  function text(res, status, inhalt) {
    res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
    res.end(inhalt);
  }

  // ----- Verteiler -----

  async function behandle(req, res) {
    const url = new URL(req.url ?? "/", "http://localhost");
    const p = url.pathname;

    if (!p.startsWith("/api/")) {
      if (req.method !== "GET" && req.method !== "HEAD") return text(res, 405, "Nicht erlaubt");
      return statisch(req, res, url);
    }

    if (req.method === "OPTIONS") {
      res.writeHead(204, kopfzeilenApi);
      return res.end();
    }

    if (p === "/api/gesund" && req.method === "GET") return json(res, 200, { app: "kuechenchef", ok: true });
    if (p === "/api/anmelden" && req.method === "POST") return anmelden(req, res);

    const token = tokenAus(req, url);
    if (!istAngemeldet(token)) return fehler(res, 401, "Bitte anmelden.");

    if (p === "/api/abmelden" && req.method === "POST") return abmelden(res, token);
    if (p === "/api/eintraege" && req.method === "GET") return eintraegeHolen(res, url);
    if (p === "/api/eintraege" && req.method === "POST") return eintraegeSenden(req, res);
    if (p === "/api/live" && req.method === "GET") return live(req, res);
    return fehler(res, 404, "Unbekannte Adresse.");
  }

  const server = createServer((req, res) => {
    behandle(req, res).catch((e) => {
      const status = e.status ?? 500;
      if (status === 500) protokoll.error(e);
      if (!res.headersSent) fehler(res, status, status === 413 ? "Zu viele Daten auf einmal." : "Da ist etwas schiefgelaufen.");
      else res.end();
    });
  });

  server.on("close", () => clearInterval(ping));
  /** Offene Live-Verbindungen schließen (sonst wartet server.close() ewig). */
  server.liveSchliessen = () => {
    for (const res of liveKunden) res.end();
    liveKunden.clear();
  };
  return server;
}
