import { describe, expect, it } from "vitest";
import type { Menge, Mengen } from "../types/rezept";
import { berechneMenge, formatiereZahl, rundeMenge } from "./mengen";

const m = (roh: string, wert: number | null, einheit = "", ca = false): Menge => ({ roh, wert, einheit, ca });

const reis: Mengen = { 2: m("150 g", 150, "g"), 3: m("225 g", 225, "g"), 4: m("300 g", 300, "g") };

describe("berechneMenge", () => {
  it("nimmt 2, 3, 4 Personen unverändert aus der Tabelle", () => {
    expect(berechneMenge(reis, 3)).toMatchObject({ text: "225 g", wert: 225, umgerechnet: false });
    // auch nicht-proportionale Werte bleiben, wie sie sind
    const mais: Mengen = { 2: m("140 g", 140, "g"), 3: m("285 g", 285, "g"), 4: m("285 g", 285, "g") };
    expect(berechneMenge(mais, 4).text).toBe("285 g");
  });

  it("rechnet 1 Person aus dem 2-Personen-Wert", () => {
    expect(berechneMenge(reis, 1)).toMatchObject({ wert: 75, text: "75 g", umgerechnet: true });
  });

  it("rechnet 5–8 Personen aus dem 4-Personen-Wert", () => {
    expect(berechneMenge(reis, 6)).toMatchObject({ wert: 450, text: "450 g" });
    expect(berechneMenge(reis, 5).wert).toBe(380); // 375 → auf 10 gerundet
  });

  it("Stück, EL und TL auf ½ gerundet", () => {
    const paprika: Mengen = { 2: m("1 Stück", 1, "Stück"), 3: m("2 Stück", 2, "Stück"), 4: m("2 Stück", 2, "Stück") };
    expect(berechneMenge(paprika, 1).text).toBe("½ Stück");
    expect(berechneMenge(paprika, 5).text).toBe("2,5 Stück");
    const oel: Mengen = { 2: m("1 EL", 1, "EL"), 3: m("1,5 EL", 1.5, "EL"), 4: m("2 EL", 2, "EL") };
    expect(berechneMenge(oel, 7).text).toBe("3,5 EL");
  });

  it("behält ca.", () => {
    const k: Mengen = { 2: m("ca. 85 g", 85, "g", true), 3: m("ca. 130 g", 130, "g", true), 4: m("ca. 170 g", 170, "g", true) };
    expect(berechneMenge(k, 8).text).toBe("ca. 340 g");
  });

  it("unbekannte Menge bleibt unbekannt", () => {
    const x: Mengen = { 2: m("–", null), 3: m("–", null), 4: m("–", null) };
    expect(berechneMenge(x, 3)).toMatchObject({ fehlt: true, wert: null });
    expect(berechneMenge(x, 6)).toMatchObject({ fehlt: true });
  });

  it("nimmt bei fehlendem Nachbarwert den nächsten mit Zahl", () => {
    const x: Mengen = { 2: m("100 g", 100, "g"), 3: m("150 g", 150, "g"), 4: m("–", null) };
    expect(berechneMenge(x, 4)).toMatchObject({ wert: 200, umgerechnet: true });
  });

  it("Mengen ohne Zahl werden unverändert angezeigt", () => {
    const thymian: Mengen = { 2: m("einige Zweige", null), 3: m("einige Zweige", null), 4: m("einige Zweige", null) };
    expect(berechneMenge(thymian, 3)).toMatchObject({ text: "einige Zweige", fehlt: false });
    expect(berechneMenge(thymian, 6)).toMatchObject({ text: "einige Zweige", fehlt: false });
  });

  it("Brot: Faktor auf das Grundrezept", () => {
    const mehl: Mengen = { 1: m("250 g", 250, "g") };
    expect(berechneMenge(mehl, 1)).toMatchObject({ text: "250 g", umgerechnet: false });
    expect(berechneMenge(mehl, 0.5).text).toBe("125 g");
    expect(berechneMenge(mehl, 2).text).toBe("500 g");
    const hefe: Mengen = { 1: m("8 g", 8, "g") };
    expect(berechneMenge(hefe, 0.5).text).toBe("4 g");
  });
});

describe("rundeMenge", () => {
  it("g und ml: unter 50 auf ganze, mittel auf 5, groß auf 10", () => {
    expect(rundeMenge(3.3, "g")).toBe(3);
    expect(rundeMenge(0.4, "g")).toBe(1);
    expect(rundeMenge(24, "g")).toBe(24); // Salz beim doppelten Brot
    expect(rundeMenge(46.7, "g")).toBe(47);
    expect(rundeMenge(52.5 * (5 / 3), "g")).toBe(90); // 87,5 → 90
    expect(rundeMenge(1125, "ml")).toBe(1130);
  });

  it("Stück & Co. auf ½, nie 0", () => {
    expect(rundeMenge(1.3, "Stück")).toBe(1.5);
    expect(rundeMenge(0.2, "TL")).toBe(0.5);
  });
});

describe("formatiereZahl", () => {
  it("deutsche Schreibweise", () => {
    expect(formatiereZahl(0.5)).toBe("½");
    expect(formatiereZahl(1.5)).toBe("1,5");
    expect(formatiereZahl(1000)).toBe("1.000");
  });
});
