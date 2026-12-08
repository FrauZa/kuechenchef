import { NavLink, useLocation } from "react-router";
import { BookOpen, CalendarDays, Library, Settings, ShoppingCart, type LucideIcon } from "lucide-react";
import styles from "./Navigation.module.css";

const PUNKTE: { ziel: string; text: string; icon: LucideIcon; auch?: string[] }[] = [
  { ziel: "/", text: "Rezepte", icon: BookOpen, auch: ["/kategorien", "/rezept/"] },
  { ziel: "/wochenplan", text: "Wochenplan", icon: CalendarDays },
  { ziel: "/einkauf", text: "Einkauf", icon: ShoppingCart },
  { ziel: "/sammlungen", text: "Sammlungen", icon: Library, auch: ["/sammlung/"] },
  { ziel: "/einstellungen", text: "Einstellungen", icon: Settings },
];

export default function Navigation() {
  const { pathname } = useLocation();

  return (
    <nav className={styles.leiste} aria-label="Hauptnavigation">
      {PUNKTE.map(({ ziel, text, icon: Icon, auch }) => {
        const aktiv =
          (ziel === "/" ? pathname === "/" : pathname.startsWith(ziel)) || (auch ?? []).some((a) => pathname.startsWith(a));
        return (
          <NavLink
            key={ziel}
            to={ziel}
            className={aktiv ? `${styles.punkt} ${styles.aktiv}` : styles.punkt}
            aria-current={aktiv ? "page" : undefined}
          >
            <Icon size={24} aria-hidden="true" />
            <span>{text}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
