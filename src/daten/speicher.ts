import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  Bewertung,
  Einkaufsliste,
  Einstellungen,
  PersoenlicheDaten,
  PlanTag,
  Wochenplan,
} from "../types/persoenlich";
import { leerePersoenlicheDaten } from "./standardwerte";
import { neueId } from "./id";
import { bereinigeDaten, bereinigeNotiz } from "./sicherung";

/** So viele Pläne bleiben im Verlauf. */
const MAX_PLAENE = 52;

/**
 * Zentraler Speicher für persönliche Daten.
 * Wird automatisch im localStorage unter "kuechenchef" gesichert.
 * Den Abgleich mit anderen Geräten erledigt src/daten/abgleich/ – er beobachtet diesen Speicher.
 */
interface SpeicherAktionen {
  favoritUmschalten: (id: string) => void;
  /** Markierung „neu, möchte ich ausprobieren“ setzen oder entfernen. */
  ausprobierenUmschalten: (id: string) => void;
  bewerten: (id: string, bewertung: Bewertung | null) => void;
  /** Notiz zu einem Rezept setzen – leerer Text löscht sie. */
  notizSetzen: (id: string, text: string) => void;
  einstellungenAendern: (aenderung: Partial<Einstellungen>) => void;

  /** Neuen Plan vorne einfügen und zum aktuellen machen. */
  planHinzufuegen: (plan: Wochenplan) => void;
  /** Tage (oder andere Felder) eines Plans ändern. */
  planAendern: (id: string, aenderung: Partial<Pick<Wochenplan, "tage" | "wocheAb">>) => void;
  /** Einen einzelnen Tag des Plans ändern. */
  tagAendern: (id: string, index: number, aenderung: Partial<PlanTag>) => void;
  planLoeschen: (id: string) => void;

  /** Zutat abhaken (mit dem aktuellen Mengen-Text) oder Haken entfernen (null). */
  einkaufAbhaken: (planId: string, schluessel: string, mengenText: string | null) => void;
  eigenenEintragHinzufuegen: (planId: string, text: string) => void;
  eigenenEintragAbhaken: (planId: string, id: string, abgehakt: boolean) => void;
  eigenenEintragLoeschen: (planId: string, id: string) => void;
  /** Alle Haken entfernen (eigene Einträge bleiben). */
  einkaufHakenEntfernen: (planId: string) => void;

  /** Alle persönlichen Daten durch eine (geprüfte) Sicherung ersetzen. */
  allesErsetzen: (daten: PersoenlicheDaten) => void;
  allesLoeschen: () => void;
}

/** Nur die Daten aus dem Speicher (ohne die Funktionen). */
export function nurDaten(s: PersoenlicheDaten): PersoenlicheDaten {
  return {
    version: s.version,
    favoriten: s.favoriten,
    ausprobieren: s.ausprobieren,
    bewertungen: s.bewertungen,
    notizen: s.notizen,
    einstellungen: s.einstellungen,
    plaene: s.plaene,
    aktuellerPlanId: s.aktuellerPlanId,
    einkaufslisten: s.einkaufslisten,
  };
}

const LEERE_LISTE: Einkaufsliste = { abgehakt: {}, eigene: [] };

/** Einkaufsliste eines Plans ändern (wird bei Bedarf angelegt). */
const mitListe =
  (planId: string, aendern: (l: Einkaufsliste) => Einkaufsliste) =>
  (s: PersoenlicheDaten): Partial<PersoenlicheDaten> => ({
    einkaufslisten: { ...s.einkaufslisten, [planId]: aendern(s.einkaufslisten[planId] ?? LEERE_LISTE) },
  });

export const useSpeicher = create<PersoenlicheDaten & SpeicherAktionen>()(
  persist(
    (set) => ({
      ...leerePersoenlicheDaten(),

      favoritUmschalten: (id) =>
        set((s) => ({
          favoriten: s.favoriten.includes(id) ? s.favoriten.filter((f) => f !== id) : [...s.favoriten, id],
        })),

      ausprobierenUmschalten: (id) =>
        set((s) => ({
          ausprobieren: s.ausprobieren.includes(id) ? s.ausprobieren.filter((x) => x !== id) : [...s.ausprobieren, id],
        })),

      bewerten: (id, bewertung) =>
        set((s) => {
          const bewertungen = { ...s.bewertungen };
          if (bewertung === null) delete bewertungen[id];
          else bewertungen[id] = bewertung;
          return { bewertungen };
        }),

      notizSetzen: (id, text) =>
        set((s) => {
          const notizen = { ...s.notizen };
          const sauber = bereinigeNotiz(text);
          if (sauber) notizen[id] = sauber;
          else delete notizen[id];
          return { notizen };
        }),

      einstellungenAendern: (aenderung) => set((s) => ({ einstellungen: { ...s.einstellungen, ...aenderung } })),

      planHinzufuegen: (plan) =>
        set((s) => ({ plaene: [plan, ...s.plaene].slice(0, MAX_PLAENE), aktuellerPlanId: plan.id })),

      planAendern: (id, aenderung) =>
        set((s) => ({ plaene: s.plaene.map((p) => (p.id === id ? { ...p, ...aenderung } : p)) })),

      tagAendern: (id, index, aenderung) =>
        set((s) => ({
          plaene: s.plaene.map((p) =>
            p.id === id ? { ...p, tage: p.tage.map((t, i) => (i === index ? { ...t, ...aenderung } : t)) } : p,
          ),
        })),

      planLoeschen: (id) =>
        set((s) => {
          const plaene = s.plaene.filter((p) => p.id !== id);
          const einkaufslisten = { ...s.einkaufslisten };
          delete einkaufslisten[id];
          return {
            plaene,
            einkaufslisten,
            aktuellerPlanId: s.aktuellerPlanId === id ? (plaene[0]?.id ?? null) : s.aktuellerPlanId,
          };
        }),

      einkaufAbhaken: (planId, schluessel, mengenText) =>
        set(
          mitListe(planId, (l) => {
            const abgehakt = { ...l.abgehakt };
            if (mengenText === null) delete abgehakt[schluessel];
            else abgehakt[schluessel] = mengenText;
            return { ...l, abgehakt };
          }),
        ),

      eigenenEintragHinzufuegen: (planId, text) =>
        set(mitListe(planId, (l) => ({ ...l, eigene: [...l.eigene, { id: neueId(), text, abgehakt: false }] }))),

      eigenenEintragAbhaken: (planId, id, abgehakt) =>
        set(
          mitListe(planId, (l) => ({ ...l, eigene: l.eigene.map((e) => (e.id === id ? { ...e, abgehakt } : e)) })),
        ),

      eigenenEintragLoeschen: (planId, id) =>
        set(mitListe(planId, (l) => ({ ...l, eigene: l.eigene.filter((e) => e.id !== id) }))),

      einkaufHakenEntfernen: (planId) =>
        set(
          mitListe(planId, (l) => ({
            abgehakt: {},
            eigene: l.eigene.map((e) => ({ ...e, abgehakt: false })),
          })),
        ),

      allesErsetzen: (daten) => set(daten),
      allesLoeschen: () => set(leerePersoenlicheDaten()),
    }),
    {
      name: "kuechenchef",
      version: 1,
      // Gespeicherte Daten beim Laden prüfen und fehlende Werte mit Standardwerten ergänzen
      merge: (gespeichert, aktuell) => ({ ...aktuell, ...bereinigeDaten(gespeichert) }),
      // Nur die Daten speichern, nicht die Funktionen
      partialize: (s): PersoenlicheDaten => nurDaten(s),
    },
  ),
);

/** Der aktuell bearbeitete Wochenplan (oder undefined). */
export const useAktuellerPlan = () => useSpeicher((s) => s.plaene.find((p) => p.id === s.aktuellerPlanId));
