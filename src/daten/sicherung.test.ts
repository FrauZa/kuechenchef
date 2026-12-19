import { describe, expect, it } from "vitest";
import { bereinigeDaten, bereinigeTag, erstelleSicherung, leseSicherung, sicherungsDateiname } from "./sicherung";
import { leerePersoenlicheDaten, STANDARD_EINSTELLUNGEN } from "./standardwerte";
import type { PersoenlicheDaten } from "../types/persoenlich";

const tag = (i: number) => ({
  wochentag: i,
  geplant: i < 5,
  personen: 2,
  zeitlimit: i === 0 ? "schnell" : null,
  rezeptId: i < 5 ? `rezept-0${i + 1}` : null,
  gesperrt: false,
});

const beispiel = (): PersoenlicheDaten => ({
  ...leerePersoenlicheDaten(),
  favoriten: ["rezept-01", "dips-tomatendip"],
  ausprobieren: ["rezept-03"],
  bewertungen: { "rezept-01": 5, "rezept-02": 2 },
  einstellungen: { ...STANDARD_EINSTELLUNGEN, standardPersonen: 2, design: "dunkel" },
  plaene: [{ id: "p1", erstelltAm: "2026-11-20T10:00:00.000Z", wocheAb: "2026-11-23", tage: [0, 1, 2, 3, 4, 5, 6].map(tag) as never }],
  aktuellerPlanId: "p1",
  einkaufslisten: { p1: { abgehakt: { zwiebel: "2 Stück" }, eigene: [{ id: "e1", text: "Milch", abgehakt: true }] } },
});

describe("Sicherung exportieren und wieder einlesen", () => {
  it("ergibt genau dieselben Daten", () => {
    const daten = beispiel();
    const ergebnis = leseSicherung(erstelleSicherung(daten, new Date("2026-11-20T12:00:00Z")));
    expect(ergebnis.ok).toBe(true);
    if (!ergebnis.ok) return;
    expect(ergebnis.daten).toEqual(daten);
    expect(ergebnis.erstelltAm).toBe("2026-11-20T12:00:00.000Z");
    expect(ergebnis.zusammenfassung).toBe("2 Favoriten, 1× „Neu“, 2 Bewertungen, 1 Wochenplan");
  });

  it("Dateiname mit Datum", () => {
    expect(sicherungsDateiname(new Date(2026, 10, 5))).toBe("kuechenchef-sicherung-2026-11-05.json");
  });
});

describe("leseSicherung lehnt Ungültiges freundlich ab", () => {
  it("kein JSON", () => {
    expect(leseSicherung("hallo")).toEqual({ ok: false, fehler: expect.stringContaining("nicht lesen") });
  });
  it("fremdes JSON", () => {
    expect(leseSicherung('{"a":1}')).toEqual({ ok: false, fehler: "Das ist keine Küchenchef-Sicherung." });
  });
  it("neuere Version", () => {
    const text = JSON.stringify({ app: "kuechenchef-sicherung", version: 2, daten: {} });
    expect(leseSicherung(text)).toEqual({ ok: false, fehler: expect.stringContaining("neueren Version") });
  });
});

describe("bereinigeDaten", () => {
  it("leere oder kaputte Daten → Standardwerte", () => {
    expect(bereinigeDaten(null)).toEqual(leerePersoenlicheDaten());
    expect(bereinigeDaten({ favoriten: "x", plaene: 5 })).toEqual(leerePersoenlicheDaten());
  });

  it("ältere Daten ohne Neu-Markierungen bleiben erhalten", () => {
    const d = bereinigeDaten({ favoriten: ["a", "a", 3] });
    expect(d.favoriten).toEqual(["a"]);
    expect(d.ausprobieren).toEqual([]);
  });

  it("ergänzt fehlende Einstellungen und begrenzt Zahlen", () => {
    const d = bereinigeDaten({
      einstellungen: { standardPersonen: 20, dauer: { schnellBis: 30, mittelBis: 25 }, planRegeln: { maxSuppen: -3 } },
    });
    expect(d.einstellungen.standardPersonen).toBe(8);
    expect(d.einstellungen.dauer).toEqual({ schnellBis: 30, mittelBis: 35 }); // mittel muss größer als schnell sein
    expect(d.einstellungen.planRegeln.maxSuppen).toBe(0);
    expect(d.einstellungen.planRegeln.fischProWoche).toBe(STANDARD_EINSTELLUNGEN.planRegeln.fischProWoche);
    expect(d.einstellungen.design).toBe("system");
  });

  it("verwirft ungültige Bewertungen, Pläne und Listen ohne Plan", () => {
    const d = bereinigeDaten({
      bewertungen: { a: 3, b: 7, c: "5" },
      plaene: [{ id: "p1", wocheAb: "2026-11-23", tage: [] }, { id: "kaputt" }],
      aktuellerPlanId: "gibt-es-nicht",
      einkaufslisten: { p1: {}, weg: { abgehakt: {}, eigene: [] } },
    });
    expect(d.bewertungen).toEqual({ a: 3 });
    expect(d.plaene).toHaveLength(1);
    expect(d.plaene[0].tage).toHaveLength(7); // fehlende Tage werden aufgefüllt
    expect(d.aktuellerPlanId).toBe("p1");
    expect(Object.keys(d.einkaufslisten)).toEqual(["p1"]);
    expect(d.einkaufslisten.p1).toEqual({ abgehakt: {}, eigene: [] });
  });
});

describe("bereinigeTag – Backen & Dessert", () => {
  const basis = { geplant: false, personen: 2, zeitlimit: null, rezeptId: null, gesperrt: false };

  it("behält gültige Extras, auch an freien Tagen", () => {
    const t = bereinigeTag(
      {
        ...basis,
        extras: [
          { id: "a", rezeptId: "brot", menge: 0.5 },
          { id: "b", rezeptId: null, eigenes: { titel: " Torte ", zutaten: ["Sahne", ""] }, menge: 1 },
        ],
      },
      6,
    );
    expect(t.extras).toEqual([
      { id: "a", rezeptId: "brot", menge: 0.5 },
      { id: "b", rezeptId: null, eigenes: { titel: "Torte", zutaten: ["Sahne"] }, menge: 1 },
    ]);
  });

  it("ungültige und doppelte fallen weg, Menge wird begrenzt", () => {
    const t = bereinigeTag(
      {
        ...basis,
        extras: [
          { id: "a", rezeptId: "brot", menge: 99 },
          { id: "a", rezeptId: "brot2", menge: 1 },
          { id: "c", rezeptId: null, eigenes: { titel: " " }, menge: 1 },
          { rezeptId: "ohne-id", menge: 1 },
          { id: "d", rezeptId: "x", menge: "viel" },
          "Quatsch",
        ],
      },
      0,
    );
    expect(t.extras).toEqual([
      { id: "a", rezeptId: "brot", menge: 8 },
      { id: "d", rezeptId: "x", menge: 1 },
    ]);
    expect(bereinigeTag({ ...basis, extras: [] }, 0)).not.toHaveProperty("extras");
  });
});

describe("bereinigeTag – eigene Gerichte", () => {
  const basis = { geplant: true, personen: 2, zeitlimit: null, rezeptId: null, gesperrt: false };

  it("behält Namen und Zutaten (ohne Leerzeilen)", () => {
    const t = bereinigeTag({ ...basis, eigenesGericht: { titel: " Gulasch ", zutaten: ["Rind", " ", 3, "Paprika "] } }, 1);
    expect(t.eigenesGericht).toEqual({ titel: "Gulasch", zutaten: ["Rind", "Paprika"] });
  });

  it("ohne Namen oder neben einem Rezept fällt es weg", () => {
    expect(bereinigeTag({ ...basis, eigenesGericht: { titel: "  ", zutaten: [] } }, 1)).not.toHaveProperty("eigenesGericht");
    expect(bereinigeTag({ ...basis, rezeptId: "r1", eigenesGericht: { titel: "X", zutaten: [] } }, 1)).not.toHaveProperty(
      "eigenesGericht",
    );
  });
});
