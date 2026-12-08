import { Heart } from "lucide-react";
import { useSpeicher } from "../daten/speicher";

/** Herz zum Merken als Favorit. */
export default function FavoritKnopf({ id, titel, className }: { id: string; titel: string; className?: string }) {
  const istFavorit = useSpeicher((s) => s.favoriten.includes(id));
  const umschalten = useSpeicher((s) => s.favoritUmschalten);

  return (
    <button
      type="button"
      className={`knopf-rund nicht-drucken ${className ?? ""}`}
      aria-pressed={istFavorit}
      aria-label={istFavorit ? `${titel} aus den Favoriten entfernen` : `${titel} als Favorit merken`}
      onClick={() => umschalten(id)}
      style={istFavorit ? { color: "var(--herz)" } : undefined}
    >
      <Heart size={24} fill={istFavorit ? "currentColor" : "none"} aria-hidden="true" />
    </button>
  );
}
