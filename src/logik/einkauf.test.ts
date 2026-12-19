import { describe, expect, it } from "vitest";
import config from "../../config/einkauf-gruppen.json";
import {
  alsText,
  berechneEinkauf,
  einkaufsName,
  gruppeFuer,
  istAbgehakt,
  mengeGeaendert,
  zutatSchluessel,
} from "./einkauf";
import type { Menge, Rezept, SammlungsEintrag, Zutat } from "../types/rezept";
import type { Einkaufsliste, PlanTag } from "../types/persoenlich";

const m = (wert: number | null, einheit = "g", roh?: string): Menge => ({
  roh: roh ?? (wert === null ? "–" : `${wert} ${einheit}`),
  wert,
  einheit,
  ca: false,
});
/** Zutat mit Mengen für 2/3/4 Personen (linear) */
const z = (name: string, proPerson: number | null, einheit = "g"): Zutat => ({
  name,
  mengen: {
    2: m(proPerson === null ? null : proPerson * 2, einheit),
    3: m(proPerson === null ? null : proPerson * 3, einheit),
    4: m(proPerson === null ? null : proPerson * 4, einheit),
  },
});

const rezept = (id: string, zutaten: Zutat[], basiszutaten: string[] = [], extra: Partial<Rezept> = {}) =>
  ({ id, titel: id, mengenArt: "personen", zutaten, basiszutaten, ...extra }) as Rezept;

const tag = (i: number, rezeptId: string | null, personen = 2, extra: Partial<PlanTag> = {}): PlanTag => ({
  wochentag: i as PlanTag["wochentag"],
  geplant: true,
  personen,
  zeitlimit: null,
  rezeptId,
  gesperrt: false,
  ...extra,
});

const woche = (...t: PlanTag[]) => t;
const karte = <T extends { id: string }>(...l: T[]) => new Map(l.map((x) => [x.id, x]));

describe("gruppeFuer – mit der echten Stichwortdatei", () => {
  const faelle: [string, string][] = [
    ["Zwiebel", "Obst & Gemüse"],
    ["Frühlingszwiebel", "Obst & Gemüse"],
    ["mehligkochende Kartoffeln", "Obst & Gemüse"],
    ["Hähnchenbrustfilet in Lake", "Fleisch & Fisch"],
    ["Hackfleischzubereitung vom Weiderind", "Fleisch & Fisch"],
    ["Kochsahne leicht", "Kühlregal"],
    ["Sahnejoghurt, Bio", "Kühlregal"],
    ["frische Gnocchi, vorgekocht", "Kühlregal"],
    ["Basmatireis", "Nudeln, Reis & Vorrat"], // nicht „ei“ → Kühlregal
    ["Dinkelmehl Type 630 oder Weizenmehl Type 550", "Nudeln, Reis & Vorrat"],
    ["Kokosmilch", "Nudeln, Reis & Vorrat"], // nicht Milch
    ["Tomatenmark", "Nudeln, Reis & Vorrat"], // nicht Tomate
    ["stückige Tomaten", "Nudeln, Reis & Vorrat"],
    ["Maisstärke", "Nudeln, Reis & Vorrat"],
    ["Tomatenpesto", "Soßen & Würzmittel"], // Wortende zählt
    ["Rinderbrühe", "Soßen & Würzmittel"],
    ["Gewürzmischung „Hello Paprika“", "Gewürze"],
    ["Paprika multicolor", "Obst & Gemüse"],
    ["milder Chili-Mix", "Gewürze"],
    ["Mini-Fladenbrot", "Brot & Backwaren"],
    ["Tortilla-Chips", "Nudeln, Reis & Vorrat"],
    ["Weizentortillas", "Kühlregal"],
    ["Eier", "Kühlregal"],
    ["Pommes Frites", "Sonstiges"],
  ];
  it.each(faelle)("%s → %s", (name, gruppe) => {
    expect(gruppeFuer(name, config)).toBe(gruppe);
  });
});

describe("zutatSchluessel", () => {
  it("ignoriert Groß-/Kleinschreibung, Anführungszeichen und Plural", () => {
    expect(zutatSchluessel("Tomaten")).toBe(zutatSchluessel("tomate"));
    expect(zutatSchluessel("Ofenkartoffeln")).toBe(zutatSchluessel("Ofenkartoffel"));
    expect(zutatSchluessel("Gewürzmischung „Hello Fiesta“")).toBe(zutatSchluessel('Gewürzmischung „Hello Fiesta"'));
    expect(zutatSchluessel("Öl")).toBe("öl");
  });

  it("fasst Varianten mit Klammern oder „, Bio“ zusammen", () => {
    expect(zutatSchluessel("Zwiebel (Hälfte)")).toBe(zutatSchluessel("Zwiebel"));
    expect(zutatSchluessel("Zitrone (oder Limette), gewachst")).toBe(zutatSchluessel("Zitrone, gewachst"));
    expect(zutatSchluessel("saure Sahne, Bio")).toBe(zutatSchluessel("saure Sahne"));
  });

  it("lässt Mengen-Hinweise im Namen weg, behält beschreibende Klammern", () => {
    expect(einkaufsName("Zwiebel (Hälfte)")).toBe("Zwiebel");
    expect(einkaufsName("Petersilie, glatt (halbe Packung)")).toBe("Petersilie, glatt");
    expect(einkaufsName("Bacon (Streifen), nach Belieben")).toBe("Bacon (Streifen)");
    expect(einkaufsName("Salatherz (Romana)")).toBe("Salatherz (Romana)");
  });
});

describe("berechneEinkauf", () => {
  const a = rezept("a", [z("Zwiebel", 0.5, "Stück"), z("Hähnchenbrust", 125), z("Salz", null)], ["Öl", "Pfeffer", "Wasser"]);
  const b = rezept("b", [z("Zwiebeln", 0.5, "Stück"), z("Knoblauch", 5), z("Knoblauch", 1, "Stück"), z("Wasser", 100, "ml")]);

  it("rechnet mit der Personenzahl des Tages und fasst gleiche Zutaten zusammen", () => {
    const liste = berechneEinkauf(woche(tag(0, "a", 2), tag(2, "b", 4)), karte(a, b), new Map(), config);
    const alle = liste.gruppen.flatMap((g) => g.posten);
    const zwiebel = alle.find((p) => p.name === "Zwiebel")!;
    expect(zwiebel.mengenText).toBe("3 Stück"); // 1 (2 Pers.) + 2 (4 Pers.)
    expect(zwiebel.tage).toEqual([0, 2]);
    expect(alle.find((p) => p.name === "Hähnchenbrust")!.mengenText).toBe("250 g");
    expect(liste.gerichte).toBe(2);
  });

  it("zeigt verschiedene Einheiten derselben Zutat in einer Zeile", () => {
    const liste = berechneEinkauf(woche(tag(0, "b", 2)), karte(b), new Map(), config);
    const knoblauch = liste.gruppen.flatMap((g) => g.posten).find((p) => p.name === "Knoblauch")!;
    expect(knoblauch.mengenText).toBe("10 g + 2 Stück");
  });

  it("legt Basiszutaten unter „Vorrat prüfen“ ab und lässt Wasser weg", () => {
    const liste = berechneEinkauf(woche(tag(0, "a"), tag(1, "b")), karte(a, b), new Map(), config);
    expect(liste.vorrat.map((p) => p.name)).toEqual(["Öl", "Pfeffer", "Salz"]);
    const namen = liste.gruppen.flatMap((g) => g.posten.map((p) => p.name));
    expect(namen).not.toContain("Wasser");
    expect(namen).not.toContain("Salz");
  });

  it("ordnet die Gruppen wie in der Stichwortdatei", () => {
    const liste = berechneEinkauf(woche(tag(0, "a")), karte(a), new Map(), config);
    expect(liste.gruppen.map((g) => g.name)).toEqual(["Obst & Gemüse", "Fleisch & Fisch"]);
  });

  it("nimmt Salat/Dip vom Tag mit und ignoriert freie oder leere Tage", () => {
    const dip = { id: "dips-x", zutaten: [z("saure Sahne", 50)], basiszutaten: ["Salz"] } as unknown as SammlungsEintrag;
    const liste = berechneEinkauf(
      woche(tag(0, "a", 2, { beilageId: "dips-x" }), tag(1, "b", 2, { geplant: false }), tag(2, null)),
      karte(a, b),
      karte(dip),
      config,
    );
    const namen = liste.gruppen.flatMap((g) => g.posten.map((p) => p.name));
    expect(namen).toContain("saure Sahne");
    expect(namen).not.toContain("Knoblauch");
    expect(liste.gerichte).toBe(2);
  });

  it("zählt ein Brot-Rezept (Faktor) einmal, unabhängig von der Personenzahl", () => {
    const brot = rezept("brot", [{ name: "Mehl", mengen: { 1: m(500) } }], [], { mengenArt: "faktor" });
    const liste = berechneEinkauf(woche(tag(0, "brot", 4)), karte(brot), new Map(), config);
    expect(liste.gruppen[0].posten[0].mengenText).toBe("500 g");
  });

  it("schreibt große Mengen in kg und hängt Mengen ohne Zahl an", () => {
    const r = rezept("r", [
      z("Mehl", 300),
      { name: "Thymian", mengen: { 2: m(null, "", "einige Zweige"), 4: m(null, "", "einige Zweige") } },
      z("Basilikum", null), // „–“ = Menge unbekannt
    ]);
    const liste = berechneEinkauf(woche(tag(0, "r", 4), tag(1, "r", 2)), karte(r), new Map(), config);
    const alle = liste.gruppen.flatMap((g) => g.posten);
    expect(alle.find((p) => p.name === "Mehl")!.mengenText).toBe("1,8 kg");
    expect(alle.find((p) => p.name === "Thymian")!.mengenText).toBe("einige Zweige");
    expect(alle.find((p) => p.name === "Basilikum")!.mengenText).toBe("");
  });

  it("sortiert eigene Einträge in die passende Gruppe", () => {
    const liste = berechneEinkauf([], new Map(), new Map(), config, [{ id: "1", text: "Milch", abgehakt: false }]);
    expect(liste.gruppen).toEqual([
      { name: "Kühlregal", posten: [expect.objectContaining({ name: "Milch", eigenId: "1" })] },
    ]);
  });
});

describe("Haken und Text", () => {
  const r = rezept("r", [z("Zwiebel", 1, "Stück"), z("Feta", 50)], ["Salz"]);

  it("Haken bleibt nur, solange die Menge gleich ist", () => {
    const zwei = berechneEinkauf(woche(tag(0, "r", 2)), karte(r), new Map(), config);
    const zwiebel = zwei.gruppen[0].posten[0];
    const gespeichert: Einkaufsliste = { abgehakt: { [zwiebel.schluessel]: zwiebel.mengenText }, eigene: [] };
    expect(istAbgehakt(zwiebel, gespeichert)).toBe(true);

    const vier = berechneEinkauf(woche(tag(0, "r", 4)), karte(r), new Map(), config);
    const zwiebelNeu = vier.gruppen[0].posten[0];
    expect(istAbgehakt(zwiebelNeu, gespeichert)).toBe(false);
    expect(mengeGeaendert(zwiebelNeu, gespeichert)).toBe(true);
  });

  it("Text enthält nur offene Einträge", () => {
    const liste = berechneEinkauf(woche(tag(0, "r", 2)), karte(r), new Map(), config);
    const text = alsText("Einkaufsliste", liste, (p) => p.name === "Feta");
    expect(text).toBe("Einkaufsliste\n\nObst & Gemüse\n• Zwiebel – 2 Stück\n\nVorrat prüfen: Salz");
  });
});

describe("Backen & Dessert (Extras)", () => {
  const brot = rezept("brot", [{ name: "Mehl", mengen: { 1: m(500) } }, z("Wasser", 100, "ml")], [], { mengenArt: "faktor" });
  const nachtisch = rezept("pudding", [z("Milch", 250, "ml")]);

  it("zählen mit ihrer Menge – auch an freien Tagen und neben dem Hauptgericht", () => {
    const liste = berechneEinkauf(
      woche(
        tag(0, "pudding", 2, { extras: [{ id: "x", rezeptId: "brot", menge: 2 }] }),
        tag(5, null, 2, { geplant: false, extras: [{ id: "y", rezeptId: "pudding", menge: 4 }] }),
      ),
      karte(brot, nachtisch),
      new Map(),
      config,
    );
    const alle = liste.gruppen.flatMap((g) => g.posten);
    expect(alle.find((p) => p.name === "Mehl")!.mengenText).toBe("1 kg");
    const milch = alle.find((p) => p.name === "Milch")!;
    expect(milch.mengenText).toBe("1,5 l"); // 2 Pers. Hauptgericht + 4 Pers. Extra
    expect(milch.tage).toEqual([0, 5]);
    expect(liste.gerichte).toBe(3);
  });

  it("selbst eingetragene bringen ihre Zutatenzeilen mit", () => {
    const liste = berechneEinkauf(
      woche(
        tag(6, null, 2, {
          geplant: false,
          extras: [{ id: "t", rezeptId: null, eigenes: { titel: "Torte", zutaten: ["400 g Sahne", "Erdbeeren"] }, menge: 1 }],
        }),
      ),
      new Map(),
      new Map(),
      config,
    );
    expect(liste.gruppen.flatMap((g) => g.posten).map((p) => p.name).sort()).toEqual(["400 g Sahne", "Erdbeeren"]);
    expect(liste.gerichte).toBe(1);
  });
});

describe("Eigene Gerichte im Plan", () => {
  const r = rezept("r", [z("Zwiebel", 1, "Stück")]);

  it("bringen ihre Zutatenzeilen mit – gleiche Zeilen an mehreren Tagen werden zu einer", () => {
    const liste = berechneEinkauf(
      woche(
        tag(0, "r", 2),
        tag(1, null, 2, { eigenesGericht: { titel: "Gulasch", zutaten: ["500 g Rindergulasch", "Paprika "] } }),
        tag(3, null, 2, { eigenesGericht: { titel: "Pizza", zutaten: ["paprika", ""] } }),
        tag(4, null, 2, { eigenesGericht: { titel: "Reste essen", zutaten: [] } }),
      ),
      karte(r),
      new Map(),
      config,
    );
    const alle = liste.gruppen.flatMap((g) => g.posten);
    expect(alle.map((p) => p.name).sort()).toEqual(["500 g Rindergulasch", "Paprika", "Zwiebel"]);
    const paprika = alle.find((p) => p.name === "Paprika")!;
    expect(paprika.tage).toEqual([1, 3]);
    expect(paprika.mengenText).toBe("");
    expect(liste.gerichte).toBe(4);
  });

  it("nicht geplante Tage zählen nicht", () => {
    const liste = berechneEinkauf(
      woche(tag(1, null, 2, { geplant: false, eigenesGericht: { titel: "Gulasch", zutaten: ["Rindergulasch"] } })),
      new Map(),
      new Map(),
      config,
    );
    expect(liste.gruppen).toEqual([]);
    expect(liste.gerichte).toBe(0);
  });

  it("Salat/Dip zu einem eigenen Gericht kommt mit auf die Liste", () => {
    const dip = { id: "dip", name: "Dip", zutaten: [z("Quark", 100)], basiszutaten: [] } as unknown as SammlungsEintrag;
    const liste = berechneEinkauf(
      woche(tag(1, null, 2, { eigenesGericht: { titel: "Grillen", zutaten: [] }, beilageId: "dip" })),
      new Map(),
      karte(dip),
      config,
    );
    expect(liste.gruppen.flatMap((g) => g.posten).map((p) => p.name)).toEqual(["Quark"]);
  });

  it("Haken bei Zutaten eigener Gerichte", () => {
    const liste = berechneEinkauf(
      woche(tag(1, null, 2, { eigenesGericht: { titel: "Gulasch", zutaten: ["Rindergulasch"] } })),
      new Map(),
      new Map(),
      config,
    );
    const p = liste.gruppen[0].posten[0];
    expect(istAbgehakt(p, { abgehakt: { [p.schluessel]: p.mengenText }, eigene: [] })).toBe(true);
  });
});
