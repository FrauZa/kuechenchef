// Wandelt eine Word-Datei in eine einfache Liste von Blöcken um:
//   { typ: "ueberschrift", ebene, text }
//   { typ: "absatz", text, eingerueckt, kursiv }
//   { typ: "listenpunkt", text }
//   { typ: "tabelle", zeilen: string[][] }
//
// Dafür wandelt mammoth die Datei zuerst in HTML um. Der Rest des Imports arbeitet
// nur mit diesen Blöcken und hängt nicht von der genauen XML-Struktur der Datei ab.

import mammoth from "mammoth";
import { parse } from "node-html-parser";
import { bereinige } from "./text.mjs";

// Deutsche und englische Namen der Formatvorlagen
const STYLE_MAP = [
  "p[style-name='Title'] => h1:fresh",
  "p[style-name='Titel'] => h1:fresh",
  "p[style-name='Subtitle'] => p:fresh",
  "p[style-name='Untertitel'] => p:fresh",
  "p[style-name='Überschrift 1'] => h1:fresh",
  "p[style-name='Überschrift 2'] => h2:fresh",
  "p[style-name='Überschrift 3'] => h3:fresh",
];

export async function docxZuBloecken(buffer) {
  const { value } = await mammoth.convertToHtml({ buffer }, { styleMap: STYLE_MAP });
  const html = value.replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>\s*<p/gi, "</p>\n<p");
  const root = parse(html);
  const bloecke = [];
  for (const el of root.childNodes) verarbeite(el, bloecke);
  return bloecke;
}

function tag(el) {
  return el.nodeType === 1 ? el.rawTagName.toLowerCase() : "";
}

function verarbeite(el, bloecke) {
  const t = tag(el);
  if (/^h[1-6]$/.test(t)) {
    bloecke.push({ typ: "ueberschrift", ebene: Number(t[1]), text: bereinige(el.text) });
  } else if (t === "p") {
    bloecke.push({
      typ: "absatz",
      text: bereinige(el.text),
      eingerueckt: /^[ \t ]{2,}/.test(el.text),
      kursiv: istKursiv(el),
    });
  } else if (t === "ol" || t === "ul") {
    liste(el, bloecke);
  } else if (t === "table") {
    const zeilen = el
      .querySelectorAll("tr")
      .map((tr) => tr.querySelectorAll("th, td").map((zelle) => bereinige(zelle.text).replace(/\n/g, " ")));
    bloecke.push({ typ: "tabelle", zeilen });
  }
}

function liste(el, bloecke) {
  for (const li of el.childNodes) {
    if (tag(li) !== "li") continue;
    const eigenerText = li.childNodes
      .filter((c) => tag(c) !== "ol" && tag(c) !== "ul")
      .map((c) => c.text)
      .join("");
    bloecke.push({ typ: "listenpunkt", text: bereinige(eigenerText) });
    for (const c of li.childNodes) if (tag(c) === "ol" || tag(c) === "ul") liste(c, bloecke);
  }
}

/** Ein Absatz gilt als kursiv, wenn (fast) der ganze Text kursiv ist – so sind Hinweise formatiert. */
function istKursiv(el) {
  const gesamt = el.text.replace(/\s/g, "").length;
  if (!gesamt) return false;
  const kursiv = el
    .querySelectorAll("em, i")
    .map((e) => e.text)
    .join("")
    .replace(/\s/g, "").length;
  return kursiv / gesamt >= 0.9;
}
