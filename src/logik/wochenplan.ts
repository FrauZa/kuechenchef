/**
 * Wochenplan-Generator
 * ====================
 * Regelbasiert mit Zufall, ohne KI. Jeder Aufruf ergibt eine andere Variante.
 *
 * Was „ausgewogen“ heißt (Zahlen in den Einstellungen änderbar, siehe PlanRegeln):
 *
 *   doppelt       Kein Rezept zweimal in derselben Woche.
 *   zeitlimit     Das Zeitlimit eines Tages (z. B. Mo–Fr „bis mittel“) wird eingehalten.
 *   suppen        Höchstens `maxSuppen` Suppen/Eintöpfe pro Woche.
 *   beilagen      Jede Beilage (Nudeln, Reis, Kartoffeln, Gnocchi) höchstens `maxGleicheBeilage`× pro Woche.
 *   abwechslung   Nicht zweimal dieselbe Hauptzutat (Hähnchen, Schwein, Rind, Fisch, vegetarisch)
 *                 an aufeinanderfolgenden Tagen.
 *   vegetarisch   Mindestens `minVegetarisch` vegetarische Gerichte.
 *   fisch         `fischProWoche`× Fisch – nur, wenn es Fischrezepte gibt.
 *   letztePlaene  Rezepte aus den letzten `letztePlaeneMeiden` Plänen möglichst nicht wiederholen.
 *
 *   Immer: „Brot & Backen“ kommt nie in den Plan.
 *   Eigene Gerichte (nicht aus den Rezepten) bleiben beim Neu-Vorschlagen stehen – wie gesperrte Tage.
 *
 * Kurze Pläne: Bei wenigen geplanten Tagen gelten die Mindestanzahlen anteilig
 * (vegetarisch: höchstens 1 je 3 Tage, Fisch: höchstens 1 je 4 Tage). Wer nur 2 Tage plant,
 * bekommt also nicht zwangsläufig ein vegetarisches Gericht.
 *
 * Vorlieben: Favoriten und gut bewertete Rezepte werden häufiger gewählt, schlecht bewertete
 * selten (siehe `gewicht`).
 *
 * Wenn sich nicht alle Regeln erfüllen lassen, wird gelockert (siehe `lockerungsStufen`):
 *   1. zuerst nur eine einzelne Regel – die schwächste zuerst (Reihenfolge in REGELN_SCHWACH_ZUERST),
 *   2. reicht das nicht, mehrere – wieder von der schwächsten an.
 * So bleiben alle Regeln erhalten, die nichts mit dem Problem zu tun haben.
 * Gelockerte Regeln werden trotzdem möglichst eingehalten (starker Abzug beim Gewicht).
 * Was am Ende nicht erfüllt ist, meldet `pruefePlan` als freundlichen Hinweis.
 */

import type { Hauptbestandteil, Rezept } from "../types/rezept";
import type { Bewertung, DauerGrenzen, PlanRegeln, PlanTag } from "../types/persoenlich";
import { dauerGruppe, passtZuZeitlimit } from "./dauer";

export type RegelName =
  | "letztePlaene"
  | "fisch"
  | "vegetarisch"
  | "abwechslung"
  | "beilagen"
  | "suppen"
  | "zeitlimit"
  | "doppelt";

/** Von der schwächsten zur stärksten Regel – in dieser Reihenfolge wird gelockert. */
export const REGELN_SCHWACH_ZUERST: RegelName[] = [
  "letztePlaene",
  "fisch",
  "vegetarisch",
  "abwechslung",
  "beilagen",
  "suppen",
  "zeitlimit",
  "doppelt",
];

export interface PlanKontext {
  rezepte: Rezept[];
  regeln: PlanRegeln;
  grenzen: DauerGrenzen;
  favoriten: string[];
  bewertungen: Record<string, Bewertung>;
  /** Rezept-IDs aus den letzten Plänen */
  kuerzlich: string[];
  /** Zufallszahl 0 ≤ x < 1 – in Tests ersetzbar */
  zufall?: () => number;
}

export interface Hinweis {
  regel: RegelName;
  text: string;
}

const VERSUCHE_JE_STUFE = 80;

// ---------- Hilfen ----------

export const planbar = (r: Rezept) => !r.backen;
const istFisch = (r: Rezept) => r.hauptbestandteile.includes("fisch");
const istVeg = (r: Rezept) => r.vegetarisch;

function gleicheHauptzutat(a: Rezept, b: Rezept): boolean {
  return a.hauptbestandteile.some((h) => h !== "sonstiges" && b.hauptbestandteile.includes(h));
}

/** Mindestanzahl vegetarisch/Fisch – bei kurzen Plänen anteilig weniger. */
export function mindestanzahlen(anzahlTage: number, regeln: PlanRegeln, fischVorhanden: boolean) {
  return {
    vegetarisch: Math.min(regeln.minVegetarisch, Math.floor(anzahlTage / 3)),
    fisch: fischVorhanden ? Math.min(regeln.fischProWoche, Math.floor(anzahlTage / 4)) : 0,
  };
}

/** Vorliebe: Favoriten ×3, Bewertung 5 ×3, 4 ×2, 3 ×1, 2 ×0,4, 1 ×0,15 */
export function gewicht(r: Rezept, ctx: PlanKontext): number {
  let g = 1;
  if (ctx.favoriten.includes(r.id)) g *= 3;
  const b = ctx.bewertungen[r.id];
  if (b) g *= { 1: 0.15, 2: 0.4, 3: 1, 4: 2, 5: 3 }[b];
  return g;
}

function mischen<T>(liste: T[], zufall: () => number): T[] {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(zufall() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function gewichtetWaehlen<T>(liste: T[], gewichte: number[], zufall: () => number): T {
  const summe = gewichte.reduce((a, b) => a + b, 0);
  let x = zufall() * summe;
  for (let i = 0; i < liste.length; i++) {
    x -= gewichte[i];
    if (x < 0) return liste[i];
  }
  return liste[liste.length - 1];
}

/** Welche Regeln verletzt `r` am Tag `idx`, wenn die anderen Tage wie in `belegung` sind? */
function verletzteRegeln(
  r: Rezept,
  idx: number,
  belegung: (Rezept | null)[],
  tage: PlanTag[],
  ctx: PlanKontext,
): RegelName[] {
  const { regeln } = ctx;
  const verletzt: RegelName[] = [];
  const andere = belegung.filter((b, i): b is Rezept => !!b && i !== idx);

  if (andere.some((b) => b.id === r.id)) verletzt.push("doppelt");
  if (regeln.letztePlaeneMeiden > 0 && ctx.kuerzlich.includes(r.id)) verletzt.push("letztePlaene");
  if (!passtZuZeitlimit(dauerGruppe(r.zeit.minuten, ctx.grenzen), tage[idx].zeitlimit)) verletzt.push("zeitlimit");
  if (regeln.keinGleicherHauptbestandteilHintereinander) {
    const nachbarn = [belegung[idx - 1], belegung[idx + 1]].filter((b): b is Rezept => !!b);
    if (nachbarn.some((n) => gleicheHauptzutat(n, r))) verletzt.push("abwechslung");
  }
  if (r.beilagen.some((b) => andere.filter((x) => x.beilagen.includes(b)).length >= regeln.maxGleicheBeilage)) {
    verletzt.push("beilagen");
  }
  if (r.suppe && andere.filter((x) => x.suppe).length >= regeln.maxSuppen) verletzt.push("suppen");
  return verletzt;
}

// ---------- Generator ----------

export interface ErzeugenOptionen {
  /** Nur diese Tage (Index 0–6) neu füllen. Standard: alle geplanten Tage, die nicht gesperrt sind
   *  und kein eigenes Gericht haben. */
  nurTage?: number[];
  /** Diese Rezepte nicht wählen (z. B. beim Tauschen das bisherige). */
  ausschliessen?: string[];
}

/**
 * Reihenfolge der Lockerung:
 *   []                                   alle Regeln
 *   [letztePlaene], [fisch], … [doppelt]  je eine einzelne Regel, schwächste zuerst
 *   [letztePlaene, fisch], …             mehrere, von der schwächsten an
 */
export function* lockerungsStufen(): Generator<RegelName[]> {
  yield [];
  for (const r of REGELN_SCHWACH_ZUERST) yield [r];
  for (let k = 2; k <= REGELN_SCHWACH_ZUERST.length; k++) yield REGELN_SCHWACH_ZUERST.slice(0, k);
}

/**
 * Füllt die offenen Tage eines Plans. Gesperrte und nicht geplante Tage bleiben unverändert.
 * Gibt eine neue Liste von Tagen zurück.
 */
export function erzeugePlan(tage: PlanTag[], ctx: PlanKontext, optionen: ErzeugenOptionen = {}): PlanTag[] {
  const zufall = ctx.zufall ?? Math.random;
  const nachId = new Map(ctx.rezepte.map((r) => [r.id, r]));
  const auswahl = ctx.rezepte.filter((r) => planbar(r) && !optionen.ausschliessen?.includes(r.id));

  const offen = tage
    .map((_, i) => i)
    .filter(
      (i) =>
        tage[i].geplant &&
        (optionen.nurTage ? optionen.nurTage.includes(i) : !tage[i].gesperrt && !tage[i].eigenesGericht),
    );

  const fest: (Rezept | null)[] = tage.map((t, i) =>
    t.geplant && !offen.includes(i) && t.rezeptId ? (nachId.get(t.rezeptId) ?? null) : null,
  );

  const anzahlTage = tage.filter((t) => t.geplant).length;
  const fischVorhanden = auswahl.some(istFisch);
  const mindest = mindestanzahlen(anzahlTage, ctx.regeln, fischVorhanden);

  for (const stufe of lockerungsStufen()) {
    const gelockert = new Set(stufe);
    for (let versuch = 0; versuch < VERSUCHE_JE_STUFE; versuch++) {
      const belegung = versuche(offen, fest, tage, auswahl, ctx, gelockert, mindest, zufall);
      if (belegung) {
        return tage.map((t, i) =>
          offen.includes(i) ? { ...t, rezeptId: belegung[i]?.id ?? null, beilageId: undefined, eigenesGericht: undefined } : t,
        );
      }
    }
  }
  // Nicht einmal ohne Regeln möglich (z. B. keine Rezepte vorhanden): offene Tage leeren
  return tage.map((t, i) =>
    offen.includes(i) ? { ...t, rezeptId: null, beilageId: undefined, eigenesGericht: undefined } : t,
  );
}

/** Ein zufälliger Versuch. Gibt die Belegung zurück oder null, wenn ein Tag nicht zu füllen war. */
function versuche(
  offen: number[],
  fest: (Rezept | null)[],
  tage: PlanTag[],
  auswahl: Rezept[],
  ctx: PlanKontext,
  gelockert: Set<RegelName>,
  mindest: { vegetarisch: number; fisch: number },
  zufall: () => number,
): (Rezept | null)[] | null {
  const belegung = [...fest];

  // 1. Pflicht-Plätze für Fisch und vegetarisch auf zufällige offene Tage verteilen
  const pflicht = new Map<number, (r: Rezept) => boolean>();
  const verteile = (anzahl: number, art: (r: Rezept) => boolean) => {
    if (anzahl <= 0) return; // durch feste Tage schon erfüllt
    const moeglich = mischen(offen, zufall).filter(
      (i) =>
        !pflicht.has(i) &&
        auswahl.some((r) => art(r) && (gelockert.has("zeitlimit") || !verletzteRegeln(r, i, [], tage, ctx).includes("zeitlimit"))),
    );
    moeglich.slice(0, anzahl).forEach((i) => pflicht.set(i, art));
  };
  if (!gelockert.has("fisch")) verteile(mindest.fisch - fest.filter((r) => r && istFisch(r)).length, istFisch);
  if (!gelockert.has("vegetarisch")) verteile(mindest.vegetarisch - fest.filter((r) => r && istVeg(r)).length, istVeg);

  // 2. Reihenfolge: Pflicht-Plätze zuerst, dann Tage mit Zeitlimit, sonst zufällig
  const reihenfolge = mischen(offen, zufall).sort(
    (a, b) => Number(pflicht.has(b)) - Number(pflicht.has(a)) || Number(!!tage[b].zeitlimit) - Number(!!tage[a].zeitlimit),
  );

  // 3. Tag für Tag ein passendes Rezept wählen
  for (const i of reihenfolge) {
    const kandidaten: Rezept[] = [];
    const gewichte: number[] = [];
    for (const r of auswahl) {
      const art = pflicht.get(i);
      if (art && !art(r)) continue;
      const verletzt = verletzteRegeln(r, i, belegung, tage, ctx);
      if (verletzt.some((v) => !gelockert.has(v))) continue;
      kandidaten.push(r);
      // Gelockerte Regeln trotzdem möglichst einhalten
      gewichte.push(gewicht(r, ctx) * 0.05 ** verletzt.length);
    }
    if (!kandidaten.length) return null;
    belegung[i] = gewichtetWaehlen(kandidaten, gewichte, zufall);
  }
  return belegung;
}

/** Einen einzelnen Tag neu besetzen (nicht das bisherige Rezept). Null, wenn nichts anderes passt. */
export function tauscheTag(tage: PlanTag[], idx: number, ctx: PlanKontext): PlanTag[] | null {
  const bisher = tage[idx].rezeptId;
  const neu = erzeugePlan(tage, ctx, { nurTage: [idx], ausschliessen: bisher ? [bisher] : [] });
  return neu[idx].rezeptId ? neu : null;
}

// ---------- Prüfen und Begründen ----------

const HAUPT_NAMEN: Record<Hauptbestandteil, string> = {
  vegetarisch: "vegetarisch",
  fisch: "Fisch",
  haehnchen: "Hähnchen",
  schwein: "Schwein",
  rind: "Rind",
  sonstiges: "Sonstiges",
};
const BEILAGE_NAMEN: Record<string, string> = { nudeln: "Nudeln", reis: "Reis", kartoffeln: "Kartoffeln", gnocchi: "Gnocchi" };

function belegteRezepte(tage: PlanTag[], rezepte: Rezept[]): (Rezept | null)[] {
  const nachId = new Map(rezepte.map((r) => [r.id, r]));
  return tage.map((t) => (t.geplant && t.rezeptId ? (nachId.get(t.rezeptId) ?? null) : null));
}

/** Prüft den Plan gegen alle Regeln und gibt freundliche Hinweise zurück (leer = alles erfüllt). */
export function pruefePlan(tage: PlanTag[], ctx: PlanKontext): Hinweis[] {
  const { regeln } = ctx;
  const belegung = belegteRezepte(tage, ctx.rezepte);
  const liste = belegung.filter((r): r is Rezept => !!r);
  const hinweise: Hinweis[] = [];
  const anzahlTage = tage.filter((t) => t.geplant).length;
  const mindest = mindestanzahlen(anzahlTage, regeln, ctx.rezepte.some((r) => planbar(r) && istFisch(r)));

  const ids = liste.map((r) => r.id);
  if (new Set(ids).size < ids.length) {
    hinweise.push({ regel: "doppelt", text: "Ein Gericht kommt in dieser Woche doppelt vor." });
  }
  const zuLang = tage.filter((t, i) => belegung[i] && !passtZuZeitlimit(dauerGruppe(belegung[i]!.zeit.minuten, ctx.grenzen), t.zeitlimit)).length;
  if (zuLang) {
    hinweise.push({
      regel: "zeitlimit",
      text: zuLang === 1 ? "An einem Tag dauert das Gericht länger als dein Zeitlimit." : `An ${zuLang} Tagen dauert das Gericht länger als dein Zeitlimit.`,
    });
  }
  const suppen = liste.filter((r) => r.suppe).length;
  if (suppen > regeln.maxSuppen) {
    hinweise.push({ regel: "suppen", text: `Diese Woche gibt es ${suppen} Suppen oder Eintöpfe (gewünscht: höchstens ${regeln.maxSuppen}).` });
  }
  for (const [b, name] of Object.entries(BEILAGE_NAMEN)) {
    const n = liste.filter((r) => r.beilagen.includes(b as never)).length;
    if (n > regeln.maxGleicheBeilage) {
      hinweise.push({ regel: "beilagen", text: `${name} gibt es ${n}× (gewünscht: höchstens ${regeln.maxGleicheBeilage}×).` });
    }
  }
  if (regeln.keinGleicherHauptbestandteilHintereinander) {
    const paare = belegung.filter((r, i) => r && belegung[i + 1] && gleicheHauptzutat(r, belegung[i + 1]!)).length;
    if (paare) {
      hinweise.push({
        regel: "abwechslung",
        text: paare === 1 ? "An zwei Tagen hintereinander gibt es dieselbe Hauptzutat." : `${paare}× gibt es an zwei Tagen hintereinander dieselbe Hauptzutat.`,
      });
    }
  }
  const veg = liste.filter(istVeg).length;
  if (veg < mindest.vegetarisch) {
    hinweise.push({
      regel: "vegetarisch",
      text: `Es ${veg === 1 ? "ist" : "sind"} ${veg === 0 ? "kein" : veg} vegetarische${veg === 1 ? "s Gericht" : " Gerichte"} dabei (gewünscht: mindestens ${mindest.vegetarisch}).`,
    });
  }
  if (liste.filter(istFisch).length < mindest.fisch) {
    hinweise.push({ regel: "fisch", text: "Diesmal ist kein Fischgericht dabei." });
  }
  const wiederholt = regeln.letztePlaeneMeiden > 0 ? liste.filter((r) => ctx.kuerzlich.includes(r.id)).length : 0;
  if (wiederholt) {
    hinweise.push({
      regel: "letztePlaene",
      text: wiederholt === 1 ? "Ein Gericht gab es schon in einem der letzten Pläne." : `${wiederholt} Gerichte gab es schon in den letzten Plänen.`,
    });
  }
  return hinweise;
}

/** Kurze Zusammenfassung, z. B. "2× vegetarisch, 1× Fisch, 2× Hähnchen · Beilagen: 2× Nudeln, 1× Reis · 1× Suppe" */
export function begruendung(tage: PlanTag[], rezepte: Rezept[]): string {
  const liste = belegteRezepte(tage, rezepte).filter((r): r is Rezept => !!r);
  if (!liste.length) return "";
  const zaehle = <K extends string>(schluessel: K[], hat: (r: Rezept, k: K) => boolean) =>
    schluessel
      .map((k) => [k, liste.filter((r) => hat(r, k)).length] as const)
      .filter(([, n]) => n > 0)
      .sort((a, b) => b[1] - a[1]);

  const haupt = zaehle(Object.keys(HAUPT_NAMEN) as Hauptbestandteil[], (r, k) =>
    k === "vegetarisch" ? r.vegetarisch : r.hauptbestandteile.includes(k),
  ).map(([k, n]) => `${n}× ${HAUPT_NAMEN[k]}`);
  const beilagen = zaehle(Object.keys(BEILAGE_NAMEN), (r, k) => r.beilagen.includes(k as never)).map(
    ([k, n]) => `${n}× ${BEILAGE_NAMEN[k]}`,
  );
  const suppen = liste.filter((r) => r.suppe).length;

  return [
    haupt.join(", "),
    beilagen.length ? `Beilagen: ${beilagen.join(", ")}` : "",
    suppen ? `${suppen}× Suppe/Eintopf` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
