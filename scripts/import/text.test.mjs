import { describe, expect, it } from "vitest";
import { basisName, parseMenge, parseText, parseZeit, rezeptId, slug } from "./text.mjs";

describe("parseMenge", () => {
  const fall = (text, wert, einheit, ca = false) => expect(parseMenge(text)).toMatchObject({ wert, einheit, ca });

  it("liest die typischen Werte aus den Tabellen", () => {
    fall("250 g", 250, "g");
    fall("1 Stück", 1, "Stück");
    fall("1,5 Stück", 1.5, "Stück");
    fall("½ Stück", 0.5, "Stück");
    fall("52,5 g", 52.5, "g");
    fall("16 ml", 16, "ml");
    fall("1 EL", 1, "EL");
    fall("1 ½ Stück", 1.5, "Stück");
    fall("1/2 TL", 0.5, "TL");
  });

  it("erkennt ca. und behält es", () => {
    fall("ca. 85 g", 85, "g", true);
  });

  it("entfernt Sternchen", () => {
    expect(parseMenge("150 g**")).toEqual({ roh: "150 g", wert: 150, einheit: "g", ca: false });
  });

  it("liest Tausenderpunkte richtig", () => {
    fall("1.000 ml", 1000, "ml");
    fall("1.500 ml", 1500, "ml");
  });

  it("Strich bedeutet: Menge unbekannt", () => {
    expect(parseMenge("–")).toMatchObject({ wert: null, roh: "–" });
    expect(parseMenge("—")).toMatchObject({ wert: null });
    expect(parseMenge("")).toMatchObject({ wert: null });
  });

  it("Text ohne Zahl bleibt als Text erhalten", () => {
    expect(parseMenge("einige Zweige")).toEqual({ roh: "einige Zweige", wert: null, einheit: "", ca: false });
  });

  it("nimmt bei Spannen den größeren Wert", () => {
    fall("1–2 EL", 2, "EL");
  });
});

describe("parseZeit", () => {
  it("liest alle Schreibweisen aus den Rezepten", () => {
    expect(parseZeit("ca. 25 Min.")).toEqual({ text: "ca. 25 Min.", minuten: 25, mitRuhezeit: false });
    expect(parseZeit("30 Min.").minuten).toBe(30);
    expect(parseZeit("25–30 Min.").minuten).toBe(28);
    expect(parseZeit("ca. 25 Min. (plus Auftauzeit für die Garnelen)")).toMatchObject({ minuten: 25, mitRuhezeit: false });
  });

  it("Brot: Arbeitszeit + Backzeit, Ruhezeit nur als Hinweis", () => {
    expect(parseZeit("ca. 20 Min. Arbeitszeit + 8–12 Std. Ruhezeit + ca. 20 Min. Backzeit")).toMatchObject({
      minuten: 40,
      mitRuhezeit: true,
    });
  });

  it("rechnet Stunden in Minuten um", () => {
    expect(parseZeit("1 Std.").minuten).toBe(60);
    expect(parseZeit("1,5 Std.").minuten).toBe(90);
  });

  it("ohne Zahl: minuten = null", () => {
    expect(parseZeit("").minuten).toBeNull();
    expect(parseZeit("je nach Ofen").minuten).toBeNull();
  });
});

describe("parseText", () => {
  it("erkennt Mengen nach dem Muster 2 [3 | 4] und Basiszutaten mit *", () => {
    const { teile, basis } = parseText("Erhitze 1 EL [1,5 EL | 2 EL] Öl* in einer Pfanne.");
    expect(teile).toEqual([
      { art: "text", text: "Erhitze " },
      {
        art: "menge",
        mengen: {
          2: { roh: "1 EL", wert: 1, einheit: "EL", ca: false },
          3: { roh: "1,5 EL", wert: 1.5, einheit: "EL", ca: false },
          4: { roh: "2 EL", wert: 2, einheit: "EL", ca: false },
        },
      },
      { art: "text", text: " " },
      { art: "basis", text: "Öl" },
      { art: "text", text: " in einer Pfanne." },
    ]);
    expect(basis).toEqual(["Öl"]);
  });

  it("Mengen ohne Einheit", () => {
    const { teile } = parseText("Saft von 2 [3 | 4] Limettenspalten");
    expect(teile[1]).toMatchObject({ art: "menge", mengen: { 2: { wert: 2 }, 3: { wert: 3 }, 4: { wert: 4 } } });
  });

  it("Mengen mit Tausenderpunkt", () => {
    const { teile } = parseText("Erhitze 1.000 ml [1.500 ml | 2.000 ml] Wasser");
    expect(teile[1].mengen[3]).toMatchObject({ wert: 1500, einheit: "ml" });
  });

  it("Mengen in Worten", () => {
    const { teile, unerkannt } = parseText("Hälfte [drei Viertel | gesamten] Senf");
    expect(unerkannt).toBe(false);
    expect(teile[0]).toMatchObject({
      art: "menge",
      mengen: { 2: { roh: "Hälfte", wert: null }, 3: { roh: "drei Viertel" }, 4: { roh: "gesamten" } },
    });
  });

  it("meldet nicht erkannte Klammern", () => {
    expect(parseText("Menge [a | b | c] Mehl").unerkannt).toBe(true);
  });

  it("Text ohne Mengen bleibt ein Teil", () => {
    expect(parseText("Paprika würfeln.").teile).toEqual([{ art: "text", text: "Paprika würfeln." }]);
  });
});

describe("Hilfsfunktionen", () => {
  it("rezeptId ist stabil zweistellig", () => {
    expect(rezeptId(7)).toBe("rezept-07");
    expect(rezeptId(36)).toBe("rezept-36");
  });

  it("slug", () => {
    expect(slug("Saurer-Sahne-Dip")).toBe("saurer-sahne-dip");
    expect(slug("Crème-fraîche-Topping")).toBe("creme-fraiche-topping");
    expect(slug("Trüffel-Mayonnaise")).toBe("trueffel-mayonnaise");
  });

  it("basisName fasst Varianten zusammen", () => {
    expect(basisName("Kochwasser")).toBe("Wasser");
    expect(basisName("salzen")).toBe("Salz");
    expect(basisName("Olivenöl")).toBe("Olivenöl");
  });
});
