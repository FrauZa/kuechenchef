import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { erstelleServer } from "./kuechenchef-server.mjs";

const PASSWORT = "geheim-genug";
const still = { info() {}, warn() {}, error() {} };

let ordner;
let laufende = [];

beforeEach(() => {
  ordner = fs.mkdtempSync(path.join(os.tmpdir(), "kuechenchef-test-"));
  fs.mkdirSync(path.join(ordner, "app", "assets"), { recursive: true });
  fs.writeFileSync(path.join(ordner, "app", "index.html"), "<!doctype html><title>Küchenchef</title>");
  fs.writeFileSync(path.join(ordner, "app", "assets", "index-abc.js"), "console.log(1)");
  fs.writeFileSync(path.join(ordner, "geheim.txt"), "nicht ausliefern");
});

afterEach(async () => {
  for (const s of laufende) {
    s.liveSchliessen();
    await new Promise((r) => s.close(r));
  }
  laufende = [];
  fs.rmSync(ordner, { recursive: true, force: true });
});

async function starte(passwort = PASSWORT) {
  const server = erstelleServer({
    passwort,
    datenDatei: path.join(ordner, "daten", "kuechenchef-daten.json"),
    appOrdner: path.join(ordner, "app"),
    protokoll: still,
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  laufende.push(server);
  const url = `http://127.0.0.1:${server.address().port}`;
  return { server, url };
}

async function stoppe(server) {
  server.liveSchliessen();
  await new Promise((r) => server.close(r));
  laufende = laufende.filter((s) => s !== server);
}

const post = (url, koerper, token) =>
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(koerper),
  });

async function anmelden(url, passwort = PASSWORT) {
  const r = await post(`${url}/api/anmelden`, { passwort });
  expect(r.status).toBe(200);
  return (await r.json()).token;
}

describe("Küchenchef-Server", () => {
  it("lehnt zu kurze Passwörter ab", () => {
    expect(() => erstelleServer({ passwort: "kurz", datenDatei: path.join(ordner, "d.json") })).toThrow(/mindestens 8/);
  });

  it("meldet sich unter /api/gesund", async () => {
    const { url } = await starte();
    const r = await fetch(`${url}/api/gesund`);
    expect(await r.json()).toEqual({ app: "kuechenchef", ok: true });
  });

  it("ohne Anmeldung gibt es keine Daten", async () => {
    const { url } = await starte();
    expect((await fetch(`${url}/api/eintraege`)).status).toBe(401);
    expect((await fetch(`${url}/api/eintraege`, { headers: { Authorization: "Bearer falsch" } })).status).toBe(401);
    expect((await post(`${url}/api/eintraege`, { eintraege: [] })).status).toBe(401);
    expect((await fetch(`${url}/api/live`)).status).toBe(401);
  });

  it("falsches Passwort → 401, nach 5 Fehlversuchen → 429", async () => {
    const { url } = await starte();
    for (let i = 0; i < 5; i++) expect((await post(`${url}/api/anmelden`, { passwort: "falsch" })).status).toBe(401);
    const r = await post(`${url}/api/anmelden`, { passwort: PASSWORT });
    expect(r.status).toBe(429);
  }, 10_000);

  it("Fehlversuche zählen pro Gerät (letzter Eintrag in X-Forwarded-For)", async () => {
    const { url } = await starte();
    const vonIp = (ip, passwort) =>
      fetch(`${url}/api/anmelden`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Forwarded-For": `1.2.3.4, ${ip}` },
        body: JSON.stringify({ passwort }),
      });
    for (let i = 0; i < 5; i++) await vonIp("10.0.0.1", "falsch");
    expect((await vonIp("10.0.0.1", PASSWORT)).status).toBe(429);
    expect((await vonIp("10.0.0.2", PASSWORT)).status).toBe(200);
  }, 10_000);

  it("speichert Einträge, die neuere Änderung gewinnt", async () => {
    const { url } = await starte();
    const token = await anmelden(url);

    let r = await post(`${url}/api/eintraege`, { eintraege: [{ schluessel: "bewertung:a", wert: 4, geaendert: 100 }] }, token);
    expect((await r.json()).ergebnisse).toEqual([{ schluessel: "bewertung:a", angenommen: true }]);

    // Älter → abgelehnt, der Server schickt seinen Stand zurück
    r = await post(`${url}/api/eintraege`, { eintraege: [{ schluessel: "bewertung:a", wert: 2, geaendert: 50 }] }, token);
    const [abgelehnt] = (await r.json()).ergebnisse;
    expect(abgelehnt.angenommen).toBe(false);
    expect(abgelehnt.eintrag).toMatchObject({ schluessel: "bewertung:a", wert: 4, geaendert: 100 });

    // Genau dasselbe noch einmal (z. B. nach Verbindungsabbruch) → angenommen, ohne neue Nummer
    r = await post(`${url}/api/eintraege`, { eintraege: [{ schluessel: "bewertung:a", wert: 4, geaendert: 100 }] }, token);
    expect((await r.json()).ergebnisse[0].angenommen).toBe(true);

    // Neuer → angenommen; Löschen über null
    r = await post(`${url}/api/eintraege`, { eintraege: [{ schluessel: "bewertung:a", wert: null, geaendert: 200 }] }, token);
    expect((await r.json()).stand).toBe(2);

    const alle = await (await fetch(`${url}/api/eintraege?seit=0`, { headers: { Authorization: `Bearer ${token}` } })).json();
    expect(alle).toEqual({ stand: 2, eintraege: [{ schluessel: "bewertung:a", wert: null, geaendert: 200, nr: 2 }] });
    const nichtsNeues = await (await fetch(`${url}/api/eintraege?seit=2`, { headers: { Authorization: `Bearer ${token}` } })).json();
    expect(nichtsNeues.eintraege).toEqual([]);
  });

  it("bei gleicher Zeit entscheidet der Wert – auf allen Geräten gleich", async () => {
    const { url } = await starte();
    const token = await anmelden(url);
    await post(`${url}/api/eintraege`, { eintraege: [{ schluessel: "x", wert: "a", geaendert: 5 }] }, token);
    const r = await post(`${url}/api/eintraege`, { eintraege: [{ schluessel: "x", wert: "b", geaendert: 5 }] }, token);
    expect((await r.json()).ergebnisse[0].angenommen).toBe(true); // "b" > "a"
    const r2 = await post(`${url}/api/eintraege`, { eintraege: [{ schluessel: "x", wert: "a", geaendert: 5 }] }, token);
    expect((await r2.json()).ergebnisse[0].angenommen).toBe(false);
  });

  it("weist kaputte Anfragen ab", async () => {
    const { url } = await starte();
    const token = await anmelden(url);
    const status = async (koerper) => (await post(`${url}/api/eintraege`, koerper, token)).status;
    expect(await status({})).toBe(400);
    expect(await status({ eintraege: [{ schluessel: "", wert: 1, geaendert: 1 }] })).toBe(400);
    expect(await status({ eintraege: [{ schluessel: "a", wert: 1 }] })).toBe(400);
    expect(await status({ eintraege: [{ schluessel: "a", wert: 1, geaendert: -1 }] })).toBe(400);
    const kaputt = await fetch(`${url}/api/eintraege`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: "{kein json",
    });
    expect(kaputt.status).toBe(400);
  });

  it("Daten und Anmeldungen überstehen einen Neustart", async () => {
    let { server, url } = await starte();
    const token = await anmelden(url);
    await post(`${url}/api/eintraege`, { eintraege: [{ schluessel: "notiz:r1", wert: "weniger Salz", geaendert: 1 }] }, token);
    await stoppe(server);

    ({ url } = await starte());
    const r = await fetch(`${url}/api/eintraege`, { headers: { Authorization: `Bearer ${token}` } });
    expect(r.status).toBe(200);
    expect((await r.json()).eintraege[0]).toMatchObject({ schluessel: "notiz:r1", wert: "weniger Salz" });
    // Beim Start wurde eine Kopie angelegt
    expect(fs.existsSync(path.join(ordner, "daten", "kuechenchef-daten.beim-start.json"))).toBe(true);
  });

  it("neues Passwort meldet alle Geräte ab, die Daten bleiben", async () => {
    let { server, url } = await starte();
    const token = await anmelden(url);
    await post(`${url}/api/eintraege`, { eintraege: [{ schluessel: "favorit:r1", wert: true, geaendert: 1 }] }, token);
    await stoppe(server);

    ({ url } = await starte("ganz-neues-passwort"));
    expect((await fetch(`${url}/api/eintraege`, { headers: { Authorization: `Bearer ${token}` } })).status).toBe(401);
    const neu = await anmelden(url, "ganz-neues-passwort");
    const r = await fetch(`${url}/api/eintraege`, { headers: { Authorization: `Bearer ${neu}` } });
    expect((await r.json()).eintraege).toHaveLength(1);
  });

  it("Abmelden macht den Token ungültig", async () => {
    const { url } = await starte();
    const token = await anmelden(url);
    expect((await post(`${url}/api/abmelden`, {}, token)).status).toBe(200);
    expect((await fetch(`${url}/api/eintraege`, { headers: { Authorization: `Bearer ${token}` } })).status).toBe(401);
  });

  it("startet nicht mit einer beschädigten Datendatei (nichts wird überschrieben)", () => {
    const datei = path.join(ordner, "kaputt.json");
    fs.writeFileSync(datei, "{ halb geschrieben");
    expect(() => erstelleServer({ passwort: PASSWORT, datenDatei: datei, protokoll: still })).toThrow();
    expect(fs.readFileSync(datei, "utf8")).toBe("{ halb geschrieben");
  });

  it("liefert die App aus – aber nichts außerhalb des App-Ordners", async () => {
    const { url } = await starte();
    const start = await fetch(`${url}/`);
    expect(start.status).toBe(200);
    expect(start.headers.get("content-type")).toMatch(/text\/html/);
    expect(start.headers.get("cache-control")).toBe("no-cache");
    expect(await start.text()).toContain("Küchenchef");

    const js = await fetch(`${url}/assets/index-abc.js`);
    expect(js.headers.get("content-type")).toMatch(/javascript/);
    expect(js.headers.get("cache-control")).toMatch(/immutable/);

    expect((await fetch(`${url}/gibtsnicht.js`)).status).toBe(404);
    expect((await fetch(`${url}/..%2Fgeheim.txt`)).status).toBe(404);
    expect((await fetch(`${url}/%2e%2e/geheim.txt`)).status).toBe(404);
  });

  it("meldet Änderungen live an verbundene Geräte", async () => {
    const { url } = await starte();
    const token = await anmelden(url);
    const steuerung = new AbortController();
    const live = await fetch(`${url}/api/live?token=${token}`, { signal: steuerung.signal });
    expect(live.headers.get("content-type")).toMatch(/text\/event-stream/);
    const leser = live.body.getReader();
    const dekodierer = new TextDecoder();
    let text = "";
    const warteAuf = async (teil) => {
      while (!text.includes(teil)) text += dekodierer.decode((await leser.read()).value);
    };

    await warteAuf("event: stand");
    await post(`${url}/api/eintraege`, { eintraege: [{ schluessel: "favorit:r1", wert: true, geaendert: 1 }] }, token);
    await warteAuf("event: aenderung");
    expect(text).toContain('data: {"stand":1}');
    steuerung.abort();
  });
});
