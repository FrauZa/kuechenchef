import { describe, expect, it } from "vitest";
import { dauerGruppe, passtZuZeitlimit } from "./dauer";

const grenzen = { schnellBis: 20, mittelBis: 35 };

describe("dauerGruppe", () => {
  it("ordnet die Standardgrenzen richtig zu", () => {
    expect(dauerGruppe(15, grenzen)).toBe("schnell");
    expect(dauerGruppe(20, grenzen)).toBe("schnell");
    expect(dauerGruppe(21, grenzen)).toBe("mittel");
    expect(dauerGruppe(35, grenzen)).toBe("mittel");
    expect(dauerGruppe(36, grenzen)).toBe("lang");
  });

  it("gibt null bei unbekannter Zeit zurück", () => {
    expect(dauerGruppe(null, grenzen)).toBeNull();
  });

  it("berücksichtigt geänderte Grenzen", () => {
    expect(dauerGruppe(18, { schnellBis: 15, mittelBis: 30 })).toBe("mittel");
  });
});

describe("passtZuZeitlimit", () => {
  it("erlaubt kürzere oder gleiche Gruppen", () => {
    expect(passtZuZeitlimit("schnell", "mittel")).toBe(true);
    expect(passtZuZeitlimit("mittel", "mittel")).toBe(true);
    expect(passtZuZeitlimit("lang", "mittel")).toBe(false);
  });

  it("ohne Limit passt alles", () => {
    expect(passtZuZeitlimit("lang", null)).toBe(true);
  });
});
