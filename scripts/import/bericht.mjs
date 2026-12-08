// Erstellt den gut lesbaren Import-Bericht.

import { BEKANNTE_ORDNER } from "./zusammenfuehren.mjs";

const ART_NAMEN = {
  menge: "Fehlende oder unklare Mengen",
  zeit: "Zubereitungszeit",
  kopie: "Unterschiedliche Kopien",
  zeile: "Nicht erkannte Zeilen / Nummerierung",
  verknuepfung: "Verknüpfungen",
  datei: "Dateien",
  sonstiges: "Sonstiges",
};

/**
 * warnungen: [{ bezug, art, text }]
 * bezug z. B. "Rezept 06 – Enchilada-Reispfanne" oder "Dips · 3. Kräuter-Dip"
 */
export function erstelleBericht({ quelle, ausgabe, dateienAnzahl, rezepte, sammlungen, warnungen }) {
  const z = [];
  const linie = "─".repeat(64);

  z.push("", linie, " Import-Bericht", linie);
  z.push(` Quelle:   ${quelle}`);
  z.push(` Rezepte:  ${rezepte.length} (aus ${dateienAnzahl} Dateien, Kopien zusammengeführt)`);

  const proArt = {};
  for (const e of sammlungen) proArt[e.sammlung] = (proArt[e.sammlung] ?? 0) + 1;
  const sammlungsText = [
    proArt.salate && `${proArt.salate} Salate`,
    proArt.dips && `${proArt.dips} Dips`,
    proArt.sossen && `${proArt.sossen} Soßen`,
  ]
    .filter(Boolean)
    .join(", ");
  z.push(` Sammlung: ${sammlungen.length} Einträge${sammlungsText ? ` (${sammlungsText})` : ""}`);

  // Kategorien: bekannte Ordner in fester Reihenfolge, neue Ordner alphabetisch dahinter
  const rang = (k) => (BEKANNTE_ORDNER.includes(k) ? BEKANNTE_ORDNER.indexOf(k) : BEKANNTE_ORDNER.length);
  const kategorien = [...new Set(rezepte.flatMap((r) => r.kategorien))].sort(
    (a, b) => rang(a) - rang(b) || a.localeCompare(b, "de"),
  );
  z.push("", " Kategorien:");
  for (const k of kategorien) {
    const n = rezepte.filter((r) => r.kategorien.includes(k)).length;
    z.push(`   ${k.padEnd(26)} ${String(n).padStart(3)}`);
  }

  const ohneZeit = rezepte.filter((r) => r.zeit.minuten === null).length;
  const zeiten = rezepte.map((r) => r.zeit.minuten).filter((m) => m !== null);
  if (zeiten.length) {
    z.push("", ` Zubereitungszeit: ${Math.min(...zeiten)}–${Math.max(...zeiten)} Min.${ohneZeit ? `, ${ohneZeit}× unbekannt` : ""}`);
  }

  if (!warnungen.length) {
    z.push("", " ✔ Keine Warnungen.");
  } else {
    const zaehler = {};
    for (const w of warnungen) zaehler[w.art] = (zaehler[w.art] ?? 0) + 1;
    z.push("", ` ⚠ ${warnungen.length} Warnung${warnungen.length === 1 ? "" : "en"}:`);
    for (const [art, n] of Object.entries(zaehler)) z.push(`   ${(ART_NAMEN[art] ?? art).padEnd(40)} ${String(n).padStart(3)}`);

    const nachBezug = new Map();
    for (const w of warnungen) {
      if (!nachBezug.has(w.bezug)) nachBezug.set(w.bezug, []);
      nachBezug.get(w.bezug).push(w);
    }
    z.push("", linie, " Details", linie);
    for (const [bezug, liste] of nachBezug) {
      z.push("", ` ${bezug}`);
      for (const w of liste) z.push(`   • ${w.text}`);
    }
  }

  z.push("", linie, ` Gespeichert: ${ausgabe}`, linie, "");
  return z.join("\n");
}
