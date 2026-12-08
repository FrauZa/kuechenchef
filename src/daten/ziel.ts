import { useCallback } from "react";
import { useSearchParams } from "react-router";
import { useSpeicher } from "./speicher";
import { PERSONEN_MAX, PERSONEN_MIN } from "./standardwerte";

export const FAKTOREN = [0.5, 1, 2] as const;

/**
 * Gewählte Personenzahl (bzw. Faktor bei Brot) – steht in der Adresse als ?p=…,
 * damit der Kochmodus und das Zurückgehen dieselbe Zahl behalten.
 * Standard: Personenzahl aus den Einstellungen, bei Brot 1×.
 */
export function useZiel(art: "personen" | "faktor") {
  const [params, setParams] = useSearchParams();
  const standard = useSpeicher((s) => s.einstellungen.standardPersonen);

  const roh = Number(params.get("p"));
  let ziel: number;
  if (art === "faktor") ziel = (FAKTOREN as readonly number[]).includes(roh) ? roh : 1;
  else ziel = Number.isInteger(roh) && roh >= PERSONEN_MIN && roh <= PERSONEN_MAX ? roh : standard;

  const setZiel = useCallback(
    (neu: number) => {
      const p = new URLSearchParams(params);
      p.set("p", String(neu));
      setParams(p, { replace: true });
    },
    [params, setParams],
  );

  return [ziel, setZiel] as const;
}
