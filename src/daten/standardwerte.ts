import type { Einstellungen, PersoenlicheDaten } from "../types/persoenlich";

export const STANDARD_EINSTELLUNGEN: Einstellungen = {
  standardPersonen: 3,
  dauer: { schnellBis: 20, mittelBis: 35 },
  planRegeln: {
    minVegetarisch: 1,
    fischProWoche: 1,
    maxGleicheBeilage: 2,
    maxSuppen: 1,
    letztePlaeneMeiden: 2,
    keinGleicherHauptbestandteilHintereinander: true,
  },
  design: "system",
};

export const PERSONEN_MIN = 1;
export const PERSONEN_MAX = 8;

export function leerePersoenlicheDaten(): PersoenlicheDaten {
  return {
    version: 1,
    favoriten: [],
    ausprobieren: [],
    bewertungen: {},
    notizen: {},
    einstellungen: structuredClone(STANDARD_EINSTELLUNGEN),
    plaene: [],
    aktuellerPlanId: null,
    einkaufslisten: {},
  };
}
