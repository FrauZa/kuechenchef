import type { Rezept, SammlungsEintrag, Zutat } from "../types/rezept";
import type { EigenerEintrag, Einkaufsliste, PlanTag } from "../types/persoenlich";
import { berechneMenge, formatiereZahl, rundeMenge } from "./mengen";

/**
 * Einkaufsliste
 * =============
 * - Wird aus dem Wochenplan berechnet: jedes geplante Gericht (und ein dazugelegter
 *   Salat/Dip) mit der Personenzahl seines Tages. Brot (Faktor-Rezept) zählt 1×.
 * - Gleiche Zutat + gleiche Einheit wird zusammengerechnet. Verschiedene Einheiten
 *   derselben Zutat stehen in einer Zeile: "2 Stück + 10 g".
 *   „Gleiche Zutat“: Groß-/Kleinschreibung, Anführungszeichen und Plural-n/-s egal
 *   ("Tomate" = "Tomaten").
 * - Mengen ohne Zahl ("einige Zweige") werden mit angehängt.
 * - Basiszutaten (im Rezept mit * markiert, dazu Salz, Pfeffer, Öl) stehen getrennt
 *   unter „Vorrat prüfen“. Wasser kommt nicht auf die Liste.
 * - Gruppen kommen aus config/einkauf-gruppen.json (Stichwörter, siehe `gruppeFuer`).
 * - Eigene Gerichte im Plan (nicht aus den Rezepten) bringen ihre Zutatenzeilen so mit,
 *   wie sie eingetragen wurden – gleiche Zeilen an mehreren Tagen werden zu einer.
 * - Extras (Backen & Dessert) zählen an jedem Tag mit, auch an freien Tagen:
 *   Rezepte mit ihrer Menge (Brot: ½×/1×/2×, sonst Personen), eigene wie eigene Gerichte.
 */

export interface GruppenConfig {
  gruppen: { name: string; stichwoerter: string[] }[];
}

const SONSTIGES = "Sonstiges";

/** Immer Basiszutat, auch wenn sie in der Zutatentabelle steht. */
const FESTE_BASIS = ["salz", "pfeffer", "öl"];
/** Kommt gar nicht auf die Liste. */
const WEGLASSEN = ["wasser"];

export interface MengenTeil {
  wert: number;
  einheit: string;
  ca: boolean;
}

export interface Posten {
  /** Eindeutig je Zutat – darunter werden die Haken gespeichert. */
  schluessel: string;
  name: string;
  gruppe: string;
  /** Je Einheit zusammengerechnet */
  mengen: MengenTeil[];
  /** Mengen ohne Zahl, z. B. "einige Zweige" */
  zusaetze: string[];
  /** Wochentage (0 = Montag), an denen die Zutat gebraucht wird */
  tage: number[];
  /** Fertiger Mengen-Text, z. B. "ca. 450 g + 1 Stück" ("" = keine Menge bekannt) */
  mengenText: string;
  /** Gesetzt bei eigenen Einträgen */
  eigenId?: string;
}

export interface EinkaufsGruppe {
  name: string;
  posten: Posten[];
}

export interface BerechneteListe {
  gruppen: EinkaufsGruppe[];
  vorrat: Posten[];
  /** Anzahl der Gerichte, die eingeflossen sind */
  gerichte: number;
}

// ---------- Namen und Gruppen ----------

const normal = (s: string) =>
  s
    .toLowerCase()
    .replace(/[„“”"'‚‘’]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Name für die Einkaufsliste: Hinweise zur Menge fallen weg, weil die Menge schon
 * in der Tabelle steht – "Zwiebel (Hälfte)" → "Zwiebel", "Bacon, nach Belieben" → "Bacon".
 */
export function einkaufsName(name: string): string {
  return name
    .replace(/\s*\([^)]*(hälfte|halbe|rezeptmenge|packung|aus der)[^)]*\)/gi, "")
    .replace(/,\s*nach belieben/gi, "")
    .replace(/„([^"“”]*)"/g, "„$1“") // einheitliche Anführungszeichen
    .trim();
}

/**
 * Vergleichsschlüssel für „gleiche Zutat“: ohne Klammern, ohne ", Bio",
 * Groß-/Kleinschreibung, Anführungszeichen und Plural-n/-s egal.
 */
export function zutatSchluessel(name: string): string {
  return normal(einkaufsName(name))
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/,\s*bio$/, "")
    .trim()
    .replace(/(?<=\p{L}{3})[ns]$/u, "");
}

const BUCHSTABE = /\p{L}/u;
/** Was nach einem Stichwort noch zum selben Wort gehören darf, damit es als „Wortende“ zählt (Plural). */
const PLURAL = /^(e|n|s|en|er|es|ern|ns)?$/;

function trefferPunkte(name: string, stichwort: string): number {
  let beste = 0;
  for (let i = name.indexOf(stichwort); i >= 0; i = name.indexOf(stichwort, i + 1)) {
    const wortAnfang = i === 0 || !BUCHSTABE.test(name[i - 1]);
    const rest = name.slice(i + stichwort.length).match(/^\p{L}*/u)![0];
    const wortEnde = PLURAL.test(rest);
    if (stichwort.length <= 3) {
      // kurze Stichwörter ("ei") nur als ganzes Wort
      if (wortAnfang && wortEnde) beste = Math.max(beste, stichwort.length + 3);
    } else {
      beste = Math.max(beste, stichwort.length + (wortEnde ? 3 : 0));
    }
  }
  return beste;
}

/**
 * Gruppe für eine Zutat: Das genaueste (längste) passende Stichwort gewinnt,
 * ein Treffer am Wortende zählt etwas mehr ("Tomatenpesto" → Pesto).
 * Bei Gleichstand gewinnt die Gruppe, die weiter oben steht.
 */
export function gruppeFuer(name: string, config: GruppenConfig): string {
  const n = normal(name);
  let beste = SONSTIGES;
  let punkte = 0;
  for (const g of config.gruppen) {
    for (const s of g.stichwoerter) {
      const p = trefferPunkte(n, normal(s));
      if (p > punkte) {
        punkte = p;
        beste = g.name;
      }
    }
  }
  return beste;
}

// ---------- Mengen ----------

/** kg und l werden für die Summe in g und ml umgerechnet. */
function grundEinheit(wert: number, einheit: string): [number, string] {
  const e = einheit.toLowerCase();
  if (e === "kg") return [wert * 1000, "g"];
  if (e === "l") return [wert * 1000, "ml"];
  return [wert, einheit];
}

function formatiereTeil(t: MengenTeil): string {
  let wert = rundeMenge(t.wert, t.einheit);
  let einheit = t.einheit;
  if ((einheit === "g" || einheit === "ml") && wert >= 1000) {
    wert = Math.round(wert / 10) / 100;
    einheit = einheit === "g" ? "kg" : "l";
  }
  return `${t.ca ? "ca. " : ""}${formatiereZahl(wert)}${einheit ? ` ${einheit}` : ""}`;
}

function mengenText(p: Pick<Posten, "mengen" | "zusaetze">): string {
  return [...p.mengen.map(formatiereTeil), ...p.zusaetze].join(" + ");
}

// ---------- Liste berechnen ----------

interface Gericht {
  zutaten: Zutat[];
  basiszutaten: string[];
  ziel: number;
  tag: number;
}

function gerichteAusPlan(
  tage: PlanTag[],
  rezepte: Map<string, Rezept>,
  sammlungen: Map<string, SammlungsEintrag>,
): Gericht[] {
  const gerichte: Gericht[] = [];
  tage.forEach((t) => {
    const tag = t.wochentag;
    for (const e of t.extras ?? []) {
      const r = e.rezeptId ? rezepte.get(e.rezeptId) : undefined;
      if (r) gerichte.push({ ...r, ziel: e.menge, tag });
    }
    if (!t.geplant || (!t.rezeptId && !t.eigenesGericht)) return;
    const r = t.rezeptId ? rezepte.get(t.rezeptId) : undefined;
    if (r) gerichte.push({ ...r, ziel: r.mengenArt === "faktor" ? 1 : t.personen, tag });
    const b = t.beilageId ? sammlungen.get(t.beilageId) : undefined;
    if (b) gerichte.push({ ...b, ziel: t.personen, tag });
  });
  return gerichte;
}

export function berechneEinkauf(
  tage: PlanTag[],
  rezepte: Map<string, Rezept>,
  sammlungen: Map<string, SammlungsEintrag>,
  config: GruppenConfig,
  eigene: EigenerEintrag[] = [],
): BerechneteListe {
  const einkauf = new Map<string, Posten>();
  const vorrat = new Map<string, Posten>();

  const posten = (ziel: Map<string, Posten>, name: string, schluessel: string, tag: number): Posten => {
    let p = ziel.get(schluessel);
    if (!p) {
      p = { schluessel, name, gruppe: gruppeFuer(name, config), mengen: [], zusaetze: [], tage: [], mengenText: "" };
      ziel.set(schluessel, p);
    }
    if (!p.tage.includes(tag)) p.tage.push(tag);
    return p;
  };

  const gerichte = gerichteAusPlan(tage, rezepte, sammlungen);
  for (const g of gerichte) {
    const basis = new Set([...FESTE_BASIS, ...g.basiszutaten.map(zutatSchluessel)]);
    for (const z of g.zutaten) {
      const k = zutatSchluessel(z.name);
      if (WEGLASSEN.includes(k)) continue;
      const name = einkaufsName(z.name);
      const p = basis.has(k) ? posten(vorrat, name, `basis:${k}`, g.tag) : posten(einkauf, name, k, g.tag);
      const m = berechneMenge(z.mengen, g.ziel);
      if (m.wert !== null) {
        const [wert, einheit] = grundEinheit(m.wert, m.einheit);
        const teil = p.mengen.find((t) => t.einheit === einheit);
        if (teil) {
          teil.wert += wert;
          teil.ca ||= m.ca;
        } else p.mengen.push({ wert, einheit, ca: m.ca });
      } else if (!m.fehlt && m.text && !p.zusaetze.includes(m.text)) {
        p.zusaetze.push(m.text);
      }
    }
    for (const name of g.basiszutaten) {
      const k = zutatSchluessel(name);
      if (!WEGLASSEN.includes(k)) posten(vorrat, name, `basis:${k}`, g.tag);
    }
  }

  // Eigene Gerichte und eigene Extras: Zutatenzeilen wie eingetragen
  const eigeneGerichte = tage.flatMap((t) => [
    ...(t.geplant && t.eigenesGericht && !t.rezeptId ? [{ gericht: t.eigenesGericht, tag: t.wochentag }] : []),
    ...(t.extras ?? []).flatMap((e) => (!e.rezeptId && e.eigenes ? [{ gericht: e.eigenes, tag: t.wochentag }] : [])),
  ]);
  for (const { gericht, tag } of eigeneGerichte) {
    for (const zeile of gericht.zutaten) {
      const text = zeile.trim();
      if (text) posten(einkauf, text, `gericht:${normal(text)}`, tag);
    }
  }

  for (const e of eigene) {
    einkauf.set(`eigen:${e.id}`, {
      schluessel: `eigen:${e.id}`,
      name: e.text,
      gruppe: gruppeFuer(e.text, config),
      mengen: [],
      zusaetze: [],
      tage: [],
      mengenText: "",
      eigenId: e.id,
    });
  }

  const sortiert = (liste: Iterable<Posten>) =>
    [...liste]
      .map((p) => ({ ...p, tage: [...p.tage].sort(), mengenText: mengenText(p) }))
      .sort((a, b) => a.name.localeCompare(b.name, "de"));

  const alle = sortiert(einkauf.values());
  const reihenfolge = [...config.gruppen.map((g) => g.name), SONSTIGES];
  const gruppen = reihenfolge
    .map((name) => ({ name, posten: alle.filter((p) => p.gruppe === name) }))
    .filter((g) => g.posten.length > 0);

  return { gruppen, vorrat: sortiert(vorrat.values()), gerichte: gerichte.length + eigeneGerichte.length };
}

// ---------- Haken ----------

/** Abgehakt, wenn der Haken zur aktuellen Menge passt (ändert sich die Menge, ist er wieder weg). */
export function istAbgehakt(p: Posten, liste: Einkaufsliste | undefined): boolean {
  if (!liste) return false;
  if (p.eigenId) return liste.eigene.some((e) => e.id === p.eigenId && e.abgehakt);
  return liste.abgehakt[p.schluessel] === p.mengenText;
}

/** War abgehakt, aber die Menge hat sich seitdem geändert. */
export function mengeGeaendert(p: Posten, liste: Einkaufsliste | undefined): boolean {
  if (!liste || p.eigenId) return false;
  const alt = liste.abgehakt[p.schluessel];
  return alt !== undefined && alt !== p.mengenText;
}

// ---------- Als Text (Kopieren / Teilen) ----------

/** Nur offene Einträge – zum Kopieren oder Teilen per Messenger. */
export function alsText(titel: string, liste: BerechneteListe, abgehakt: (p: Posten) => boolean): string {
  const zeilen = [titel];
  for (const g of liste.gruppen) {
    const offen = g.posten.filter((p) => !abgehakt(p));
    if (!offen.length) continue;
    zeilen.push("", g.name);
    for (const p of offen) zeilen.push(`• ${p.name}${p.mengenText ? ` – ${p.mengenText}` : ""}`);
  }
  const vorrat = liste.vorrat.filter((p) => !abgehakt(p));
  if (vorrat.length) zeilen.push("", `Vorrat prüfen: ${vorrat.map((p) => p.name).join(", ")}`);
  if (zeilen.length === 1) zeilen.push("", "Alles erledigt 🎉");
  return zeilen.join("\n");
}
