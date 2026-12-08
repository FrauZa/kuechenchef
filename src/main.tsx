import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router";

// Schrift lokal eingebunden (keine Anfragen an Google).
// Nur der lateinische Zeichensatz – enthält alle deutschen Zeichen (ä, ö, ü, ß, „ “, –, ½).
import "@fontsource/source-sans-3/latin-400.css";
import "@fontsource/source-sans-3/latin-600.css";
import "@fontsource/source-sans-3/latin-700.css";

import "./styles/global.css";
import App from "./App";
import { starteAbgleich } from "./daten/abgleich";

// Abgleich mit den anderen Geräten (nur wenn in den Einstellungen verbunden)
starteAbgleich();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
);
