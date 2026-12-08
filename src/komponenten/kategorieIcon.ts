import {
  Beef,
  ChefHat,
  CookingPot,
  Croissant,
  Drumstick,
  Fish,
  Flame,
  Ham,
  Leaf,
  Sandwich,
  Shell,
  Soup,
  UtensilsCrossed,
  Wheat,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  Hähnchen: Drumstick,
  Schwein: Ham,
  Rind: Beef,
  "Fisch & Meeresfrüchte": Fish,
  Vegetarisch: Leaf,
  Nudeln: UtensilsCrossed,
  Reis: Wheat,
  Kartoffeln: CookingPot,
  Gnocchi: Shell,
  Burger: Sandwich,
  "Mexikanisch & Tortillas": Flame,
  "Suppen & Eintöpfe": Soup,
  "Brot & Backen": Croissant,
};

/** Symbol für eine Kategorie; neue Ordner bekommen eine Kochmütze. */
export function kategorieIcon(kategorie: string): LucideIcon {
  return ICONS[kategorie] ?? ChefHat;
}
