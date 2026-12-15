import { useEffect } from "react";
import { Route, Routes, useLocation, useNavigationType } from "react-router";
import Navigation from "./komponenten/Navigation";
import UpdateHinweis from "./komponenten/UpdateHinweis";
import Fehlerfang from "./komponenten/Fehlerfang";
import Platzhalter from "./komponenten/Platzhalter";
import Uebersicht from "./seiten/Uebersicht";
import Kategorien from "./seiten/Kategorien";
import RezeptAnsicht from "./seiten/RezeptAnsicht";
import Kochmodus from "./seiten/Kochmodus";
import SammlungsEintragAnsicht from "./seiten/SammlungsEintragAnsicht";
import WochenplanSeite from "./seiten/Wochenplan";
import WochenplanVerlauf from "./seiten/WochenplanVerlauf";
import Einkauf from "./seiten/Einkauf";
import Sammlungen from "./seiten/Sammlungen";
import Einstellungen from "./seiten/Einstellungen";
import { useSpeicher } from "./daten/speicher";
import { datenquelle } from "./daten/rezeptdaten";

export default function App() {
  const design = useSpeicher((s) => s.einstellungen.design);
  const { pathname } = useLocation();
  const navigationsArt = useNavigationType();

  // Hell/Dunkel: "system" folgt der Handy-Einstellung
  useEffect(() => {
    const root = document.documentElement;
    if (design === "system") delete root.dataset.theme;
    else root.dataset.theme = design === "dunkel" ? "dark" : "light";
  }, [design]);

  // Neue Seite: nach oben scrollen. Beim Zurückgehen (POP) die Position behalten.
  useEffect(() => {
    if (navigationsArt !== "POP") window.scrollTo(0, 0);
  }, [pathname, navigationsArt]);

  // Tablet-Version: Rezeptseiten nutzen die ganze Breite (mehr große Karten nebeneinander)
  const breit = datenquelle === "lokal" && (pathname === "/" || pathname === "/kategorien");

  return (
    <div className="app">
      <main className={breit ? "inhalt inhalt-breit" : "inhalt"}>
        <Fehlerfang seite={pathname}>
          <Routes>
            <Route path="/" element={<Uebersicht />} />
            <Route path="/kategorien" element={<Kategorien />} />
            <Route path="/rezept/:id" element={<RezeptAnsicht />} />
            <Route path="/rezept/:id/kochen" element={<Kochmodus />} />
            <Route path="/sammlung/:id" element={<SammlungsEintragAnsicht />} />
            <Route path="/wochenplan" element={<WochenplanSeite />} />
            <Route path="/wochenplan/verlauf" element={<WochenplanVerlauf />} />
            <Route path="/einkauf" element={<Einkauf />} />
            <Route path="/sammlungen" element={<Sammlungen />} />
            <Route path="/einstellungen" element={<Einstellungen />} />
            <Route path="*" element={<Platzhalter titel="Seite nicht gefunden" />} />
          </Routes>
        </Fehlerfang>
      </main>
      <UpdateHinweis />
      <Navigation />
    </div>
  );
}
