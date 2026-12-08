import { describe, expect, it } from "vitest";
import { Abgleicher, istNeuer, leererStand, type Gegenstelle, type ServerEintrag } from "./kern";
import { leerePersoenlicheDaten } from "../standardwerte";
import type { PersoenlicheDaten } from "../../types/persoenlich";

/** Server im Speicher – gleiche Regel wie server/kuechenchef-server.mjs. */
function speicherServer() {
  const eintraege = new Map<string, ServerEintrag & { nr: number }>();
  let nr = 0;
  const s = {
    eintraege,
    /** Wird während des Sendens aufgerufen (um Änderungen „mittendrin“ nachzustellen) */
    beimSenden: null as null | (() => void),
    gegenstelle: {
      async holen(seit) {
        const liste = [...eintraege.values()].filter((e) => e.nr > seit).sort((a, b) => a.nr - b.nr);
        return { stand: nr, eintraege: liste };
      },
      async senden(liste) {
        s.beimSenden?.();
        s.beimSenden = null;
        const ergebnisse = liste.map((e) => {
          const bisher = eintraege.get(e.schluessel);
          const neu = { geaendert: e.geaendert, json: JSON.stringify(e.wert) };
          if (!bisher || istNeuer(neu, { geaendert: bisher.geaendert, json: JSON.stringify(bisher.wert) })) {
            eintraege.set(e.schluessel, { ...e, nr: ++nr });
            return { schluessel: e.schluessel, angenommen: true };
          }
          return { schluessel: e.schluessel, angenommen: false, eintrag: bisher };
        });
        return { stand: nr, ergebnisse };
      },
    } satisfies Gegenstelle,
  };
  return s;
}

function geraet(server: ReturnType<typeof speicherServer>, daten: PersoenlicheDaten = leerePersoenlicheDaten()) {
  let t = 1000;
  const g = {
    daten,
    gespeichert: leererStand(),
    abgleicher: null as unknown as Abgleicher,
    aendern(fn: (d: PersoenlicheDaten) => void) {
      const neu = structuredClone(g.daten);
      fn(neu);
      g.daten = neu;
      t += 10;
      g.abgleicher.lokalGeaendert(neu);
    },
  };
  g.abgleicher = new Abgleicher({
    gegenstelle: server.gegenstelle,
    lesen: () => g.daten,
    schreiben: (d) => (g.daten = d),
    stand: leererStand(),
    standSpeichern: (s) => (g.gespeichert = s),
    jetzt: () => t,
  });
  return g;
}

describe("Abgleicher", () => {
  it("istNeuer: spätere Zeit gewinnt, bei Gleichstand der größere Wert", () => {
    expect(istNeuer({ geaendert: 2, json: '"a"' }, { geaendert: 1, json: '"z"' })).toBe(true);
    expect(istNeuer({ geaendert: 1, json: '"z"' }, { geaendert: 2, json: '"a"' })).toBe(false);
    expect(istNeuer({ geaendert: 1, json: '"b"' }, { geaendert: 1, json: '"a"' })).toBe(true);
    expect(istNeuer({ geaendert: 1, json: '"a"' }, { geaendert: 1, json: '"a"' })).toBe(false);
  });

  it("eine Änderung mitten im Senden bleibt vorgemerkt und wird nachgeschickt", async () => {
    const server = speicherServer();
    const a = geraet(server);
    a.aendern((d) => (d.bewertungen.r1 = 3));
    server.beimSenden = () => a.aendern((d) => (d.bewertungen.r1 = 4));
    await a.abgleicher.abgleichen();
    expect(server.eintraege.get("bewertung:r1")?.wert).toBe(3);
    expect(a.abgleicher.anzahlAusstehend).toBe(1);

    await a.abgleicher.abgleichen();
    expect(server.eintraege.get("bewertung:r1")?.wert).toBe(4);
    expect(a.abgleicher.anzahlAusstehend).toBe(0);
  });

  it("ohne Änderungen wird nichts gesendet", async () => {
    const server = speicherServer();
    const a = geraet(server);
    await a.abgleicher.abgleichen();
    const anzahl = server.eintraege.size;
    let gesendet = 0;
    server.beimSenden = () => gesendet++;
    await a.abgleicher.abgleichen();
    expect(gesendet).toBe(0);
    expect(server.eintraege.size).toBe(anzahl);
  });

  it("merkt sich den Stand für den nächsten App-Start", async () => {
    const server = speicherServer();
    const a = geraet(server);
    a.aendern((d) => d.favoriten.push("r1"));
    expect(a.gespeichert.ausstehend).toContain("favorit:r1");
    await a.abgleicher.abgleichen();
    expect(a.gespeichert.ausstehend).toEqual([]);
    expect(a.gespeichert.vollstaendig).toBe(true);
    expect(a.gespeichert.zeiten["favorit:r1"]).toBe(1010);
  });
});
