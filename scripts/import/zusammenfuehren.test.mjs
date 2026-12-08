import { describe, expect, it } from "vitest";
import { baueRezept, verknuepfe, waehleKopie } from "./zusammenfuehren.mjs";

const inhalt = (titel, extra = {}) => ({
  titel,
  zeit: { text: "ca. 25 Min.", minuten: 25, mitRuhezeit: false },
  mengenArt: "personen",
  zutaten: [],
  basiszutaten: [],
  schritte: [],
  tipps: [],
  hinweise: [],
  warnungen: [],
  ...extra,
});

describe("waehleKopie", () => {
  it("nimmt die zuletzt geänderte Kopie und sammelt alle Ordner", () => {
    const { inhalt: gewaehlt, ordner, warnungen } = waehleKopie([
      { ordner: "Reis", geaendert: new Date("2026-10-13"), inhalt: inhalt("Alt") },
      { ordner: "Mexikanisch & Tortillas", geaendert: new Date("2026-11-20"), inhalt: inhalt("Neu") },
    ]);
    expect(gewaehlt.titel).toBe("Neu");
    expect(ordner).toEqual(["Mexikanisch & Tortillas", "Reis"]);
    expect(warnungen).toHaveLength(1);
    expect(warnungen[0].art).toBe("kopie");
  });

  it("keine Warnung bei gleichen Kopien", () => {
    const { warnungen } = waehleKopie([
      { ordner: "A", geaendert: new Date("2026-10-13"), inhalt: inhalt("Gleich") },
      { ordner: "B", geaendert: new Date("2026-10-14"), inhalt: inhalt("Gleich") },
    ]);
    expect(warnungen).toEqual([]);
  });
});

describe("baueRezept", () => {
  it("leitet Eigenschaften aus den Ordnern ab", () => {
    const r = baueRezept(17, inhalt("Pizza-Suppe"), ["Suppen & Eintöpfe", "Rind", "Schwein"]);
    expect(r.id).toBe("rezept-17");
    expect(r.kategorien).toEqual(["Schwein", "Rind", "Suppen & Eintöpfe"]);
    expect(r.hauptbestandteile).toEqual(["schwein", "rind"]);
    expect(r.suppe).toBe(true);
    expect(r.vegetarisch).toBe(false);
  });

  it("Beilagen und vegetarisch", () => {
    const r = baueRezept(22, inhalt("Girasoli"), ["Nudeln", "Vegetarisch"]);
    expect(r.beilagen).toEqual(["nudeln"]);
    expect(r.vegetarisch).toBe(true);
  });

  it("Brot & Backen ohne Warnung", () => {
    const warnungen = [];
    const r = baueRezept(36, inhalt("Brötchen"), ["Brot & Backen"], {}, warnungen);
    expect(r.backen).toBe(true);
    expect(r.hauptbestandteile).toEqual(["sonstiges"]);
    expect(warnungen).toEqual([]);
  });

  it("ohne Hauptbestandteil gibt es eine Warnung", () => {
    const warnungen = [];
    baueRezept(99, inhalt("Burger"), ["Burger"], {}, warnungen);
    expect(warnungen).toHaveLength(1);
  });

  it("Korrekturen überschreiben die Ordner", () => {
    const r = baueRezept(19, inhalt("Linsen-Bolognese"), ["Nudeln", "Rind"], { hauptbestandteile: ["vegetarisch"] });
    expect(r.hauptbestandteile).toEqual(["vegetarisch"]);
    expect(r.vegetarisch).toBe(true);
  });
});

describe("verknuepfe", () => {
  it("verknüpft in beide Richtungen und meldet fehlende Rezepte", () => {
    const rezepte = [baueRezept(6, inhalt("Reispfanne"), ["Reis"]), baueRezept(30, inhalt("Chili"), ["Rind"])];
    const eintraege = [
      { id: "dips-a", nummer: 1, name: "A", sammlung: "dips", gehoertZu: ["rezept-06"], passtAuchZuRezepte: ["rezept-30", "rezept-77"] },
    ];
    const warnungen = verknuepfe(rezepte, eintraege);
    expect(rezepte[0].passtDazu).toEqual(["dips-a"]);
    expect(rezepte[1].passtAuchDazu).toEqual(["dips-a"]);
    expect(warnungen).toHaveLength(1);
    expect(warnungen[0].text).toContain("rezept-77");
  });
});
