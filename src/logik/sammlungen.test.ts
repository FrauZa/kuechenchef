import { describe, expect, it } from "vitest";
import { filtereSammlungen, LEERER_SAMMLUNGS_FILTER, ordneSammlungen } from "./sammlungen";
import type { Rezept, SammlungsEintrag } from "../types/rezept";

const eintrag = (sammlung: SammlungsEintrag["sammlung"], nummer: number, name: string, extra: Partial<SammlungsEintrag> = {}) =>
  ({
    id: `${sammlung}-${nummer}`,
    sammlung,
    nummer,
    name,
    gehoertZu: [],
    passtAuchZuRezepte: [],
    zutaten: [],
    basiszutaten: [],
    schritte: [],
    tipps: [],
    hinweise: [],
    ...extra,
  }) as SammlungsEintrag;

const alle = [
  eintrag("sossen", 2, "Tomaten-Paprika-Soße", { gruppe: "Tomatensoßen" }),
  eintrag("sossen", 1, "Pilzrahmsoße", { gruppe: "Sahne- & Rahmsoßen", gehoertZu: ["rezept-01"] }),
  eintrag("dips", 1, "Saurer-Sahne-Dip", { zutaten: [{ name: "saure Sahne", mengen: {} }] }),
  eintrag("salate", 1, "Paprika-Gurken-Salat", { salatsosse: "Kräuter-Mayo-Dressing" }),
  eintrag("sossen", 3, "Senf-Sahne-Soße", { gruppe: "Sahne- & Rahmsoßen" }),
];
const rezepte = new Map([["rezept-01", { id: "rezept-01", titel: "Schweinelachssteak mit Miniklößen" } as Rezept]]);
const namen = (l: SammlungsEintrag[]) => l.map((e) => e.name);

describe("filtereSammlungen", () => {
  it("ohne Filter: alles", () => {
    expect(filtereSammlungen(alle, LEERER_SAMMLUNGS_FILTER, rezepte, [])).toHaveLength(5);
  });

  it("nach Sammlung", () => {
    expect(namen(filtereSammlungen(alle, { ...LEERER_SAMMLUNGS_FILTER, art: "dips" }, rezepte, []))).toEqual([
      "Saurer-Sahne-Dip",
    ]);
  });

  it("sucht in Name, Zutaten, Salatsoße und zugehörigem Rezept – ohne Umlaute/Groß-klein", () => {
    const suche = (s: string) => namen(filtereSammlungen(alle, { ...LEERER_SAMMLUNGS_FILTER, suche: s }, rezepte, []));
    expect(suche("paprika")).toEqual(["Tomaten-Paprika-Soße", "Paprika-Gurken-Salat"]);
    expect(suche("SAURE sahne")).toEqual(["Saurer-Sahne-Dip"]);
    expect(suche("krauter mayo")).toEqual(["Paprika-Gurken-Salat"]);
    expect(suche("schweinelachs")).toEqual(["Pilzrahmsoße"]);
    expect(suche("xyz")).toEqual([]);
  });

  it("nur Favoriten", () => {
    const f = { ...LEERER_SAMMLUNGS_FILTER, nurFavoriten: true };
    expect(namen(filtereSammlungen(alle, f, rezepte, ["dips-1"]))).toEqual(["Saurer-Sahne-Dip"]);
  });
});

describe("ordneSammlungen", () => {
  it("Salate, Dips, Soßen – Soßen nach Gruppe, sortiert nach Nummer", () => {
    const abschnitte = ordneSammlungen(alle);
    expect(abschnitte.map((a) => a.art)).toEqual(["salate", "dips", "sossen"]);
    expect(abschnitte[2].gruppen.map((g) => [g.name, namen(g.eintraege)])).toEqual([
      ["Sahne- & Rahmsoßen", ["Pilzrahmsoße", "Senf-Sahne-Soße"]],
      ["Tomatensoßen", ["Tomaten-Paprika-Soße"]],
    ]);
  });

  it("lässt leere Sammlungen weg", () => {
    expect(ordneSammlungen(alle.filter((e) => e.sammlung === "dips")).map((a) => a.art)).toEqual(["dips"]);
  });
});
