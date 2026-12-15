import { describe, expect, it } from "vitest";
import type { Rezept } from "../types/rezept";
import { filtereRezepte, LEERER_FILTER, sortiereRezepte, type FilterKontext, type RezeptFilter } from "./filter";

function rezept(nummer: number, titel: string, kategorien: string[], minuten: number | null, zutaten: string[] = []): Rezept {
  return {
    id: `rezept-${String(nummer).padStart(2, "0")}`,
    nummer,
    titel,
    kategorien,
    zeit: { text: "", minuten, mitRuhezeit: false },
    mengenArt: "personen",
    zutaten: zutaten.map((name) => ({ name, mengen: {} })),
    basiszutaten: [],
    schritte: [],
    tipps: [],
    hinweise: [],
    hauptbestandteile: [],
    beilagen: [],
    vegetarisch: kategorien.includes("Vegetarisch"),
    suppe: false,
    backen: false,
    passtDazu: [],
    passtAuchDazu: [],
  };
}

const rezepte = [
  rezept(1, "Hähnchen-Pasta", ["Hähnchen", "Nudeln"], 25, ["Penne", "Hähnchenbrust", "Käse"]),
  rezept(2, "Hähnchen mit Reis", ["Hähnchen", "Reis"], 30),
  rezept(3, "Girasoli", ["Vegetarisch", "Nudeln"], 20, ["Girasoli", "Spinat"]),
  rezept(4, "Seelachs mit Stampf", ["Fisch & Meeresfrüchte", "Kartoffeln"], 40),
  rezept(5, "Brötchen", ["Brot & Backen"], null),
];

const kontext: FilterKontext = {
  favoriten: ["rezept-03"],
  ausprobieren: ["rezept-02", "rezept-05"],
  bewertungen: { "rezept-04": 5, "rezept-01": 3 },
  grenzen: { schnellBis: 20, mittelBis: 35 },
};

const filter = (f: Partial<RezeptFilter>) =>
  filtereRezepte(rezepte, { ...LEERER_FILTER, ...f }, kontext).map((r) => r.nummer);

describe("filtereRezepte", () => {
  it("ohne Filter alle", () => {
    expect(filter({})).toEqual([1, 2, 3, 4, 5]);
  });

  it("Suche in Titel und Zutaten, ohne Umlaute, mehrere Wörter", () => {
    expect(filter({ suche: "spinat" })).toEqual([3]);
    expect(filter({ suche: "kase" })).toEqual([1]);
    expect(filter({ suche: "hähnchen reis" })).toEqual([2]);
  });

  it("Kategorien: innerhalb einer Gruppe oder", () => {
    expect(filter({ kategorien: ["Nudeln", "Reis"] })).toEqual([1, 2, 3]);
  });

  it("Kategorien: zwischen Gruppen und", () => {
    expect(filter({ kategorien: ["Hähnchen", "Nudeln"] })).toEqual([1]);
  });

  it("Dauer-Gruppen, unbekannte Zeit fällt raus", () => {
    expect(filter({ dauer: ["schnell"] })).toEqual([3]);
    expect(filter({ dauer: ["mittel", "lang"] })).toEqual([1, 2, 4]);
  });

  it("nur neue zum Ausprobieren", () => {
    expect(filter({ nurNeue: true })).toEqual([2, 5]);
    expect(filter({ nurNeue: true, kategorien: ["Reis"] })).toEqual([2]);
  });

  it("nur Favoriten und nur vegetarisch", () => {
    expect(filter({ nurFavoriten: true })).toEqual([3]);
    expect(filter({ nurVegetarisch: true })).toEqual([3]);
  });
});

describe("sortiereRezepte", () => {
  const sortiert = (s: RezeptFilter["sortierung"]) => sortiereRezepte(rezepte, s, kontext).map((r) => r.nummer);

  it("Titel", () => {
    expect(sortiert("titel")).toEqual([5, 3, 2, 1, 4]);
  });

  it("Dauer aufsteigend und absteigend, unbekannt immer am Ende", () => {
    expect(sortiert("dauer-auf")).toEqual([3, 1, 2, 4, 5]);
    expect(sortiert("dauer-ab")).toEqual([4, 2, 1, 3, 5]);
  });

  it("Bewertung, unbewertet nach Titel dahinter", () => {
    expect(sortiert("bewertung")).toEqual([4, 1, 5, 3, 2]);
  });
});
