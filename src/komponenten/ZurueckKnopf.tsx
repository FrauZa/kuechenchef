import { useLocation, useNavigate } from "react-router";
import { ChevronLeft } from "lucide-react";

/** Zurück zur vorherigen Seite – oder zur Rezeptliste, wenn die Seite direkt geöffnet wurde. */
export default function ZurueckKnopf({ ersatz = "/" }: { ersatz?: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  const kannZurueck = location.key !== "default";

  return (
    <button
      type="button"
      className="knopf knopf-flach nicht-drucken"
      style={{ paddingLeft: 4, marginLeft: -4 }}
      onClick={() => (kannZurueck ? navigate(-1) : navigate(ersatz))}
    >
      <ChevronLeft size={20} aria-hidden="true" /> Zurück
    </button>
  );
}
