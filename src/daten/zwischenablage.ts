/**
 * Text in die Zwischenablage kopieren.
 * navigator.clipboard gibt es nur über https oder localhost – im WLAN über http
 * wird deshalb der ältere Weg über ein unsichtbares Textfeld versucht.
 * Gibt false zurück, wenn beides nicht klappt (dann zeigt die Seite den Text zum Markieren an).
 */
export async function kopiere(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // weiter mit dem Ersatzweg
  }
  try {
    const feld = document.createElement("textarea");
    feld.value = text;
    feld.setAttribute("readonly", "");
    feld.style.position = "fixed";
    feld.style.opacity = "0";
    document.body.appendChild(feld);
    feld.select();
    const ok = document.execCommand("copy");
    feld.remove();
    return ok;
  } catch {
    return false;
  }
}

/** Teilen-Menü des Handys (WhatsApp, Notizen, …). false = nicht verfügbar oder abgebrochen. */
export async function teile(titel: string, text: string): Promise<"geteilt" | "abgebrochen" | "nicht-verfuegbar"> {
  if (!navigator.share) return "nicht-verfuegbar";
  try {
    await navigator.share({ title: titel, text });
    return "geteilt";
  } catch (e) {
    return (e as Error).name === "AbortError" ? "abgebrochen" : "nicht-verfuegbar";
  }
}
