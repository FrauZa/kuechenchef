import { describe, expect, it } from "vitest";
import { aufMontag, kuerzlicheRezepte, plusTage, standardWocheAb, tageAusVorlage, tagesDatum } from "./plan";
import type { Wochenplan } from "../types/persoenlich";

describe("Datumshilfen", () => {
  it("standardWocheAb: Montag bleibt, sonst nächster Montag", () => {
    expect(standardWocheAb(new Date(2026, 10, 23))).toBe("2026-11-23"); // Mo
    expect(standardWocheAb(new Date(2026, 10, 20))).toBe("2026-11-23"); // Fr
    expect(standardWocheAb(new Date(2026, 10, 22))).toBe("2026-11-23"); // So
    expect(standardWocheAb(new Date(2026, 10, 24))).toBe("2026-11-30"); // Di
  });

  it("plusTage über den Monatswechsel", () => {
    expect(plusTage("2026-11-30", 7)).toBe("2026-12-07");
  });

  it("aufMontag", () => {
    expect(aufMontag("2026-11-26")).toBe("2026-11-23");
    expect(aufMontag("2026-11-29")).toBe("2026-11-23");
  });

  it("tagesDatum", () => {
    expect(tagesDatum("2026-11-30", 2)).toBe("2.12.");
  });
});

describe("Plan-Hilfen", () => {
  it("tageAusVorlage übernimmt Einstellungen, aber keine Rezepte", () => {
    const vorlage = tageAusVorlage(3);
    vorlage[0] = { ...vorlage[0], personen: 2, zeitlimit: "schnell", rezeptId: "rezept-01", gesperrt: true };
    vorlage[6] = { ...vorlage[6], geplant: false };
    const neu = tageAusVorlage(4, vorlage);
    expect(neu[0]).toMatchObject({ personen: 2, zeitlimit: "schnell", rezeptId: null, gesperrt: false });
    expect(neu[6].geplant).toBe(false);
    expect(neu[1].personen).toBe(3);
  });

  it("kuerzlicheRezepte: die letzten n Pläne ohne den aktuellen", () => {
    const plan = (id: string, rezepte: string[]): Wochenplan => ({
      id,
      erstelltAm: "",
      wocheAb: "",
      tage: tageAusVorlage(3).map((t, i) => ({ ...t, rezeptId: rezepte[i] ?? null })),
    });
    const plaene = [plan("neu", ["a"]), plan("alt1", ["b", "c"]), plan("alt2", ["d"]), plan("alt3", ["e"])];
    expect(kuerzlicheRezepte(plaene, "neu", 2)).toEqual(["b", "c", "d"]);
    expect(kuerzlicheRezepte(plaene, "neu", 0)).toEqual([]);
  });
});
