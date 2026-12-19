import type { Einkaufsliste, PersoenlicheDaten, PlanTag, Wochenplan } from "../../types/persoenlich";
import {
  bereinigeBewertung,
  bereinigeEinstellungen,
  bereinigeNotiz,
  bereinigeTag,
  istObjekt,
  istWochenDatum,
} from "../sicherung";

/**
 * Persönliche Daten ↔ einzelne Einträge
 * =====================================
 * Für den Abgleich werden die Daten in kleine Einträge zerlegt. So können zwei Geräte
 * gleichzeitig Verschiedenes ändern (z. B. Montag und Dienstag im Plan), ohne sich zu stören.
 *
 *   einstellungen              → { standardPersonen, dauer, planRegeln }  (Hell/Dunkel bleibt pro Gerät)
 *   favorit:<id>               → true
 *   ausprobieren:<id>          → true  (Markierung „Neu“)
 *   bewertung:<id>             → 1 … 5
 *   notiz:<id>                 → "weniger Salz"
 *   aktuellerPlan              → Plan-ID
 *   plan:<planId>              → { erstelltAm, wocheAb }
 *   tag:<planId>:<0–6>         → ein Tag des Plans
 *   haken:<planId>:<zutat>     → Mengen-Text beim Abhaken
 *   eintrag:<planId>:<id>      → { text, abgehakt }  (eigener Eintrag auf der Einkaufsliste)
 *
 * Fehlt ein Eintrag, gibt es ihn nicht (mehr). Gelöschtes wird als null übertragen.
 */

/** Schlüssel → Wert als JSON-Text (so lassen sich Werte einfach vergleichen). */
export type Flach = Map<string, string>;

export interface Aenderung {
  schluessel: string;
  /** null = gelöscht */
  wert: unknown;
}

// Feste Reihenfolge der Felder, damit gleiche Werte immer denselben JSON-Text ergeben
const tagWert = (t: PlanTag) => ({
  geplant: t.geplant,
  personen: t.personen,
  zeitlimit: t.zeitlimit,
  rezeptId: t.rezeptId,
  ...(t.eigenesGericht ? { eigenesGericht: { titel: t.eigenesGericht.titel, zutaten: t.eigenesGericht.zutaten } } : {}),
  gesperrt: t.gesperrt,
  ...(t.beilageId ? { beilageId: t.beilageId } : {}),
  ...(t.extras?.length
    ? {
        extras: t.extras.map((e) => ({
          id: e.id,
          rezeptId: e.rezeptId,
          ...(e.eigenes ? { eigenes: { titel: e.eigenes.titel, zutaten: e.eigenes.zutaten } } : {}),
          menge: e.menge,
        })),
      }
    : {}),
});

const einstellungenWert = ({ einstellungen: e }: PersoenlicheDaten) => ({
  standardPersonen: e.standardPersonen,
  dauer: { schnellBis: e.dauer.schnellBis, mittelBis: e.dauer.mittelBis },
  planRegeln: {
    minVegetarisch: e.planRegeln.minVegetarisch,
    fischProWoche: e.planRegeln.fischProWoche,
    maxGleicheBeilage: e.planRegeln.maxGleicheBeilage,
    maxSuppen: e.planRegeln.maxSuppen,
    letztePlaeneMeiden: e.planRegeln.letztePlaeneMeiden,
    keinGleicherHauptbestandteilHintereinander: e.planRegeln.keinGleicherHauptbestandteilHintereinander,
  },
});

export function flach(d: PersoenlicheDaten): Flach {
  const f: Flach = new Map();
  const setze = (schluessel: string, wert: unknown) => f.set(schluessel, JSON.stringify(wert));

  setze("einstellungen", einstellungenWert(d));
  for (const id of d.favoriten) setze(`favorit:${id}`, true);
  for (const id of d.ausprobieren) setze(`ausprobieren:${id}`, true);
  for (const [id, b] of Object.entries(d.bewertungen)) setze(`bewertung:${id}`, b);
  for (const [id, n] of Object.entries(d.notizen)) setze(`notiz:${id}`, n);
  if (d.aktuellerPlanId) setze("aktuellerPlan", d.aktuellerPlanId);

  const planIds = new Set<string>();
  for (const p of d.plaene) {
    planIds.add(p.id);
    setze(`plan:${p.id}`, { erstelltAm: p.erstelltAm, wocheAb: p.wocheAb });
    p.tage.forEach((t, i) => setze(`tag:${p.id}:${i}`, tagWert(t)));
  }
  for (const [planId, liste] of Object.entries(d.einkaufslisten)) {
    if (!planIds.has(planId)) continue;
    for (const [zutat, menge] of Object.entries(liste.abgehakt)) setze(`haken:${planId}:${zutat}`, menge);
    for (const e of liste.eigene) setze(`eintrag:${planId}:${e.id}`, { text: e.text, abgehakt: e.abgehakt });
  }
  return f;
}

/** Welche Schlüssel unterscheiden sich (neu, geändert oder weggefallen)? */
export function unterschiede(alt: Flach, neu: Flach): string[] {
  const ergebnis: string[] = [];
  for (const [k, v] of neu) if (alt.get(k) !== v) ergebnis.push(k);
  for (const k of alt.keys()) if (!neu.has(k)) ergebnis.push(k);
  return ergebnis;
}

/** "tag:abc:3" → ["tag", "abc:3"] */
function teile(schluessel: string): [string, string] {
  const i = schluessel.indexOf(":");
  return i < 0 ? [schluessel, ""] : [schluessel.slice(0, i), schluessel.slice(i + 1)];
}

/** Pläne zuerst – Tage, Haken und Einträge brauchen ihren Plan. */
const rang = (schluessel: string) => (schluessel.startsWith("plan:") ? 0 : 1);

/**
 * Änderungen (von anderen Geräten) auf die Daten anwenden.
 * Ungültige Werte werden bereinigt oder übersprungen. Gibt neue Daten zurück, das Original bleibt unverändert.
 */
export function wendeAn(d: PersoenlicheDaten, aenderungen: Aenderung[]): PersoenlicheDaten {
  const n: PersoenlicheDaten = structuredClone(d);
  const planVon = (id: string) => n.plaene.find((p) => p.id === id);
  const listeVon = (planId: string): Einkaufsliste =>
    (n.einkaufslisten[planId] ??= { abgehakt: {}, eigene: [] });

  const sortiert = [...aenderungen].sort((a, b) => rang(a.schluessel) - rang(b.schluessel));

  for (const { schluessel, wert } of sortiert) {
    const [art, rest] = teile(schluessel);
    switch (art) {
      case "einstellungen":
        if (istObjekt(wert)) n.einstellungen = bereinigeEinstellungen({ ...wert, design: n.einstellungen.design });
        break;

      case "favorit":
        if (wert === true) {
          if (!n.favoriten.includes(rest)) n.favoriten.push(rest);
        } else n.favoriten = n.favoriten.filter((f) => f !== rest);
        break;

      case "ausprobieren":
        if (wert === true) {
          if (!n.ausprobieren.includes(rest)) n.ausprobieren.push(rest);
        } else n.ausprobieren = n.ausprobieren.filter((x) => x !== rest);
        break;

      case "bewertung": {
        const b = bereinigeBewertung(wert);
        if (b) n.bewertungen[rest] = b;
        else delete n.bewertungen[rest];
        break;
      }

      case "notiz": {
        const text = bereinigeNotiz(wert);
        if (text) n.notizen[rest] = text;
        else delete n.notizen[rest];
        break;
      }

      case "aktuellerPlan":
        n.aktuellerPlanId = typeof wert === "string" ? wert : null;
        break;

      case "plan": {
        const plan = planVon(rest);
        if (istObjekt(wert) && istWochenDatum(wert.wocheAb)) {
          const erstelltAm = typeof wert.erstelltAm === "string" ? wert.erstelltAm : new Date().toISOString();
          if (plan) {
            plan.wocheAb = wert.wocheAb;
            plan.erstelltAm = erstelltAm;
          } else {
            const neu: Wochenplan = {
              id: rest,
              erstelltAm,
              wocheAb: wert.wocheAb,
              tage: Array.from({ length: 7 }, (_, i) => bereinigeTag(undefined, i)),
            };
            // Neuester Plan zuerst
            const stelle = n.plaene.findIndex((p) => p.erstelltAm < erstelltAm);
            n.plaene.splice(stelle < 0 ? n.plaene.length : stelle, 0, neu);
          }
        } else if (wert === null) {
          n.plaene = n.plaene.filter((p) => p.id !== rest);
          delete n.einkaufslisten[rest];
        }
        break;
      }

      case "tag": {
        const [planId, nr] = teile(rest);
        const i = Number(nr);
        const plan = planVon(planId);
        if (plan && Number.isInteger(i) && i >= 0 && i < 7 && wert !== null) plan.tage[i] = bereinigeTag(wert, i);
        break;
      }

      case "haken": {
        const [planId, zutat] = teile(rest);
        if (!planVon(planId)) break;
        const liste = listeVon(planId);
        if (typeof wert === "string") liste.abgehakt[zutat] = wert;
        else delete liste.abgehakt[zutat];
        break;
      }

      case "eintrag": {
        const [planId, id] = teile(rest);
        if (!planVon(planId)) break;
        const liste = listeVon(planId);
        if (istObjekt(wert) && typeof wert.text === "string") {
          const eintrag = { id, text: wert.text, abgehakt: wert.abgehakt === true };
          const stelle = liste.eigene.findIndex((e) => e.id === id);
          if (stelle < 0) liste.eigene.push(eintrag);
          else liste.eigene[stelle] = eintrag;
        } else if (wert === null) {
          liste.eigene = liste.eigene.filter((e) => e.id !== id);
        }
        break;
      }

      // Unbekannte Einträge (aus einer neueren App-Version) einfach überspringen
    }
  }
  return n;
}
