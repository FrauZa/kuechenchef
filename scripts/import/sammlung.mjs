// Liest eine Sammlungsdatei (Salate & Salatsoßen, Dips, Soßen).
// Aufbau: Titel · Übersichtstabelle · Einträge "N. Name" mit
//   "Gehört zu: Rezept NN – …" / "Salatsoße: … · aus Rezept NN – …"
//   "Passt auch gut zu: …"
//   Zutatentabelle · nummerierte Schritte · optional "Tipp:" / "Hinweis:"
// In der Soßen-Datei gibt es zusätzlich Gruppenüberschriften (z. B. "Sahne- & Rahmsoßen").

import { parseZubereitung, parseZutatenTabelle } from "./abschnitte.mjs";
import { rezeptId, slug } from "./text.mjs";

/** Dateiname → Art der Sammlung */
export function sammlungsArt(datei) {
  const n = datei.toLowerCase();
  if (n.startsWith("salat")) return "salate";
  if (n.startsWith("dip")) return "dips";
  if (/^(sossen|soßen|saucen)/.test(n)) return "sossen";
  return null;
}

/** "Rezept 06 – …" → [6]; mehrere Nennungen möglich */
function gehoertZuNummern(text) {
  return [...text.matchAll(/rezept\s+(\d{1,3})/gi)].map((m) => Number(m[1]));
}

/** "… z. B. auch zu Rezept 12 (Bohnen-Dal), 17 (Pizza-Suppe) oder 34" → [12, 17, 34] */
function passtAuchNummern(text) {
  const start = text.search(/rezept/i);
  if (start < 0) return [];
  const rest = text.slice(start).replace(/\([^)]*\)/g, " ");
  return [...rest.matchAll(/\b(\d{1,3})\b/g)].map((m) => Number(m[1]));
}

export function parseSammlung(bloecke, art) {
  const warnungen = [];
  const eintraege = [];

  const titelIdx = bloecke.findIndex((b) => b.typ === "ueberschrift" && b.text);
  let gruppe;
  let aktuell = null;

  const abschliessen = () => {
    if (aktuell) eintraege.push(parseEintrag(aktuell, art, warnungen));
    aktuell = null;
  };

  for (const b of bloecke.slice(titelIdx + 1)) {
    if (b.typ === "ueberschrift") {
      const m = /^(\d{1,3})[.)]\s*(.+)$/.exec(b.text);
      abschliessen();
      if (m) aktuell = { nummer: Number(m[1]), name: m[2].trim(), gruppe, bloecke: [] };
      else if (!/im überblick/i.test(b.text)) gruppe = b.text;
      continue;
    }
    if (aktuell) aktuell.bloecke.push(b);
    // Blöcke außerhalb eines Eintrags (Übersichtstabelle, Einleitung) werden übersprungen
  }
  abschliessen();

  // IDs eindeutig machen, falls zwei Einträge gleich heißen
  const gesehen = new Set();
  for (const e of eintraege) {
    if (gesehen.has(e.id)) e.id = `${e.id}-${e.nummer}`;
    gesehen.add(e.id);
  }

  return { eintraege, warnungen };
}

function parseEintrag(roh, art, alleWarnungen) {
  const bezug = `${roh.nummer}. ${roh.name}`;
  const warn = (warnArt, text) => alleWarnungen.push({ art: warnArt, bezug, text });

  let gehoertZuText;
  let gehoertZu = [];
  let passtAuchZu;
  let passtAuchZuRezepte = [];
  let salatsosse;
  let tabelle;
  const rest = [];

  for (const b of roh.bloecke) {
    const text = b.text ?? "";
    let m;
    if (b.typ === "tabelle" && !tabelle) {
      tabelle = b;
    } else if ((m = /^gehört zu\s*:\s*/i.exec(text))) {
      gehoertZuText = text.slice(m[0].length);
      gehoertZu = gehoertZuNummern(gehoertZuText);
    } else if ((m = /^passt auch( gut)? zu\s*:\s*/i.exec(text))) {
      passtAuchZu = text.slice(m[0].length);
      passtAuchZuRezepte = passtAuchNummern(passtAuchZu);
    } else if ((m = /^salatsoße\s*:\s*/i.exec(text))) {
      const [sosse, ...aus] = text.slice(m[0].length).split("·");
      salatsosse = sosse.trim();
      if (aus.length) {
        gehoertZuText = aus.join("·").trim();
        gehoertZu = gehoertZuNummern(gehoertZuText);
      }
    } else {
      rest.push(b);
    }
  }

  if (!gehoertZu.length) warn("verknuepfung", "Keine Zeile „Gehört zu: Rezept NN“ gefunden.");
  const { zutaten } = parseZutatenTabelle(tabelle?.zeilen, warn);
  if (!zutaten.length) warn("menge", "Keine Zutatentabelle gefunden.");
  const zubereitung = parseZubereitung(rest, warn);
  if (!zubereitung.schritte.length) warn("zeile", "Keine Zubereitungsschritte gefunden.");

  return {
    id: `${art}-${slug(roh.name)}`,
    sammlung: art,
    nummer: roh.nummer,
    name: roh.name,
    ...(roh.gruppe ? { gruppe: roh.gruppe } : {}),
    gehoertZu: [...new Set(gehoertZu)].map(rezeptId),
    ...(gehoertZuText ? { gehoertZuText } : {}),
    ...(passtAuchZu ? { passtAuchZu } : {}),
    passtAuchZuRezepte: [...new Set(passtAuchZuRezepte)].filter((n) => !gehoertZu.includes(n)).map(rezeptId),
    ...(salatsosse ? { salatsosse } : {}),
    zutaten,
    basiszutaten: zubereitung.basiszutaten,
    schritte: zubereitung.schritte,
    tipps: zubereitung.tipps,
    hinweise: zubereitung.hinweise,
  };
}
