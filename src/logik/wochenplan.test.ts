import { describe, expect, it } from "vitest";
import type { Beilage, Hauptbestandteil, Rezept } from "../types/rezept";
import type { PlanRegeln, PlanTag } from "../types/persoenlich";
import { begruendung, erzeugePlan, pruefePlan, tauscheTag, type PlanKontext } from "./wochenplan";

// ---------- Testdaten ----------

/** Einfacher Zufallsgenerator mit Startwert – damit Tests wiederholbar sind */
function zufallMitStart(start: number) {
  let a = start;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let nr = 0;
function rezept(haupt: Hauptbestandteil[], beilagen: Beilage[], minuten: number, extra: Partial<Rezept> = {}): Rezept {
  nr++;
  return {
    id: `rezept-${String(nr).padStart(2, "0")}`,
    nummer: nr,
    titel: `Rezept ${nr}`,
    kategorien: [],
    zeit: { text: "", minuten, mitRuhezeit: false },
    mengenArt: "personen",
    zutaten: [],
    basiszutaten: [],
    schritte: [],
    tipps: [],
    hinweise: [],
    hauptbestandteile: haupt,
    beilagen,
    vegetarisch: haupt.includes("vegetarisch"),
    suppe: false,
    backen: false,
    passtDazu: [],
    passtAuchDazu: [],
    ...extra,
  };
}

/** Eine Sammlung ähnlich deiner echten: viel Hähnchen/Schwein, wenig Fisch */
function sammlung(): Rezept[] {
  nr = 0;
  return [
    rezept(["haehnchen"], ["nudeln"], 25),
    rezept(["haehnchen"], ["reis"], 30),
    rezept(["haehnchen"], ["kartoffeln"], 40),
    rezept(["haehnchen"], ["nudeln"], 30),
    rezept(["haehnchen"], ["reis"], 20, { suppe: true }),
    rezept(["schwein"], ["kartoffeln"], 25),
    rezept(["schwein"], ["nudeln"], 30),
    rezept(["schwein"], ["gnocchi"], 20),
    rezept(["schwein"], ["kartoffeln"], 35),
    rezept(["schwein", "rind"], [], 25, { suppe: true }),
    rezept(["rind"], ["nudeln"], 30),
    rezept(["rind"], ["kartoffeln"], 50),
    rezept(["rind"], [], 20),
    rezept(["fisch"], ["kartoffeln"], 35),
    rezept(["fisch"], ["nudeln"], 25),
    rezept(["vegetarisch"], [], 30, { suppe: true }),
    rezept(["vegetarisch"], ["nudeln"], 20),
    rezept(["vegetarisch"], ["reis"], 35),
    rezept(["vegetarisch"], [], 45),
    rezept(["sonstiges"], [], 40, { backen: true }), // Brot
  ];
}

const regeln: PlanRegeln = {
  minVegetarisch: 2,
  fischProWoche: 1,
  maxGleicheBeilage: 2,
  maxSuppen: 1,
  letztePlaeneMeiden: 2,
  keinGleicherHauptbestandteilHintereinander: true,
};

function kontext(rezepte: Rezept[], start: number, extra: Partial<PlanKontext> = {}): PlanKontext {
  return {
    rezepte,
    regeln,
    grenzen: { schnellBis: 20, mittelBis: 35 },
    favoriten: [],
    bewertungen: {},
    kuerzlich: [],
    zufall: zufallMitStart(start),
    ...extra,
  };
}

function woche(teil: Partial<PlanTag> = {}): PlanTag[] {
  return Array.from({ length: 7 }, (_, i) => ({
    wochentag: i as PlanTag["wochentag"],
    geplant: true,
    personen: 3,
    zeitlimit: null,
    rezeptId: null,
    gesperrt: false,
    ...teil,
  }));
}

const rezepteImPlan = (tage: PlanTag[], rezepte: Rezept[]) =>
  tage.map((t) => rezepte.find((r) => r.id === t.rezeptId) ?? null);

// ---------- Tests ----------

describe("erzeugePlan – Regeln (über 50 verschiedene Zufallsläufe)", () => {
  const rezepte = sammlung();
  const laeufe = Array.from({ length: 50 }, (_, i) => {
    const ctx = kontext(rezepte, i + 1);
    const tage = erzeugePlan(woche(), ctx);
    return { tage, plan: rezepteImPlan(tage, rezepte), hinweise: pruefePlan(tage, ctx) };
  });

  it("füllt alle 7 Tage", () => {
    for (const l of laeufe) expect(l.plan.every(Boolean)).toBe(true);
  });

  it("kein Rezept doppelt und nie Brot & Backen", () => {
    for (const { plan } of laeufe) {
      expect(new Set(plan.map((r) => r!.id)).size).toBe(7);
      expect(plan.some((r) => r!.backen)).toBe(false);
    }
  });

  it("nicht zweimal dieselbe Hauptzutat hintereinander", () => {
    for (const { plan } of laeufe) {
      for (let i = 0; i < 6; i++) {
        const gleich = plan[i]!.hauptbestandteile.some((h) => plan[i + 1]!.hauptbestandteile.includes(h));
        expect(gleich).toBe(false);
      }
    }
  });

  it("mindestens 2× vegetarisch und 1× Fisch", () => {
    for (const { plan } of laeufe) {
      expect(plan.filter((r) => r!.vegetarisch).length).toBeGreaterThanOrEqual(2);
      expect(plan.filter((r) => r!.hauptbestandteile.includes("fisch")).length).toBeGreaterThanOrEqual(1);
    }
  });

  it("jede Beilage höchstens 2×, höchstens 1 Suppe", () => {
    for (const { plan } of laeufe) {
      for (const b of ["nudeln", "reis", "kartoffeln", "gnocchi"] as Beilage[]) {
        expect(plan.filter((r) => r!.beilagen.includes(b)).length).toBeLessThanOrEqual(2);
      }
      expect(plan.filter((r) => r!.suppe).length).toBeLessThanOrEqual(1);
    }
  });

  it("alle Regeln erfüllt – keine Hinweise", () => {
    for (const { hinweise } of laeufe) expect(hinweise).toEqual([]);
  });

  it("jeder Lauf ergibt eine andere Variante", () => {
    const varianten = new Set(laeufe.map((l) => l.tage.map((t) => t.rezeptId).join()));
    expect(varianten.size).toBeGreaterThan(40);
  });
});

describe("erzeugePlan – Einstellungen und Anpassungen", () => {
  const rezepte = sammlung();

  it("hält Zeitlimits ein (Mo–Fr bis mittel)", () => {
    for (let s = 1; s <= 30; s++) {
      const tage = woche();
      for (let i = 0; i < 5; i++) tage[i].zeitlimit = "mittel";
      const plan = rezepteImPlan(erzeugePlan(tage, kontext(rezepte, s)), rezepte);
      for (let i = 0; i < 5; i++) expect(plan[i]!.zeit.minuten!).toBeLessThanOrEqual(35);
    }
  });

  it("lässt gesperrte und nicht geplante Tage unverändert", () => {
    const tage = woche();
    tage[2] = { ...tage[2], rezeptId: "rezept-14", gesperrt: true };
    tage[5] = { ...tage[5], geplant: false };
    for (let s = 1; s <= 20; s++) {
      const neu = erzeugePlan(tage, kontext(rezepte, s));
      expect(neu[2].rezeptId).toBe("rezept-14");
      expect(neu[5].rezeptId).toBeNull();
      // gesperrter Fisch zählt mit: kein zweiter Pflicht-Fisch nötig, Regeln trotzdem erfüllt
      expect(pruefePlan(neu, kontext(rezepte, s))).toEqual([]);
    }
  });

  it("meidet Rezepte aus den letzten Plänen, wenn möglich", () => {
    const kuerzlich = ["rezept-01", "rezept-02", "rezept-06", "rezept-07", "rezept-11"];
    for (let s = 1; s <= 20; s++) {
      const neu = erzeugePlan(woche(), kontext(rezepte, s, { kuerzlich }));
      expect(neu.some((t) => kuerzlich.includes(t.rezeptId!))).toBe(false);
    }
  });

  it("bevorzugt Favoriten und gut bewertete, meidet schlecht bewertete", () => {
    const zaehle = (id: string, extra: Partial<PlanKontext>) => {
      let n = 0;
      for (let s = 1; s <= 200; s++) if (erzeugePlan(woche(), kontext(rezepte, s, extra)).some((t) => t.rezeptId === id)) n++;
      return n;
    };
    const normal = zaehle("rezept-06", {});
    expect(zaehle("rezept-06", { favoriten: ["rezept-06"] })).toBeGreaterThan(normal * 1.3);
    expect(zaehle("rezept-06", { bewertungen: { "rezept-06": 1 } })).toBeLessThan(normal * 0.5);
  });

  it("kurze Pläne: bei 2 Tagen kein Pflicht-Vegetarisch", () => {
    const tage = woche({ geplant: false });
    tage[0].geplant = true;
    tage[1].geplant = true;
    const ctx = kontext(rezepte, 3);
    const neu = erzeugePlan(tage, ctx);
    expect(neu.filter((t) => t.rezeptId).length).toBe(2);
    expect(pruefePlan(neu, ctx)).toEqual([]);
  });

  it("tauscheTag wählt ein anderes, passendes Rezept und lässt den Rest", () => {
    const ctx = kontext(rezepte, 7);
    const plan = erzeugePlan(woche(), ctx);
    const neu = tauscheTag(plan, 3, ctx)!;
    expect(neu[3].rezeptId).not.toBe(plan[3].rezeptId);
    expect(neu.filter((_, i) => i !== 3).map((t) => t.rezeptId)).toEqual(plan.filter((_, i) => i !== 3).map((t) => t.rezeptId));
    expect(pruefePlan(neu, ctx)).toEqual([]);
  });
});

describe("Regeln lockern, wenn es nicht anders geht", () => {
  it("zu wenig vegetarische Rezepte: Plan wird trotzdem voll, mit Hinweis", () => {
    const rezepte = sammlung().filter((r) => !r.vegetarisch || r.id === "rezept-17");
    const ctx = kontext(rezepte, 1);
    const neu = erzeugePlan(woche(), ctx);
    expect(neu.every((t) => t.rezeptId)).toBe(true);
    const hinweise = pruefePlan(neu, ctx);
    expect(hinweise.map((h) => h.regel)).toEqual(["vegetarisch"]);
    expect(hinweise[0].text).toContain("mindestens 2");
  });

  it("Zeitlimit unmöglich: längeres Gericht mit Hinweis statt leerem Tag", () => {
    const rezepte = sammlung();
    const tage = woche();
    tage.forEach((t) => (t.zeitlimit = "schnell")); // nur 4 planbare Rezepte ≤ 20 Min.
    const ctx = kontext(rezepte, 2);
    const neu = erzeugePlan(tage, ctx);
    expect(neu.every((t) => t.rezeptId)).toBe(true);
    expect(pruefePlan(neu, ctx).some((h) => h.regel === "zeitlimit")).toBe(true);
  });

  it("weniger Rezepte als Tage: doppelt als letzter Ausweg", () => {
    const rezepte = sammlung().slice(0, 3);
    const ctx = kontext(rezepte, 1);
    const neu = erzeugePlan(woche(), ctx);
    expect(neu.every((t) => t.rezeptId)).toBe(true);
    expect(pruefePlan(neu, ctx).some((h) => h.regel === "doppelt")).toBe(true);
  });

  it("ohne Fischrezepte keine Fisch-Pflicht und kein Hinweis", () => {
    const rezepte = sammlung().filter((r) => !r.hauptbestandteile.includes("fisch"));
    const ctx = kontext(rezepte, 4);
    expect(pruefePlan(erzeugePlan(woche(), ctx), ctx)).toEqual([]);
  });
});

describe("begruendung", () => {
  it("fasst Hauptzutaten, Beilagen und Suppen zusammen", () => {
    const rezepte = sammlung();
    const tage = woche();
    ["rezept-17", "rezept-18", "rezept-14", "rezept-01", "rezept-06", "rezept-10", "rezept-03"].forEach(
      (id, i) => (tage[i].rezeptId = id),
    );
    expect(begruendung(tage, rezepte)).toBe(
      "2× vegetarisch, 2× Hähnchen, 2× Schwein, 1× Fisch, 1× Rind · Beilagen: 3× Kartoffeln, 2× Nudeln, 1× Reis · 1× Suppe/Eintopf",
    );
  });
});

describe("Eigene Gerichte (nicht aus den Rezepten)", () => {
  const rezepte = sammlung();
  const gulasch = { titel: "Omas Gulasch", zutaten: ["Rindergulasch"] };

  it("bleiben beim Neu-Vorschlagen stehen", () => {
    const tage = woche();
    tage[2] = { ...tage[2], eigenesGericht: gulasch };
    const neu = erzeugePlan(tage, kontext(rezepte, 5));
    expect(neu[2].eigenesGericht).toEqual(gulasch);
    expect(neu[2].rezeptId).toBeNull();
    expect(neu.filter((t) => t.rezeptId).length).toBe(6);
  });

  it("„Vorschlagen“ für genau diesen Tag ersetzt das eigene Gericht durch ein Rezept", () => {
    const tage = woche();
    tage[2] = { ...tage[2], eigenesGericht: gulasch };
    const neu = tauscheTag(tage, 2, kontext(rezepte, 5))!;
    expect(neu[2].rezeptId).not.toBeNull();
    expect(neu[2].eigenesGericht).toBeUndefined();
  });
});
