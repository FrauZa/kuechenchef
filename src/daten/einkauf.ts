import { useMemo } from "react";
import gruppenConfig from "../../config/einkauf-gruppen.json";
import { berechneEinkauf, istAbgehakt, type Posten } from "../logik/einkauf";
import type { Wochenplan } from "../types/persoenlich";
import type { Rezept, SammlungsEintrag } from "../types/rezept";
import { useSpeicher } from "./speicher";

/** Einkaufsliste zum Plan – berechnet aus dem Plan, Haken und eigene Einträge aus dem Speicher. */
export function useEinkaufsliste(plan: Wochenplan, rezepte: Rezept[], sammlungen: SammlungsEintrag[]) {
  const gespeichert = useSpeicher((s) => s.einkaufslisten[plan.id]);
  const liste = useMemo(
    () =>
      berechneEinkauf(
        plan.tage,
        new Map(rezepte.map((r) => [r.id, r])),
        new Map(sammlungen.map((s) => [s.id, s])),
        gruppenConfig,
        gespeichert?.eigene,
      ),
    [plan.tage, rezepte, sammlungen, gespeichert?.eigene],
  );
  const erledigt = (p: Posten) => istAbgehakt(p, gespeichert);
  return { liste, gespeichert, erledigt };
}
