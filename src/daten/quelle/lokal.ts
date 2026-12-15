import type { RezeptDaten } from "../../types/rezept";
import { ergaenzeFehlendes, pruefeRezeptDaten } from "./pruefen";

/**
 * Datenquelle „lokal“ (Tablet-Version):
 * Die rezepte.json wird über „Datei auswählen“ eingelesen und im Browser des Geräts
 * (IndexedDB) gespeichert. Beim nächsten Öffnen ist sie ohne erneutes Einlesen da.
 */

const DB_NAME = "kuechenchef-rezepte";
const TABELLE = "daten";
const SCHLUESSEL = "rezepte";

function oeffneDb(): Promise<IDBDatabase> {
  return new Promise((ok, fehler) => {
    const anfrage = indexedDB.open(DB_NAME, 1);
    anfrage.onupgradeneeded = () => anfrage.result.createObjectStore(TABELLE);
    anfrage.onsuccess = () => ok(anfrage.result);
    anfrage.onerror = () => fehler(anfrage.error ?? new Error("Der Speicher des Browsers lässt sich nicht öffnen."));
  });
}

async function mitTabelle<T>(modus: IDBTransactionMode, aktion: (t: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await oeffneDb();
  try {
    return await new Promise<T>((ok, fehler) => {
      const tx = db.transaction(TABELLE, modus);
      const anfrage = aktion(tx.objectStore(TABELLE));
      tx.oncomplete = () => ok(anfrage.result as T);
      tx.onerror = () => fehler(tx.error ?? new Error("Speichern im Browser fehlgeschlagen."));
      tx.onabort = () => fehler(tx.error ?? new Error("Speichern im Browser abgebrochen (zu wenig Speicherplatz?)."));
    });
  } finally {
    db.close();
  }
}

const LEER: RezeptDaten = { version: 1, importiertAm: null, rezepte: [], sammlungen: [] };

/** Gespeicherte Rezepte lesen. Noch nichts eingelesen → leere Daten (dann zeigt die App „Datei auswählen“). */
export async function ladeAusGeraet(): Promise<RezeptDaten> {
  if (typeof indexedDB === "undefined") {
    throw new Error("Dieser Browser kann keine Daten speichern. Ist ein privates Fenster geöffnet?");
  }
  const gespeichert = await mitTabelle<RezeptDaten | undefined>("readonly", (t) => t.get(SCHLUESSEL));
  // Auch schon früher eingelesene Dateien können Lücken haben
  return gespeichert ? ergaenzeFehlendes(gespeichert) : LEER;
}

/** Eine ausgewählte rezepte.json prüfen und auf dem Gerät speichern. */
export async function leseDateiEin(datei: File): Promise<RezeptDaten> {
  const daten = pruefeRezeptDaten(await datei.text());
  await mitTabelle("readwrite", (t) => t.put(daten, SCHLUESSEL));
  // Den Browser bitten, die Daten nicht bei Platzmangel zu löschen (wird nicht überall gewährt)
  navigator.storage?.persist?.().catch(() => undefined);
  return daten;
}
