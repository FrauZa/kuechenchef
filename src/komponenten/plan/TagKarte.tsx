import { Link } from "react-router";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import {
  CakeSlice,
  CalendarPlus,
  Eraser,
  GripVertical,
  ListPlus,
  Lock,
  LockOpen,
  NotebookPen,
  Pencil,
  Plus,
  Salad,
  Shuffle,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import type { Rezept, SammlungsEintrag } from "../../types/rezept";
import { WOCHENTAGE, type PlanExtra, type PlanTag } from "../../types/persoenlich";
import { tagesDatum } from "../../daten/plan";
import { FAKTOREN } from "../../daten/ziel";
import { PERSONEN_MAX, PERSONEN_MIN } from "../../daten/standardwerte";
import { formatiereZahl } from "../../logik/mengen";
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
  /** Rezept zu einer ID (für Extras) */
  rezeptFuer: (id: string) => Rezept | undefined;
  onExtraNeu: () => void;
  onExtraBearbeiten: (id: string) => void;
  onExtraMenge: (id: string, menge: number) => void;
  onExtraEntfernen: (id: string) => void;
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

      <Extras {...p} />

      {p.meldung && <p className={styles.meldung}>{p.meldung}</p>}
    </li>
  );
}

const mengenText = (r: Rezept, menge: number) =>
  r.mengenArt === "faktor" ? `${formatiereZahl(menge)}× Rezept` : `${menge} ${menge === 1 ? "Person" : "Pers."}`;

/** Backen & Dessert: Liste der Extras des Tages und Knopf zum Hinzufügen. */
function Extras(p: Props) {
  const extras = p.tag.extras ?? [];
  const tagName = WOCHENTAGE[p.index];
  return (
    <div className={styles.extras}>
      {extras.length > 0 && (
        <ul className={styles.extraListe}>
          {extras.map((e) => (
            <ExtraZeile
              key={e.id}
              extra={e}
              rezept={e.rezeptId ? p.rezeptFuer(e.rezeptId) : undefined}
              onBearbeiten={() => p.onExtraBearbeiten(e.id)}
              onMenge={(m) => p.onExtraMenge(e.id, m)}
              onEntfernen={() => p.onExtraEntfernen(e.id)}
            />
          ))}
        </ul>
      )}
      <button type="button" className={styles.extraNeu} onClick={p.onExtraNeu} aria-label={`Backen oder Dessert am ${tagName} eintragen`}>
        <Plus size={16} aria-hidden="true" /> Backen &amp; Dessert
      </button>
    </div>
  );
}

interface ExtraZeileProps {
  extra: PlanExtra;
  rezept?: Rezept;
  onBearbeiten: () => void;
  onMenge: (menge: number) => void;
  onEntfernen: () => void;
}

function ExtraZeile({ extra, rezept, onBearbeiten, onMenge, onEntfernen }: ExtraZeileProps) {
  const titel = rezept?.titel ?? extra.eigenes?.titel ?? "(Rezept nicht mehr vorhanden)";
  const mengen = rezept
    ? rezept.mengenArt === "faktor"
      ? [...FAKTOREN]
      : Array.from({ length: PERSONEN_MAX - PERSONEN_MIN + 1 }, (_, i) => PERSONEN_MIN + i)
    : [];
  if (rezept && !mengen.includes(extra.menge)) mengen.push(extra.menge);
  const anzahl = extra.eigenes?.zutaten.length ?? 0;

  return (
    <li className={styles.extraZeile}>
      <CakeSlice size={16} aria-hidden="true" className={styles.extraIcon} />
      <span className={styles.extraTitel}>
        {rezept ? (
          <Link to={`/rezept/${rezept.id}?p=${extra.menge}`}>{titel}</Link>
        ) : extra.eigenes ? (
          <button type="button" className={styles.gerichtKnopf} onClick={onBearbeiten}>
            {titel}
          </button>
        ) : (
          <span className="leise">{titel}</span>
        )}
        {extra.eigenes && (
          <span className={styles.extraInfo}>
            {anzahl > 0 ? ` · ${anzahl} ${anzahl === 1 ? "Zutat" : "Zutaten"}` : " · ohne Zutaten"}
          </span>
        )}
      </span>
      {rezept && (
        <select
          className={styles.extraMenge}
          value={extra.menge}
          onChange={(ev) => onMenge(Number(ev.target.value))}
          aria-label={`Menge für ${titel}`}
        >
          {mengen.map((m) => (
            <option key={m} value={m}>
              {mengenText(rezept, m)}
            </option>
          ))}
        </select>
      )}
      <button type="button" className={styles.beilageWeg} onClick={onEntfernen} aria-label={`${titel} entfernen`}>
        <X size={16} aria-hidden="true" />
      </button>
    </li>
  );
}
