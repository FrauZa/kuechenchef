// Tests mit echten Word-Dateien aus scripts/beispiele/
// Die Word-Dateien liegen nur auf dem PC (nicht im Repository, siehe .gitignore).
// Fehlen sie, werden diese Tests übersprungen.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { docxZuBloecken } from "./docx.mjs";
import { parseRezept } from "./rezept.mjs";
import { parseSammlung } from "./sammlung.mjs";

const ordner = join(import.meta.dirname, "..", "beispiele");
const vorhanden = existsSync(join(ordner, "Rezept_36_Vollkornbroetchen.docx"));
const beschreibe = vorhanden ? describe : describe.skip;
const lese = async (datei) => docxZuBloecken(readFileSync(join(ordner, datei)));

/** Text eines Schritts als einfacher String, Mengen für die gewählte Personenzahl */
const alsText = (teile, personen = 3) =>
  teile.map((t) => (t.art === "menge" ? t.mengen[personen].roh : t.text)).join("");

beschreibe("Rezept 36 – Brot (Spalte „Menge“, Ruhezeit)", () => {
  let r;
  beforeAll(async () => (r = parseRezept(await lese("Rezept_36_Vollkornbroetchen.docx"))));

  it("Titel und Mengenart", () => {
    expect(r.titel).toBe("Vollkornbrötchen (über Nacht)");
    expect(r.mengenArt).toBe("faktor");
    expect(r.mengenText).toBe("Mengen für ein Blech Brötchen");
  });

  it("Zeit ohne Ruhezeit, aber mit Hinweis", () => {
    expect(r.zeit).toMatchObject({ minuten: 40, mitRuhezeit: true });
  });

  it("Zutaten mit Faktor-Spalte", () => {
    expect(r.zutaten).toHaveLength(6);
    expect(r.zutaten[0].mengen[1]).toMatchObject({ wert: 250, einheit: "g" });
  });

  it("Schritte mit Kurztitel", () => {
    expect(r.schritte.map((s) => s.titel)).toEqual(["Teig", "Ruhen lassen", "Backen"]);
    expect(r.warnungen).toEqual([]);
  });
});

beschreibe("Rezept 01 – Absätze ohne Nummer", () => {
  let r;
  beforeAll(async () => (r = parseRezept(await lese("Rezept_01_Schweinelachssteak_Miniklosse_Pilzrahm.docx"))));

  it("Zutaten mit Kommawerten", () => {
    expect(r.zutaten).toHaveLength(8);
    expect(r.zutaten[0]).toMatchObject({ name: "Mini-Klöße", mengen: { 3: { wert: 562.5, einheit: "g" } } });
  });

  it("eingerückter Absatz gehört zu Schritt 1, letzter Absatz wird Schritt 6", () => {
    expect(r.schritte).toHaveLength(6);
    expect(alsText(r.schritte[0].teile)).toContain("Hitze reduzieren und Miniklöße");
    expect(alsText(r.schritte[5].teile)).toMatch(/^Mit Salz und Pfeffer würzen/);
    expect(r.warnungen.filter((w) => w.art === "zeile")).toHaveLength(2);
  });

  it("Mengen im Text und Basiszutaten", () => {
    expect(alsText(r.schritte[4].teile, 4)).toContain("100 ml Wasser");
    expect(r.basiszutaten).toEqual(["Öl", "Wasser", "Salz", "Pfeffer"]);
  });
});

beschreibe("Rezept 25 – Kurztitel, Zeit mit Klammer, Hinweis", () => {
  let r;
  beforeAll(async () => (r = parseRezept(await lese("Rezept_25_Garnelen_Spaghetti_Porree_Limette.docx"))));

  it("Zeit", () => {
    expect(r.zeit).toEqual({ text: "ca. 25 Min. (plus Auftauzeit für die Garnelen)", minuten: 25, mitRuhezeit: false });
  });

  it("Schritte", () => {
    expect(r.schritte).toHaveLength(6);
    expect(r.schritte[0].titel).toBe("Pasta kochen");
    expect(alsText(r.schritte[3].teile, 2)).toContain("Saft von 2 Limettenspalten");
    expect(alsText(r.schritte[3].teile, 4)).toContain("Saft von 4 Limettenspalten");
  });

  it("Hinweis am Ende", () => {
    expect(r.hinweise).toHaveLength(1);
    expect(alsText(r.hinweise[0])).toMatch(/^Mengen laut Original-Rezeptkarte/);
    expect(r.warnungen).toEqual([]);
  });
});

beschreibe("Rezept 06 – in Word nachbearbeitet", () => {
  let r;
  beforeAll(async () => (r = parseRezept(await lese("Rezept_06_Enchilada_Reispfanne.docx"))));

  it("Sternchen an Tabellenwerten werden entfernt", () => {
    const sahne = r.zutaten.find((z) => z.name.startsWith("saure Sahne"));
    expect(sahne.mengen[3]).toEqual({ roh: "150 g", wert: 150, einheit: "g", ca: false });
    expect(r.zutaten).toHaveLength(12);
  });

  it("Schritte ohne Nummer werden eigene Schritte, mit Warnung", () => {
    expect(r.schritte).toHaveLength(9);
    expect(alsText(r.schritte[2].teile)).toMatch(/^Tomatenmark und Paprikawürfel/);
    expect(r.warnungen.filter((w) => w.art === "zeile")).toHaveLength(3);
  });

  it("kursiver Schlussabsatz ist ein Hinweis, kein Schritt", () => {
    expect(r.hinweise).toHaveLength(1);
    expect(alsText(r.hinweise[0])).toMatch(/^Harissa ist eine scharfe/);
  });
});

beschreibe("Sammlungen", () => {
  it("Dips: 11 Einträge mit Verknüpfungen", async () => {
    const { eintraege, warnungen } = parseSammlung(await lese("Dips.docx"), "dips");
    expect(eintraege).toHaveLength(11);
    expect(eintraege[0]).toMatchObject({
      id: "dips-saurer-sahne-dip",
      nummer: 1,
      name: "Saurer-Sahne-Dip",
      gehoertZu: ["rezept-06"],
      passtAuchZuRezepte: ["rezept-30", "rezept-33"],
    });
    expect(eintraege[0].zutaten[0]).toMatchObject({ name: "saure Sahne", mengen: { 3: { wert: 150 } } });
    expect(eintraege[1].tipps).toHaveLength(1);
    expect(eintraege.every((e) => e.schritte.length > 0)).toBe(true);
    expect(warnungen).toEqual([]);
  });

  it("Salate: Salatsoße und „aus Rezept NN“", async () => {
    const { eintraege } = parseSammlung(await lese("Salate_und_Salatsossen.docx"), "salate");
    expect(eintraege).toHaveLength(10);
    expect(eintraege[0]).toMatchObject({ salatsosse: "Kräuter-Mayo-Dressing", gehoertZu: ["rezept-14"] });
    expect(eintraege.every((e) => e.zutaten.length > 0)).toBe(true);
  });

  it("Soßen: Gruppen und Hinweise", async () => {
    const { eintraege } = parseSammlung(await lese("Sossen.docx"), "sossen");
    expect(eintraege).toHaveLength(17);
    expect(eintraege[0]).toMatchObject({ gruppe: "Sahne- & Rahmsoßen", gehoertZu: ["rezept-01"] });
    // Der verirrte "." in eigener Zeile wird an den Hinweis angehängt
    expect(alsText(eintraege[0].hinweise[0])).toMatch(/fertig gegart\.$/);
    expect(new Set(eintraege.map((e) => e.gruppe)).size).toBeGreaterThan(1);
  });
});
