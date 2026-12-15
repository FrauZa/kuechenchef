import { describe, expect, it } from "vitest";
import { FORMAT, pruefeRezeptDaten } from "./pruefen";

// Erfundenes Testrezept – echte Rezepte liegen bewusst nicht im Repository.
const testRezept = {
  id: "rezept-01",
  nummer: 1,
  titel: "Testnudeln mit Tomatensoße",
  kategorien: ["Nudeln", "Vegetarisch"],
  zeit: { text: "ca. 20 Min.", minuten: 20, mitRuhezeit: false },
  mengenArt: "personen",
  zutaten: [{ name: "Nudeln", mengen: { 2: { roh: "200 g", wert: 200, einheit: "g", ca: false } } }],
  basiszutaten: ["Salz"],
  schritte: [{ nr: 1, teile: [{ art: "text", text: "Nudeln kochen." }], tipps: [] }],
  tipps: [],
  hinweise: [],
  hauptbestandteile: ["vegetarisch"],
  beilagen: ["nudeln"],
  vegetarisch: true,
  suppe: false,
  backen: false,
  passtDazu: [],
  passtAuchDazu: [],
};
const testDaten = { version: 1, importiertAm: "2026-12-08T10:00:00.000Z", rezepte: [testRezept], sammlungen: [] };
const export_ = (extra: object = {}) => JSON.stringify({ format: FORMAT, ...testDaten, ...extra });

describe("pruefeRezeptDaten", () => {
  it("nimmt die Datei aus npm run export an", () => {
    const d = pruefeRezeptDaten(export_());
    expect(d.rezepte).toHaveLength(1);
    expect(d.rezepte[0].titel).toBe("Testnudeln mit Tomatensoße");
    expect(d.importiertAm).toBe("2026-12-08T10:00:00.000Z");
  });

  it("nimmt auch public/data/rezepte.json aus npm run import an (ohne Kennzeichen, mit BOM)", () => {
    expect(pruefeRezeptDaten(`﻿${JSON.stringify(testDaten)}`).rezepte).toHaveLength(1);
  });

  it("ergänzt fehlende Sammlungen", () => {
    const { sammlungen: _s, ...ohne } = testDaten;
    expect(pruefeRezeptDaten(JSON.stringify(ohne)).sammlungen).toEqual([]);
  });

  it("ergänzt fehlende Listen, z. B. Tipps bei den Schritten", () => {
    const { beilagen: _b, passtDazu: _p, ...rest } = testRezept;
    const schritte = [{ nr: 1, teile: [{ art: "text", text: "Nudeln kochen." }] }];
    const r = pruefeRezeptDaten(export_({ rezepte: [{ ...rest, schritte }] })).rezepte[0];
    expect(r.schritte[0].tipps).toEqual([]);
    expect(r.schritte[0].teile).toHaveLength(1);
    expect(r.beilagen).toEqual([]);
    expect(r.passtDazu).toEqual([]);
  });

  it("nimmt Fotos als Daten-Adresse an", () => {
    const rezepte = [{ ...testRezept, bild: "data:image/jpeg;base64,AAAA" }];
    expect(pruefeRezeptDaten(export_({ rezepte })).rezepte[0].bild).toMatch(/^data:image\/jpeg/);
  });

  it("lehnt Dateien anderer Apps ab", () => {
    const fremd = JSON.stringify({ format: "kuechenhelfer-rezepte", version: 1, rezepte: [{ id: "r01", titel: "X" }] });
    expect(() => pruefeRezeptDaten(fremd)).toThrow(/anderen App/);
  });

  it("lehnt kaputte, leere und unvollständige Dateien ab", () => {
    expect(() => pruefeRezeptDaten("{kein json")).toThrow(/kein lesbares JSON/);
    expect(() => pruefeRezeptDaten("[]")).toThrow(/keine Küchenchef-Rezepte/);
    expect(() => pruefeRezeptDaten(export_({ rezepte: [] }))).toThrow(/keine Rezepte/);
    expect(() => pruefeRezeptDaten(export_({ version: 2 }))).toThrow(/unbekanntes Format/);
    expect(() => pruefeRezeptDaten(export_({ rezepte: [{ ...testRezept, zeit: undefined }] }))).toThrow(/Rezept Nr. 1/);
    const fremdesBild = { ...testRezept, bild: "https://example.com/x.jpg" };
    expect(() => pruefeRezeptDaten(export_({ rezepte: [fremdesBild] }))).toThrow(/Rezept Nr. 1/);
  });
});
