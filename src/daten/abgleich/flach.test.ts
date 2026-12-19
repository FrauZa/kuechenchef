import { describe, expect, it } from "vitest";
import { flach, unterschiede, wendeAn, type Aenderung } from "./flach";
import { leerePersoenlicheDaten } from "../standardwerte";
import { bereinigeTag } from "../sicherung";
import type { PersoenlicheDaten, Wochenplan } from "../../types/persoenlich";

function plan(id: string, erstelltAm: string, wocheAb: string): Wochenplan {
  return {
    id,
    erstelltAm,
    wocheAb,
    tage: Array.from({ length: 7 }, (_, i) => ({
      ...bereinigeTag(undefined, i),
      geplant: i < 5,
      rezeptId: i < 5 ? `rezept-${i}` : null,
      personen: 2 + (i % 3),
      ...(i === 1 ? { beilageId: "salat-1", gesperrt: true } : {}),
      ...(i === 4 ? { rezeptId: null, eigenesGericht: { titel: "Pizza", zutaten: ["Mehl", "Mozzarella"] } } : {}),
      ...(i === 6
        ? {
            extras: [
              { id: "x1", rezeptId: "rezept-brot", menge: 2 },
              { id: "x2", rezeptId: null, eigenes: { titel: "Käsekuchen", zutaten: ["Quark"] }, menge: 1 },
            ],
          }
        : {}),
    })),
  };
}

function beispiel(): PersoenlicheDaten {
  const d = leerePersoenlicheDaten();
  d.favoriten = ["rezept-3", "dip-1", "rezept-1"];
  d.ausprobieren = ["rezept-2", "rezept-4"];
  d.bewertungen = { "rezept-1": 5, "rezept-2": 3 };
  d.notizen = { "rezept-1": "weniger Salz\n10 Min. länger" };
  d.einstellungen.planRegeln.minVegetarisch = 3;
  d.einstellungen.standardPersonen = 4;
  d.einstellungen.design = "dunkel";
  d.plaene = [plan("p2", "2026-11-20T10:00:00.000Z", "2026-11-23"), plan("p1", "2026-11-13T10:00:00.000Z", "2026-11-16")];
  d.aktuellerPlanId = "p2";
  d.einkaufslisten = {
    p2: {
      abgehakt: { "milch": "1 l", "zwiebel:rot": "2 Stück" },
      eigene: [
        { id: "e1", text: "Kaffee", abgehakt: false },
        { id: "e2", text: "Spülmittel", abgehakt: true },
      ],
    },
  };
  return d;
}

/** Alle Einträge als Änderungsliste – so, wie sie ein neues Gerät vom Server bekommt. */
const alsAenderungen = (d: PersoenlicheDaten): Aenderung[] =>
  [...flach(d)].map(([schluessel, json]) => ({ schluessel, wert: JSON.parse(json) }));

describe("flach / wendeAn", () => {
  it("ein leeres Gerät bekommt durch alle Einträge genau dieselben Daten", () => {
    const quelle = beispiel();
    const ziel = wendeAn(leerePersoenlicheDaten(), alsAenderungen(quelle));
    expect(flach(ziel)).toEqual(flach(quelle));
    expect(ziel.plaene.map((p) => p.id)).toEqual(["p2", "p1"]);
    expect(ziel.favoriten).toEqual(quelle.favoriten);
    expect(ziel.ausprobieren).toEqual(quelle.ausprobieren);
    expect(ziel.einkaufslisten.p2.eigene.map((e) => e.text)).toEqual(["Kaffee", "Spülmittel"]);
    expect(ziel.plaene[0].tage[4].eigenesGericht).toEqual({ titel: "Pizza", zutaten: ["Mehl", "Mozzarella"] });
    expect(ziel.plaene[0].tage[6].extras).toEqual(quelle.plaene[0].tage[6].extras);
  });

  it("Hell/Dunkel wird nicht abgeglichen", () => {
    const ziel = wendeAn(leerePersoenlicheDaten(), alsAenderungen(beispiel()));
    expect(ziel.einstellungen.design).toBe("system");
    expect(ziel.einstellungen.planRegeln.minVegetarisch).toBe(3);
    expect(ziel.einstellungen.standardPersonen).toBe(4);
  });

  it("Reihenfolge egal: Tage und Haken vor ihrem Plan gehen nicht verloren", () => {
    const rueckwaerts = alsAenderungen(beispiel()).reverse();
    const ziel = wendeAn(leerePersoenlicheDaten(), rueckwaerts);
    expect(flach(ziel)).toEqual(flach(beispiel()));
  });

  it("Zutaten-Schlüssel mit Doppelpunkt bleiben heil", () => {
    const ziel = wendeAn(leerePersoenlicheDaten(), alsAenderungen(beispiel()));
    expect(ziel.einkaufslisten.p2.abgehakt["zwiebel:rot"]).toBe("2 Stück");
  });

  it("erkennt Änderungen, neue und gelöschte Einträge", () => {
    const alt = beispiel();
    const neu = structuredClone(alt);
    neu.bewertungen["rezept-1"] = 4; // geändert
    delete neu.notizen["rezept-1"]; // gelöscht
    neu.favoriten.push("rezept-9"); // neu
    neu.plaene[0].tage[2].rezeptId = "rezept-7";
    expect(unterschiede(flach(alt), flach(neu)).sort()).toEqual(
      ["bewertung:rezept-1", "favorit:rezept-9", "notiz:rezept-1", "tag:p2:2"].sort(),
    );
    expect(unterschiede(flach(alt), flach(structuredClone(alt)))).toEqual([]);
  });

  it("Löschen (null) entfernt Favorit, Neu-Markierung, Bewertung, Notiz, Haken und eigenen Eintrag", () => {
    const ziel = wendeAn(beispiel(), [
      { schluessel: "favorit:dip-1", wert: null },
      { schluessel: "ausprobieren:rezept-4", wert: null },
      { schluessel: "bewertung:rezept-2", wert: null },
      { schluessel: "notiz:rezept-1", wert: null },
      { schluessel: "haken:p2:milch", wert: null },
      { schluessel: "eintrag:p2:e1", wert: null },
    ]);
    expect(ziel.favoriten).toEqual(["rezept-3", "rezept-1"]);
    expect(ziel.ausprobieren).toEqual(["rezept-2"]);
    expect(ziel.bewertungen).toEqual({ "rezept-1": 5 });
    expect(ziel.notizen).toEqual({});
    expect(ziel.einkaufslisten.p2.abgehakt).toEqual({ "zwiebel:rot": "2 Stück" });
    expect(ziel.einkaufslisten.p2.eigene.map((e) => e.id)).toEqual(["e2"]);
  });

  it("ein gelöschter Plan nimmt seine Einkaufsliste mit", () => {
    const ziel = wendeAn(beispiel(), [{ schluessel: "plan:p2", wert: null }]);
    expect(ziel.plaene.map((p) => p.id)).toEqual(["p1"]);
    expect(ziel.einkaufslisten.p2).toBeUndefined();
  });

  it("neuer Plan wird nach Erstellungszeit einsortiert (neuester zuerst)", () => {
    const ziel = wendeAn(beispiel(), [
      { schluessel: "plan:p3", wert: { erstelltAm: "2026-11-25T08:00:00.000Z", wocheAb: "2026-11-30" } },
      { schluessel: "plan:p0", wert: { erstelltAm: "2026-11-01T08:00:00.000Z", wocheAb: "2026-11-02" } },
    ]);
    expect(ziel.plaene.map((p) => p.id)).toEqual(["p3", "p2", "p1", "p0"]);
    expect(ziel.plaene[0].tage).toHaveLength(7);
  });

  it("ungültige Werte werden übersprungen oder bereinigt", () => {
    const ziel = wendeAn(beispiel(), [
      { schluessel: "bewertung:rezept-1", wert: 9 }, // ungültig → Bewertung weg
      { schluessel: "notiz:rezept-5", wert: "   " }, // leer → keine Notiz
      { schluessel: "plan:kaputt", wert: { wocheAb: "nächste Woche" } }, // ungültig → kein Plan
      { schluessel: "tag:p2:9", wert: { geplant: true } }, // Tag gibt es nicht
      { schluessel: "haken:gibtsnicht:milch", wert: "1 l" }, // Plan fehlt
      { schluessel: "etwasNeues:x", wert: 1 }, // aus einer späteren Version
      { schluessel: "tag:p2:0", wert: { personen: 99, zeitlimit: "blitz" } },
    ]);
    expect(ziel.bewertungen["rezept-1"]).toBeUndefined();
    expect(ziel.notizen["rezept-5"]).toBeUndefined();
    expect(ziel.plaene.map((p) => p.id)).toEqual(["p2", "p1"]);
    expect(ziel.einkaufslisten.gibtsnicht).toBeUndefined();
    expect(ziel.plaene[0].tage[0].personen).toBe(8);
    expect(ziel.plaene[0].tage[0].zeitlimit).toBeNull();
  });

  it("verändert die Originaldaten nicht", () => {
    const d = beispiel();
    const vorher = JSON.stringify(d);
    wendeAn(d, [{ schluessel: "plan:p2", wert: null }, { schluessel: "favorit:neu", wert: true }]);
    expect(JSON.stringify(d)).toBe(vorher);
  });
});
