import type { PersoenlicheDaten } from "../../types/persoenlich";
import { flach, unterschiede, wendeAn, type Aenderung, type Flach } from "./flach";

/**
 * Abgleich mit dem Server
 * =======================
 * Jedes Gerät merkt sich zu jedem Eintrag, wann er zuletzt geändert wurde ("zeiten").
 * Ändert man etwas auf dem Gerät, bekommt der Eintrag die aktuelle Uhrzeit und wird
 * zum Senden vorgemerkt ("ausstehend"). Beim Abgleich:
 *
 *   1. Neues vom Server holen. Ist es neuer als das, was das Gerät hat, wird es übernommen.
 *   2. Beim allerersten Abgleich gewinnt alles, was schon auf dem Server liegt.
 *      Was es nur auf diesem Gerät gibt, wird hochgeladen.
 *   3. Vorgemerkte Änderungen senden. Hat der Server inzwischen etwas Neueres, gewinnt das.
 *
 * Gleiche Regel wie auf dem Server (server/kuechenchef-server.mjs → istNeuer).
 */

export interface ServerEintrag {
  schluessel: string;
  wert: unknown;
  geaendert: number;
  nr?: number;
}

export interface SendeErgebnis {
  schluessel: string;
  angenommen: boolean;
  /** Bei abgelehnten: der neuere Eintrag vom Server */
  eintrag?: ServerEintrag;
}

/** Die Verbindung zum Server (für Tests austauschbar). */
export interface Gegenstelle {
  holen(seit: number): Promise<{ stand: number; eintraege: ServerEintrag[] }>;
  senden(eintraege: ServerEintrag[]): Promise<{ stand: number; ergebnisse: SendeErgebnis[] }>;
}

/** Was sich das Gerät über den Abgleich merkt (wird im Browser gespeichert). */
export interface AbgleichStand {
  /** Bis zu welcher Nummer der Server-Änderungen ist alles da? */
  stand: number;
  /** Erster vollständiger Abgleich erledigt? */
  vollstaendig: boolean;
  /** Schlüssel → Zeitpunkt (ms) der Änderung, die das Gerät gerade hat */
  zeiten: Record<string, number>;
  /** Noch nicht gesendete Schlüssel */
  ausstehend: string[];
}

export const leererStand = (): AbgleichStand => ({ stand: 0, vollstaendig: false, zeiten: {}, ausstehend: [] });

/** Gleiche Regel wie auf dem Server: neuere Zeit gewinnt, bei Gleichstand entscheidet der Wert. */
export function istNeuer(a: { geaendert: number; json: string }, b: { geaendert: number; json: string }): boolean {
  if (a.geaendert !== b.geaendert) return a.geaendert > b.geaendert;
  return a.json > b.json;
}

/** Wie viele Einträge höchstens pro Anfrage gesendet werden. */
const PAKET = 500;

export interface AbgleicherOptionen {
  gegenstelle: Gegenstelle;
  /** Aktuelle Daten auf dem Gerät */
  lesen: () => PersoenlicheDaten;
  /** Übernommene Änderungen speichern */
  schreiben: (daten: PersoenlicheDaten) => void;
  stand: AbgleichStand;
  /** Stand dauerhaft merken (localStorage) */
  standSpeichern: (stand: AbgleichStand) => void;
  jetzt?: () => number;
}

export class Abgleicher {
  private o: AbgleicherOptionen;
  private s: AbgleichStand;
  private ausstehend: Set<string>;
  /** Die Daten in Einträgen, wie sie zuletzt bekannt waren – um lokale Änderungen zu erkennen. */
  private basis: Flach;
  private jetzt: () => number;

  constructor(o: AbgleicherOptionen) {
    this.o = o;
    this.s = structuredClone(o.stand);
    this.ausstehend = new Set(this.s.ausstehend);
    this.basis = flach(o.lesen());
    this.jetzt = o.jetzt ?? Date.now;
  }

  get anzahlAusstehend(): number {
    return this.ausstehend.size;
  }

  get stand(): AbgleichStand {
    return { ...this.s, ausstehend: [...this.ausstehend] };
  }

  private merken() {
    this.o.standSpeichern(this.stand);
  }

  /**
   * Die Daten auf dem Gerät haben sich geändert (Aufruf nach jeder Änderung im Speicher).
   * Gibt zurück, ob etwas zum Senden vorgemerkt wurde.
   */
  lokalGeaendert(daten: PersoenlicheDaten): boolean {
    const neu = flach(daten);
    const geaendert = unterschiede(this.basis, neu);
    this.basis = neu;
    if (!geaendert.length) return false;
    const t = this.jetzt();
    for (const k of geaendert) {
      // Immer später als die bekannte Änderung – auch wenn die Uhr eines anderen Geräts etwas vorgeht
      this.s.zeiten[k] = Math.max(t, (this.s.zeiten[k] ?? 0) + 1);
      this.ausstehend.add(k);
    }
    this.merken();
    return true;
  }

  /** Einträge vom Server bewerten und Neueres übernehmen. */
  private uebernehmen(eintraege: ServerEintrag[]) {
    const neu: Aenderung[] = [];
    for (const e of eintraege) {
      const k = e.schluessel;
      const json = JSON.stringify(e.wert ?? null);
      const lokalZeit = this.s.zeiten[k];
      const lokalJson = this.basis.get(k) ?? "null";
      if (lokalZeit === undefined || istNeuer({ geaendert: e.geaendert, json }, { geaendert: lokalZeit, json: lokalJson })) {
        neu.push({ schluessel: k, wert: e.wert ?? null });
        this.s.zeiten[k] = e.geaendert;
        this.ausstehend.delete(k);
      } else if (lokalZeit === e.geaendert && lokalJson === json) {
        // Der Server hat schon genau diesen Stand
        this.ausstehend.delete(k);
      } else {
        // Das Gerät hat etwas Neueres – noch einmal senden
        this.ausstehend.add(k);
      }
    }
    if (!neu.length) return;
    const daten = wendeAn(this.o.lesen(), neu);
    // Erst die Basis setzen, damit das Schreiben nicht als lokale Änderung zählt
    this.basis = flach(daten);
    this.o.schreiben(daten);
  }

  /** Ein kompletter Abgleich: holen, übernehmen, senden. */
  async abgleichen(): Promise<void> {
    // Lokale Änderungen, die noch nicht gemeldet wurden, zuerst erfassen
    this.lokalGeaendert(this.o.lesen());

    const { stand, eintraege } = await this.o.gegenstelle.holen(this.s.stand);
    this.uebernehmen(eintraege);
    this.s.stand = stand;

    if (!this.s.vollstaendig) {
      // Erster Abgleich: Was es nur auf diesem Gerät gibt, wird hochgeladen
      const t = this.jetzt();
      for (const k of this.basis.keys()) {
        if (this.s.zeiten[k] === undefined) {
          this.s.zeiten[k] = t;
          this.ausstehend.add(k);
        }
      }
      this.s.vollstaendig = true;
    }
    this.merken();

    const zuSenden = [...this.ausstehend].map(
      (k): ServerEintrag => ({
        schluessel: k,
        wert: this.basis.has(k) ? JSON.parse(this.basis.get(k)!) : null,
        geaendert: this.s.zeiten[k] ?? this.jetzt(),
      }),
    );
    for (let i = 0; i < zuSenden.length; i += PAKET) {
      const paket = zuSenden.slice(i, i + PAKET);
      const { ergebnisse } = await this.o.gegenstelle.senden(paket);
      const abgelehnt: ServerEintrag[] = [];
      for (const [j, erg] of ergebnisse.entries()) {
        const gesendet = paket[j];
        if (!gesendet || erg.schluessel !== gesendet.schluessel) continue;
        if (erg.angenommen) {
          // Nur abhaken, wenn sich der Eintrag inzwischen nicht schon wieder geändert hat
          if (this.s.zeiten[gesendet.schluessel] === gesendet.geaendert) this.ausstehend.delete(gesendet.schluessel);
        } else if (erg.eintrag) {
          abgelehnt.push(erg.eintrag);
        } else {
          this.ausstehend.delete(gesendet.schluessel);
        }
      }
      this.uebernehmen(abgelehnt);
      this.merken();
    }
  }
}
