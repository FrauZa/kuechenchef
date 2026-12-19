import type {
  Bewertung,
  DauerGruppe,
  EigenesGericht,
  Einkaufsliste,
  Einstellungen,
  PersoenlicheDaten,
  PlanExtra,
  PlanTag,
  Wochenplan,
} from "../types/persoenlich";
import { leerePersoenlicheDaten, PERSONEN_MAX, PERSONEN_MIN, STANDARD_EINSTELLUNGEN } from "./standardwerte";

/**
 * Datensicherung
 * ==============
 * Export: alle persönlichen Daten als JSON-Datei (kuechenchef-sicherung-JJJJ-MM-TT.json).
 * Import: Datei wird geprüft und „bereinigt“ – fehlende oder ungültige Werte werden durch
 * Standardwerte ersetzt, statt die App kaputtzumachen. Dieselbe Bereinigung läuft auch beim
 * Laden aus dem Browser-Speicher (neue Einstellungen in späteren Versionen bekommen so ihren Standard).
 */

const SICHERUNG_KENNUNG = "kuechenchef-sicherung";

/** Erlaubte Bereiche für Zahlen in den Einstellungen (auch für die Einstellungsseite). */
export const GRENZEN = {
  standardPersonen: [PERSONEN_MIN, PERSONEN_MAX],
  schnellBis: [5, 120],
  mittelBis: [10, 240],
  minVegetarisch: [0, 7],
  fischProWoche: [0, 7],
  maxGleicheBeilage: [1, 7],
  maxSuppen: [0, 7],
  letztePlaeneMeiden: [0, 10],
} as const;

type Objekt = Record<string, unknown>;
export const istObjekt = (x: unknown): x is Objekt => typeof x === "object" && x !== null && !Array.isArray(x);

/** Längste erlaubte Notiz (Zeichen). */
export const MAX_NOTIZ = 2000;

/** Gültige Bewertung (1–5) oder null. */
export function bereinigeBewertung(b: unknown): Bewertung | null {
  return typeof b === "number" && Number.isInteger(b) && b >= 1 && b <= 5 ? (b as Bewertung) : null;
}

/** Notiz ohne Leerraum am Anfang/Ende, höchstens MAX_NOTIZ Zeichen – leer = keine Notiz (null). */
export function bereinigeNotiz(n: unknown): string | null {
  if (typeof n !== "string") return null;
  const text = n.trim().slice(0, MAX_NOTIZ);
  return text ? text : null;
}

/** Gültiges Datum JJJJ-MM-TT */
export const istWochenDatum = (x: unknown): x is string => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x);

function zahl(x: unknown, [min, max]: readonly [number, number], standard: number): number {
  return typeof x === "number" && Number.isFinite(x) ? Math.min(max, Math.max(min, Math.round(x))) : standard;
}

export function bereinigeEinstellungen(x: unknown): Einstellungen {
  const s = STANDARD_EINSTELLUNGEN;
  const e = istObjekt(x) ? x : {};
  const dauer = istObjekt(e.dauer) ? e.dauer : {};
  const regeln = istObjekt(e.planRegeln) ? e.planRegeln : {};
  const schnellBis = zahl(dauer.schnellBis, GRENZEN.schnellBis, s.dauer.schnellBis);
  let mittelBis = zahl(dauer.mittelBis, GRENZEN.mittelBis, s.dauer.mittelBis);
  if (mittelBis <= schnellBis) mittelBis = Math.min(schnellBis + 5, GRENZEN.mittelBis[1]);

  return {
    standardPersonen: zahl(e.standardPersonen, GRENZEN.standardPersonen, s.standardPersonen),
    dauer: { schnellBis, mittelBis },
    planRegeln: {
      minVegetarisch: zahl(regeln.minVegetarisch, GRENZEN.minVegetarisch, s.planRegeln.minVegetarisch),
      fischProWoche: zahl(regeln.fischProWoche, GRENZEN.fischProWoche, s.planRegeln.fischProWoche),
      maxGleicheBeilage: zahl(regeln.maxGleicheBeilage, GRENZEN.maxGleicheBeilage, s.planRegeln.maxGleicheBeilage),
      maxSuppen: zahl(regeln.maxSuppen, GRENZEN.maxSuppen, s.planRegeln.maxSuppen),
      letztePlaeneMeiden: zahl(regeln.letztePlaeneMeiden, GRENZEN.letztePlaeneMeiden, s.planRegeln.letztePlaeneMeiden),
      keinGleicherHauptbestandteilHintereinander:
        typeof regeln.keinGleicherHauptbestandteilHintereinander === "boolean"
          ? regeln.keinGleicherHauptbestandteilHintereinander
          : s.planRegeln.keinGleicherHauptbestandteilHintereinander,
    },
    design: e.design === "hell" || e.design === "dunkel" || e.design === "system" ? e.design : s.design,
  };
}

/** Längster Name / längste Zutatenzeile eines eigenen Gerichts und höchstens so viele Zutaten. */
export const MAX_EIGENER_TEXT = 120;
const MAX_EIGENE_ZUTATEN = 40;

/** Eigenes Gericht mit Namen, sonst null. Leere Zutatenzeilen fallen weg. */
export function bereinigeEigenesGericht(x: unknown): EigenesGericht | null {
  if (!istObjekt(x) || typeof x.titel !== "string") return null;
  const titel = x.titel.trim().slice(0, MAX_EIGENER_TEXT);
  if (!titel) return null;
  const zutaten = Array.isArray(x.zutaten)
    ? x.zutaten
        .filter((z): z is string => typeof z === "string")
        .map((z) => z.trim().slice(0, MAX_EIGENER_TEXT))
        .filter(Boolean)
        .slice(0, MAX_EIGENE_ZUTATEN)
    : [];
  return { titel, zutaten };
}

/** Höchstens so viele Extras (Backen & Dessert) an einem Tag. */
export const MAX_EXTRAS = 10;

/** Extra mit Rezept oder eigenem Eintrag, sonst null. Menge auf ½ … PERSONEN_MAX begrenzt (Standard 1). */
export function bereinigeExtra(x: unknown): PlanExtra | null {
  if (!istObjekt(x) || typeof x.id !== "string" || !x.id) return null;
  const rezeptId = typeof x.rezeptId === "string" && x.rezeptId ? x.rezeptId : null;
  const eigenes = rezeptId ? null : bereinigeEigenesGericht(x.eigenes);
  if (!rezeptId && !eigenes) return null;
  const menge =
    typeof x.menge === "number" && Number.isFinite(x.menge) ? Math.min(PERSONEN_MAX, Math.max(0.5, x.menge)) : 1;
  return { id: x.id, rezeptId, ...(eigenes ? { eigenes } : {}), menge };
}

function bereinigeExtras(x: unknown): PlanExtra[] {
  if (!Array.isArray(x)) return [];
  const gesehen = new Set<string>();
  return x
    .map(bereinigeExtra)
    .filter((e): e is PlanExtra => e !== null && !gesehen.has(e.id) && !!gesehen.add(e.id))
    .slice(0, MAX_EXTRAS);
}

const ZEITLIMITS: (DauerGruppe | null)[] = ["schnell", "mittel", "lang", null];

export function bereinigeTag(x: unknown, i: number): PlanTag {
  const t = istObjekt(x) ? x : {};
  const rezeptId = typeof t.rezeptId === "string" ? t.rezeptId : null;
  const eigenesGericht = rezeptId ? null : bereinigeEigenesGericht(t.eigenesGericht);
  const extras = bereinigeExtras(t.extras);
  return {
    wochentag: i as PlanTag["wochentag"],
    geplant: t.geplant === true,
    personen: zahl(t.personen, GRENZEN.standardPersonen, STANDARD_EINSTELLUNGEN.standardPersonen),
    zeitlimit: ZEITLIMITS.includes(t.zeitlimit as DauerGruppe) ? (t.zeitlimit as DauerGruppe) : null,
    rezeptId,
    ...(eigenesGericht ? { eigenesGericht } : {}),
    gesperrt: t.gesperrt === true,
    ...(typeof t.beilageId === "string" ? { beilageId: t.beilageId } : {}),
    ...(extras.length ? { extras } : {}),
  };
}

function bereinigePlan(x: unknown): Wochenplan | null {
  if (!istObjekt(x) || typeof x.id !== "string" || !istWochenDatum(x.wocheAb) || !Array.isArray(x.tage)) return null;
  return {
    id: x.id,
    erstelltAm: typeof x.erstelltAm === "string" ? x.erstelltAm : new Date().toISOString(),
    wocheAb: x.wocheAb,
    tage: Array.from({ length: 7 }, (_, i) => bereinigeTag((x.tage as unknown[])[i], i)),
  };
}

function bereinigeListe(x: unknown): Einkaufsliste {
  const l = istObjekt(x) ? x : {};
  const abgehakt: Record<string, string> = {};
  if (istObjekt(l.abgehakt)) for (const [k, v] of Object.entries(l.abgehakt)) if (typeof v === "string") abgehakt[k] = v;
  const eigene = Array.isArray(l.eigene)
    ? l.eigene
        .filter((e): e is Objekt => istObjekt(e) && typeof e.id === "string" && typeof e.text === "string")
        .map((e) => ({ id: e.id as string, text: e.text as string, abgehakt: e.abgehakt === true }))
    : [];
  return { abgehakt, eigene };
}

/** Liste von IDs ohne Doppelte; alles andere fällt weg. */
const bereinigeIds = (x: unknown): string[] =>
  Array.isArray(x) ? [...new Set(x.filter((id): id is string => typeof id === "string"))] : [];

/** Macht aus beliebigen (evtl. alten oder beschädigten) Daten gültige persönliche Daten. */
export function bereinigeDaten(x: unknown): PersoenlicheDaten {
  const d = istObjekt(x) ? x : {};
  const leer = leerePersoenlicheDaten();

  const bewertungen: Record<string, Bewertung> = {};
  if (istObjekt(d.bewertungen)) {
    for (const [id, b] of Object.entries(d.bewertungen)) {
      const wert = bereinigeBewertung(b);
      if (wert) bewertungen[id] = wert;
    }
  }

  const notizen: Record<string, string> = {};
  if (istObjekt(d.notizen)) {
    for (const [id, n] of Object.entries(d.notizen)) {
      const text = bereinigeNotiz(n);
      if (text) notizen[id] = text;
    }
  }

  const plaene = Array.isArray(d.plaene)
    ? d.plaene.map(bereinigePlan).filter((p): p is Wochenplan => p !== null)
    : [];
  const ids = new Set(plaene.map((p) => p.id));
  const aktuellerPlanId =
    typeof d.aktuellerPlanId === "string" && ids.has(d.aktuellerPlanId) ? d.aktuellerPlanId : (plaene[0]?.id ?? null);

  const einkaufslisten: Record<string, Einkaufsliste> = {};
  if (istObjekt(d.einkaufslisten)) {
    for (const [id, l] of Object.entries(d.einkaufslisten)) if (ids.has(id)) einkaufslisten[id] = bereinigeListe(l);
  }

  return {
    ...leer,
    favoriten: bereinigeIds(d.favoriten),
    ausprobieren: bereinigeIds(d.ausprobieren),
    bewertungen,
    notizen,
    einstellungen: bereinigeEinstellungen(d.einstellungen),
    plaene,
    aktuellerPlanId,
    einkaufslisten,
  };
}

// ---------- Export ----------

export function sicherungsDateiname(jetzt = new Date()): string {
  const d = `${jetzt.getFullYear()}-${String(jetzt.getMonth() + 1).padStart(2, "0")}-${String(jetzt.getDate()).padStart(2, "0")}`;
  return `kuechenchef-sicherung-${d}.json`;
}

export function erstelleSicherung(daten: PersoenlicheDaten, jetzt = new Date()): string {
  const { version, favoriten, ausprobieren, bewertungen, notizen, einstellungen, plaene, aktuellerPlanId, einkaufslisten } = daten;
  return JSON.stringify(
    {
      app: SICHERUNG_KENNUNG,
      version: 1,
      erstelltAm: jetzt.toISOString(),
      daten: { version, favoriten, ausprobieren, bewertungen, notizen, einstellungen, plaene, aktuellerPlanId, einkaufslisten },
    },
    null,
    2,
  );
}

// ---------- Import ----------

export type ImportErgebnis =
  | { ok: true; daten: PersoenlicheDaten; erstelltAm: string | null; zusammenfassung: string }
  | { ok: false; fehler: string };

export function leseSicherung(text: string): ImportErgebnis {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, fehler: "Die Datei lässt sich nicht lesen – ist das wirklich eine Sicherung (.json)?" };
  }
  if (!istObjekt(json) || json.app !== SICHERUNG_KENNUNG || !istObjekt(json.daten)) {
    return { ok: false, fehler: "Das ist keine Küchenchef-Sicherung." };
  }
  if (typeof json.version !== "number" || json.version > 1) {
    return { ok: false, fehler: "Diese Sicherung stammt aus einer neueren Version der App und kann hier nicht gelesen werden." };
  }
  const daten = bereinigeDaten(json.daten);
  return {
    ok: true,
    daten,
    erstelltAm: typeof json.erstelltAm === "string" ? json.erstelltAm : null,
    zusammenfassung: zusammenfassung(daten),
  };
}

/** "3 Favoriten, 5 Bewertungen, 4 Wochenpläne" (Neu-Markierungen und Notizen nur, wenn es welche gibt) */
export function zusammenfassung(d: PersoenlicheDaten): string {
  const teil = (n: number, eins: string, viele: string) => `${n} ${n === 1 ? eins : viele}`;
  const notizen = Object.keys(d.notizen).length;
  return [
    teil(d.favoriten.length, "Favorit", "Favoriten"),
    ...(d.ausprobieren.length ? [`${d.ausprobieren.length}× „Neu“`] : []),
    teil(Object.keys(d.bewertungen).length, "Bewertung", "Bewertungen"),
    ...(notizen ? [teil(notizen, "Notiz", "Notizen")] : []),
    teil(d.plaene.length, "Wochenplan", "Wochenpläne"),
  ].join(", ");
}
