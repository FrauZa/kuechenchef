import { Link } from "react-router";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import {
  CalendarPlus,
  Eraser,
  GripVertical,
  ListPlus,
  Lock,
  LockOpen,
  NotebookPen,
  Pencil,
  Salad,
  Shuffle,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import type { Rezept, SammlungsEintrag } from "../../types/rezept";
import { WOCHENTAGE, type PlanTag } from "../../types/persoenlich";
import { tagesDatum } from "../../daten/plan";
import { useSpeicher } from "../../daten/speicher";
import { dauerGruppe, passtZuZeitlimit } from "../../logik/dauer";
import ZeitBadge from "../ZeitBadge";
import styles from "./plan.module.css";

interface Props {
  index: number;
  tag: PlanTag;
  wocheAb: string;
  rezept?: Rezept;
  beilage?: SammlungsEintrag;
  meldung?: string;
  onTauschen: () => void;
  onAuswaehlen: () => void;
  /** Eigenes Gericht eintragen oder bearbeiten */
  onEigenes: () => void;
  onBeilage: () => void;
  onBeilageEntfernen: () => void;
  onLeeren: () => void;
  onSperren: () => void;
  onEinplanen: () => void;
}

export default function TagKarte(p: Props) {
  const { index, tag, rezept } = p;
  const eigenes = !rezept ? tag.eigenesGericht : undefined;
  const grenzen = useSpeicher((s) => s.einstellungen.dauer);
  const id = `tag-${index}`;
  const ziehbar = tag.geplant && (!!rezept || !!eigenes);
  const drag = useDraggable({ id, disabled: !ziehbar });
  const drop = useDroppable({ id, disabled: !tag.geplant });

  const zuLang = rezept && !passtZuZeitlimit(dauerGruppe(rezept.zeit.minuten, grenzen), tag.zeitlimit);
  const verschiebung = drag.transform ? `translate3d(${drag.transform.x}px, ${drag.transform.y}px, 0)` : undefined;

  const klassen = [
    styles.tag,
    !tag.geplant && styles.frei,
    tag.gesperrt && styles.gesperrt,
    drop.isOver && !drag.isDragging && styles.ziel,
    drag.isDragging && styles.ziehen,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <li
      ref={(el) => {
        drag.setNodeRef(el);
        drop.setNodeRef(el);
      }}
      className={klassen}
      style={{ transform: verschiebung }}
    >
      <div className={styles.tagKopf}>
        {ziehbar ? (
          <button
            type="button"
            className={styles.griff}
            {...drag.listeners}
            {...drag.attributes}
            aria-label={`${WOCHENTAGE[index]} verschieben – auf einen anderen Tag ziehen zum Tauschen`}
          >
            <GripVertical size={20} aria-hidden="true" />
          </button>
        ) : (
          <span className={styles.griffPlatz} />
        )}
        <span className={styles.tagName}>
          {WOCHENTAGE[index]} <span className={styles.datum}>{tagesDatum(p.wocheAb, index)}</span>
        </span>
        {tag.geplant && (
          <>
            <span className={styles.personen} title="Personen">
              <Users size={15} aria-hidden="true" /> {tag.personen}
            </span>
            <button
              type="button"
              className={`knopf-rund ${tag.gesperrt ? styles.schlossZu : ""}`}
              onClick={p.onSperren}
              aria-pressed={tag.gesperrt}
              aria-label={tag.gesperrt ? `${WOCHENTAGE[index]} entsperren` : `${WOCHENTAGE[index]} sperren – bleibt bei „Neu vorschlagen“`}
              disabled={!rezept && !eigenes}
            >
              {tag.gesperrt ? <Lock size={20} aria-hidden="true" /> : <LockOpen size={20} aria-hidden="true" />}
            </button>
          </>
        )}
      </div>

      {!tag.geplant && (
        <div className={styles.tagInhalt}>
          <span className="leise">Frei – kein Kochen geplant</span>
          <button type="button" className={`knopf knopf-flach ${styles.klein}`} onClick={p.onEinplanen}>
            <CalendarPlus size={18} aria-hidden="true" /> Einplanen
          </button>
        </div>
      )}

      {tag.geplant && rezept && (
        <>
          <div className={styles.tagInhalt}>
            <Link to={`/rezept/${rezept.id}?p=${tag.personen}`} className={styles.gericht}>
              {rezept.titel}
            </Link>
            <div className={styles.gerichtMeta}>
              <ZeitBadge zeit={rezept.zeit} />
              {zuLang && <span className={styles.warnung}>länger als dein Zeitlimit</span>}
            </div>
            {p.beilage && (
              <div className={styles.beilage}>
                <Salad size={16} aria-hidden="true" />
                <Link to={`/sammlung/${p.beilage.id}?p=${tag.personen}`}>{p.beilage.name}</Link>
                <button type="button" className={styles.beilageWeg} onClick={p.onBeilageEntfernen} aria-label={`${p.beilage.name} entfernen`}>
                  <X size={16} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
          <div className={styles.aktionen}>
            <button type="button" onClick={p.onTauschen} disabled={tag.gesperrt}>
              <Shuffle size={18} aria-hidden="true" /> Tauschen
            </button>
            <button type="button" onClick={p.onAuswaehlen} disabled={tag.gesperrt}>
              <ListPlus size={18} aria-hidden="true" /> Auswählen
            </button>
            <button type="button" onClick={p.onBeilage}>
              <Salad size={18} aria-hidden="true" /> Salat/Dip
            </button>
            <button type="button" onClick={p.onLeeren} disabled={tag.gesperrt}>
              <Eraser size={18} aria-hidden="true" /> Leeren
            </button>
          </div>
        </>
      )}

      {tag.geplant && eigenes && (
        <>
          <div className={styles.tagInhalt}>
            <button type="button" className={`${styles.gericht} ${styles.gerichtKnopf}`} onClick={p.onEigenes}>
              {eigenes.titel}
            </button>
            <div className={styles.gerichtMeta}>
              <span className={styles.eigenMarke}>
                <NotebookPen size={15} aria-hidden="true" /> eigenes Gericht
                {eigenes.zutaten.length > 0 &&
                  ` · ${eigenes.zutaten.length} ${eigenes.zutaten.length === 1 ? "Zutat" : "Zutaten"} auf der Einkaufsliste`}
              </span>
            </div>
            {p.beilage && (
              <div className={styles.beilage}>
                <Salad size={16} aria-hidden="true" />
                <Link to={`/sammlung/${p.beilage.id}?p=${tag.personen}`}>{p.beilage.name}</Link>
                <button type="button" className={styles.beilageWeg} onClick={p.onBeilageEntfernen} aria-label={`${p.beilage.name} entfernen`}>
                  <X size={16} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
          <div className={styles.aktionen}>
            <button type="button" onClick={p.onEigenes} disabled={tag.gesperrt}>
              <Pencil size={18} aria-hidden="true" /> Bearbeiten
            </button>
            <button type="button" onClick={p.onAuswaehlen} disabled={tag.gesperrt}>
              <ListPlus size={18} aria-hidden="true" /> Rezept
            </button>
            <button type="button" onClick={p.onBeilage}>
              <Salad size={18} aria-hidden="true" /> Salat/Dip
            </button>
            <button type="button" onClick={p.onLeeren} disabled={tag.gesperrt}>
              <Eraser size={18} aria-hidden="true" /> Leeren
            </button>
          </div>
        </>
      )}

      {tag.geplant && !rezept && !eigenes && (
        <div className={styles.aktionen}>
          <button type="button" onClick={p.onTauschen}>
            <Sparkles size={18} aria-hidden="true" /> Vorschlagen
          </button>
          <button type="button" onClick={p.onAuswaehlen}>
            <ListPlus size={18} aria-hidden="true" /> Auswählen
          </button>
          <button type="button" onClick={p.onEigenes}>
            <NotebookPen size={18} aria-hidden="true" /> Eigenes
          </button>
        </div>
      )}

      {p.meldung && <p className={styles.meldung}>{p.meldung}</p>}
    </li>
  );
}
