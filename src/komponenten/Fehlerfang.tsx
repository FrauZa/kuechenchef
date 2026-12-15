import { Component, type ReactNode } from "react";
import { Link } from "react-router";

interface Props {
  /** Aktuelle Seite – wechselt sie, wird wieder normal angezeigt. */
  seite: string;
  children: ReactNode;
}

/**
 * Fängt Fehler beim Anzeigen einer Seite ab. Ohne das würde die ganze App weiß,
 * so bleibt die Navigation bedienbar.
 */
export default class Fehlerfang extends Component<Props, { fehler: boolean }> {
  state = { fehler: false };

  static getDerivedStateFromError() {
    return { fehler: true };
  }

  componentDidUpdate(vorher: Props) {
    if (this.state.fehler && vorher.seite !== this.props.seite) this.setState({ fehler: false });
  }

  render() {
    if (!this.state.fehler) return this.props.children;
    return (
      <section>
        <h1>Das hat nicht geklappt</h1>
        <p className="hinweis">Diese Seite lässt sich gerade nicht anzeigen. Deine Daten sind nicht verloren.</p>
        <Link to="/" className="knopf">
          Zu den Rezepten
        </Link>
      </section>
    );
  }
}
