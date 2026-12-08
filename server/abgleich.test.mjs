/**
 * Zusammenspiel: mehrere „Geräte“ (Abgleicher aus src/daten/abgleich) mit dem echten Server.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { erstelleServer } from "./kuechenchef-server.mjs";
import { Abgleicher, leererStand } from "../src/daten/abgleich/kern.ts";
import { anmelden, gegenstelle } from "../src/daten/abgleich/verbindung.ts";
import { flach } from "../src/daten/abgleich/flach.ts";
import { leerePersoenlicheDaten } from "../src/daten/standardwerte.ts";
import { bereinigeTag } from "../src/daten/sicherung.ts";

const PASSWORT = "test-passwort";
let ordner;
let server;
let url;

beforeEach(async () => {
  ordner = fs.mkdtempSync(path.join(os.tmpdir(), "kuechenchef-abgleich-"));
  server = erstelleServer({
    passwort: PASSWORT,
    datenDatei: path.join(ordner, "daten.json"),
    protokoll: { info() {}, warn() {}, error() {} },
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  url = `http://127.0.0.1:${server.address().port}`;
});

afterEach(async () => {
  server.liveSchliessen();
  await new Promise((r) => server.close(r));
  fs.rmSync(ordner, { recursive: true, force: true });
});

/** Ein Gerät mit eigenem Speicher und eigener (verstellbarer) Uhr. */
async function geraet(daten = leerePersoenlicheDaten(), { stand = leererStand(), uhr = { t: 1_000 } } = {}) {
  const token = await anmelden(url, PASSWORT);
  const g = {
    daten,
    uhr,
    gespeicherterStand: stand,
    /** Wie ein Tipp in der App: Daten ändern, der Abgleicher bemerkt es */
    aendern(fn) {
      const neu = structuredClone(g.daten);
      fn(neu);
      g.daten = neu;
      g.uhr.t += 10;
      g.abgleicher.lokalGeaendert(g.daten);
    },
    abgleichen: () => g.abgleicher.abgleichen(),
  };
  g.abgleicher = new Abgleicher({
    gegenstelle: gegenstelle(url, token),
    lesen: () => g.daten,
    schreiben: (d) => {
      g.daten = d;
      g.abgleicher?.lokalGeaendert(d); // wie die echte App: der Speicher meldet jede Änderung
    },
    stand,
    standSpeichern: (s) => (g.gespeicherterStand = s),
    jetzt: () => g.uhr.t,
  });
  return g;
}

function neuerPlan(d, id, erstelltAm) {
  d.plaene.unshift({
    id,
    erstelltAm,
    wocheAb: "2026-11-30",
    tage: Array.from({ length: 7 }, (_, i) => bereinigeTag({ geplant: true, rezeptId: `r${i}` }, i)),
  });
  d.aktuellerPlanId = id;
}

describe("Abgleich zwischen Geräten", () => {
  it("erstes Gerät lädt hoch, zweites bekommt alles – Hell/Dunkel bleibt pro Gerät", async () => {
    const start = leerePersoenlicheDaten();
    start.favoriten = ["r1"];
    start.bewertungen = { r1: 5 };
    start.notizen = { r1: "weniger Salz" };
    start.einstellungen.design = "dunkel";
    start.einstellungen.planRegeln.fischProWoche = 2;
    neuerPlan(start, "p1", "2026-11-25T10:00:00.000Z");
    start.einkaufslisten.p1 = { abgehakt: { milch: "1 l" }, eigene: [{ id: "e1", text: "Kaffee", abgehakt: false }] };

    const a = await geraet(start);
    await a.abgleichen();
    expect(a.abgleicher.anzahlAusstehend).toBe(0);

    const b = await geraet();
    await b.abgleichen();
    expect(flach(b.daten)).toEqual(flach(a.daten));
    expect(b.daten.einstellungen.design).toBe("system");
    expect(b.daten.einstellungen.planRegeln.fischProWoche).toBe(2);
    expect(b.abgleicher.anzahlAusstehend).toBe(0); // nichts zurückzusenden
  });

  it("beim ersten Verbinden gewinnt der Server, Eigenes kommt dazu", async () => {
    const a = await geraet();
    a.aendern((d) => {
      d.bewertungen.r1 = 5;
      d.einstellungen.planRegeln.minVegetarisch = 2;
    });
    await a.abgleichen();

    const eigenes = leerePersoenlicheDaten();
    eigenes.bewertungen = { r1: 1, r2: 4 }; // r1 gibt es schon auf dem Server
    eigenes.notizen = { r2: "scharf!" };
    const b = await geraet(eigenes, { uhr: { t: 999_999 } }); // auch eine weit vorgehende Uhr ändert nichts
    await b.abgleichen();
    expect(b.daten.bewertungen).toEqual({ r1: 5, r2: 4 });
    expect(b.daten.einstellungen.planRegeln.minVegetarisch).toBe(2);

    await a.abgleichen();
    expect(a.daten.bewertungen).toEqual({ r1: 5, r2: 4 });
    expect(a.daten.notizen).toEqual({ r2: "scharf!" });
  });

  it("gleichzeitige Änderungen an verschiedenen Dingen bleiben beide erhalten", async () => {
    const a = await geraet();
    a.aendern((d) => neuerPlan(d, "p1", "2026-11-25T10:00:00.000Z"));
    await a.abgleichen();
    const b = await geraet();
    await b.abgleichen();

    // Beide ändern, ohne voneinander zu wissen
    a.aendern((d) => {
      d.plaene[0].tage[0].rezeptId = "montag-neu";
      d.einkaufslisten.p1 = { abgehakt: { milch: "1 l" }, eigene: [] };
    });
    b.aendern((d) => {
      d.plaene[0].tage[1].rezeptId = "dienstag-neu";
      d.einkaufslisten.p1 = { abgehakt: { brot: "1 Stück" }, eigene: [{ id: "e9", text: "Kaffee", abgehakt: false }] };
    });
    await a.abgleichen();
    await b.abgleichen();
    await a.abgleichen();

    for (const g of [a, b]) {
      expect(g.daten.plaene[0].tage[0].rezeptId).toBe("montag-neu");
      expect(g.daten.plaene[0].tage[1].rezeptId).toBe("dienstag-neu");
      expect(g.daten.einkaufslisten.p1.abgehakt).toEqual({ milch: "1 l", brot: "1 Stück" });
      expect(g.daten.einkaufslisten.p1.eigene.map((e) => e.text)).toEqual(["Kaffee"]);
    }
    expect(flach(a.daten)).toEqual(flach(b.daten));
  });

  it("dasselbe geändert: die spätere Änderung gewinnt", async () => {
    const uhr = { t: 1_000 }; // gemeinsame Uhr, damit die Reihenfolge feststeht
    const a = await geraet(undefined, { uhr });
    const b = await geraet(undefined, { uhr });
    a.aendern((d) => (d.notizen.r1 = "zuerst"));
    b.aendern((d) => (d.notizen.r1 = "später"));
    await b.abgleichen(); // die spätere Änderung kommt zuerst an …
    await a.abgleichen(); // … die frühere wird abgelehnt
    await b.abgleichen();
    expect(a.daten.notizen.r1).toBe("später");
    expect(b.daten.notizen.r1).toBe("später");
    expect(a.abgleicher.anzahlAusstehend).toBe(0);
  });

  it("offline gesammelte Änderungen kommen nach, auch nach einem Neustart der App", async () => {
    const a = await geraet();
    await a.abgleichen();

    a.aendern((d) => (d.favoriten = ["r7"]));
    a.aendern((d) => (d.bewertungen.r7 = 4));
    expect(a.abgleicher.anzahlAusstehend).toBe(2);

    // App wird geschlossen und wieder geöffnet: neuer Abgleicher mit dem gespeicherten Stand
    const a2 = await geraet(a.daten, { stand: a.gespeicherterStand, uhr: a.uhr });
    expect(a2.abgleicher.anzahlAusstehend).toBe(2);
    await a2.abgleichen();

    const b = await geraet();
    await b.abgleichen();
    expect(b.daten.favoriten).toEqual(["r7"]);
    expect(b.daten.bewertungen).toEqual({ r7: 4 });
  });

  it("Löschen kommt auf allen Geräten an (Plan samt Einkaufsliste, Favorit, Notiz)", async () => {
    const a = await geraet();
    a.aendern((d) => {
      neuerPlan(d, "p1", "2026-11-25T10:00:00.000Z");
      d.einkaufslisten.p1 = { abgehakt: { milch: "1 l" }, eigene: [{ id: "e1", text: "Kaffee", abgehakt: true }] };
      d.favoriten = ["r1", "r2"];
      d.notizen = { r1: "lecker" };
    });
    await a.abgleichen();
    const b = await geraet();
    await b.abgleichen();
    expect(b.daten.plaene).toHaveLength(1);

    b.aendern((d) => {
      d.plaene = [];
      delete d.einkaufslisten.p1;
      d.aktuellerPlanId = null;
      d.favoriten = ["r2"];
      d.notizen = {};
    });
    await b.abgleichen();
    await a.abgleichen();
    expect(a.daten.plaene).toEqual([]);
    expect(a.daten.einkaufslisten).toEqual({});
    expect(a.daten.aktuellerPlanId).toBeNull();
    expect(a.daten.favoriten).toEqual(["r2"]);
    expect(a.daten.notizen).toEqual({});

    // Ein drittes, neues Gerät bekommt die gelöschten Sachen gar nicht erst
    const c = await geraet();
    await c.abgleichen();
    expect(flach(c.daten)).toEqual(flach(a.daten));
  });

  it("Änderungen während eines laufenden Abgleichs gehen nicht verloren", async () => {
    const a = await geraet();
    await a.abgleichen();
    a.aendern((d) => (d.bewertungen.r1 = 3));
    const laufend = a.abgleichen();
    a.aendern((d) => (d.bewertungen.r1 = 4)); // während die Anfrage unterwegs ist
    await laufend;
    await a.abgleichen();
    expect(a.abgleicher.anzahlAusstehend).toBe(0);

    const b = await geraet();
    await b.abgleichen();
    expect(b.daten.bewertungen.r1).toBe(4);
  });

  it("große Datenmengen werden in Paketen gesendet", async () => {
    const viel = leerePersoenlicheDaten();
    for (let i = 0; i < 1200; i++) viel.bewertungen[`rezept-${i}`] = (i % 5) + 1;
    const a = await geraet(viel);
    await a.abgleichen();
    expect(a.abgleicher.anzahlAusstehend).toBe(0);
    const b = await geraet();
    await b.abgleichen();
    expect(Object.keys(b.daten.bewertungen)).toHaveLength(1200);
  });
});
