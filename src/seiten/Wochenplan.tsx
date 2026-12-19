import { useState } from "react";
import { Link } from "react-router";
import { DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { CalendarPlus, History, Info, NotebookPen, Printer, Settings2, ShoppingCart, Shuffle, Undo2 } from "lucide-react";
import Ladezustand from "../komponenten/Ladezustand";
import AbgleichStatus from "../komponenten/AbgleichStatus";
import Dialog from "../komponenten/Dialog";
import TagKarte from "../komponenten/plan/TagKarte";
import TageEinstellungen from "../komponenten/plan/TageEinstellungen";
import RezeptAuswahl from "../komponenten/plan/RezeptAuswahl";
import BeilagenAuswahl from "../komponenten/plan/BeilagenAuswahl";
import EigenesGerichtFormular from "../komponenten/plan/EigenesGerichtFormular";
import ExtraAuswahl, { EXTRA_FORMULAR } from "../komponenten/plan/ExtraAuswahl";
import WochenplanDruck from "../komponenten/druck/WochenplanDruck";
import { useEinkaufsliste } from "../daten/einkauf";
import { useAktuellerPlan, useSpeicher } from "../daten/speicher";
import {
  aufMontag,
  kuerzlicheRezepte,
  leererPlan,
  OHNE_GERICHT,
  plusTage,
  standardWocheAb,
  tageAusVorlage,
  usePlanKontext,
} from "../daten/plan";
import { neueId } from "../daten/id";
import { MAX_EXTRAS } from "../daten/sicherung";
import { begruendung, erzeugePlan, pruefePlan, tauscheTag } from "../logik/wochenplan";
import { WOCHENTAGE, type PlanExtra, type PlanTag, type Wochenplan } from "../types/persoenlich";
import type { Rezept, SammlungsEintrag } from "../types/rezept";
import styles from "./Wochenplan.module.css";

export default function WochenplanSeite() {
  return (
    <section>
      <header className={`${styles.kopf} nicht-drucken`}>
        <h1>Wochenplan</h1>
        <Link to="/wochenplan/verlauf" className="knopf knopf-flach">
          <History size={18} aria-hidden="true" /> Verlauf
        </Link>
      </header>
      <AbgleichStatus />
      <Ladezustand>{(daten) => <Planung rezepte={daten.rezepte} sammlungen={daten.sammlungen} />}</Ladezustand>
    </section>
  );
}

function Planung({ rezepte, sammlungen }: { rezepte: Rezept[]; sammlungen: SammlungsEintrag[] }) {
  const plan = useAktuellerPlan();
  return plan ? (
    <PlanAnsicht plan={plan} rezepte={rezepte} sammlungen={sammlungen} />
  ) : (
    <ErsterPlan rezepte={rezepte} />
  );
}

/** Neuen Plan erzeugen – Einstellungen aus dem letzten Plan übernehmen, Rezepte der letzten Pläne meiden. */
function useNeuerPlan(rezepte: Rezept[]) {
  const plaene = useSpeicher((s) => s.plaene);
  const hinzufuegen = useSpeicher((s) => s.planHinzufuegen);
  const ctx = usePlanKontext(rezepte, null);
  return (wocheAb: string, tage: PlanTag[]) => {
    const kuerzlich = kuerzlicheRezepte(plaene, null, ctx.regeln.letztePlaeneMeiden);
    const plan = leererPlan(wocheAb, tage);
    hinzufuegen({ ...plan, tage: erzeugePlan(tage, { ...ctx, kuerzlich }) });
  };
}

// ---------- Noch kein Plan ----------

function ErsterPlan({ rezepte }: { rezepte: Rezept[] }) {
  const standardPersonen = useSpeicher((s) => s.einstellungen.standardPersonen);
  const [tage, setTage] = useState(() => tageAusVorlage(standardPersonen));
  const erzeugen = useNeuerPlan(rezepte);

  return (
    <>
      <p>
        Hier bekommst du einen ausgewogenen Vorschlag für die Woche – mit Abwechslung bei Fleisch, Fisch und vegetarisch und
        bei den Beilagen. Du kannst danach jeden Tag tauschen, selbst wählen oder sperren.
      </p>
      <h2 className={styles.unter}>An welchen Tagen kochst du?</h2>
      <TageEinstellungen
        tage={tage}
        onAendern={(i, a) => setTage((alt) => alt.map((t, j) => (j === i ? { ...t, ...a } : t)))}
      />
      <button
        type="button"
        className={`knopf knopf-haupt ${styles.breit}`}
        onClick={() => erzeugen(standardWocheAb(), tage)}
        disabled={!tage.some((t) => t.geplant)}
      >
        <Shuffle size={20} aria-hidden="true" /> Plan vorschlagen
      </button>
    </>
  );
}

// ---------- Plan anzeigen und anpassen ----------

/** Offenes Auswahlfenster. Bei "extra" mit extraId: selbst eingetragenes Extra bearbeiten. */
type Auswahl = { art: "rezept" | "beilage" | "eigenes" | "extra"; index: number; extraId?: string } | null;

function PlanAnsicht({ plan, rezepte, sammlungen }: { plan: Wochenplan; rezepte: Rezept[]; sammlungen: SammlungsEintrag[] }) {
  const planAendern = useSpeicher((s) => s.planAendern);
  const tagAendern = useSpeicher((s) => s.tagAendern);
  const ctx = usePlanKontext(rezepte, plan.id);
  const neuerPlan = useNeuerPlan(rezepte);
  const standardPersonen = useSpeicher((s) => s.einstellungen.standardPersonen);

  const [einstellungenOffen, setEinstellungenOffen] = useState(false);
  const [auswahl, setAuswahl] = useState<Auswahl>(null);
  const [vorher, setVorher] = useState<PlanTag[] | null>(null);
  const [meldungen, setMeldungen] = useState<Record<number, string>>({});
  const [druckFrage, setDruckFrage] = useState(false);
  const [druckMitEinkauf, setDruckMitEinkauf] = useState(true);
  const einkauf = useEinkaufsliste(plan, rezepte, sammlungen);

  const nachId = new Map(rezepte.map((r) => [r.id, r]));
  const sammlungNachId = new Map(sammlungen.map((s) => [s.id, s]));
  const imPlan = new Map(plan.tage.flatMap((t, i) => (t.geplant && t.rezeptId ? [[t.rezeptId, i] as const] : [])));

  const setzeTage = (tage: PlanTag[], merken = false) => {
    setVorher(merken ? plan.tage : null);
    setMeldungen({});
    planAendern(plan.id, { tage });
  };
  const aendereTag = (i: number, a: Partial<PlanTag>) => {
    setVorher(null);
    setMeldungen((m) => ({ ...m, [i]: "" }));
    tagAendern(plan.id, i, a);
  };

  // Backen & Dessert
  const setzeExtras = (i: number, extras: PlanExtra[]) => aendereTag(i, { extras: extras.length ? extras : undefined });
  const extraHinzufuegen = (i: number, extra: Omit<PlanExtra, "id">) => {
    const bisher = plan.tage[i].extras ?? [];
    if (bisher.length < MAX_EXTRAS) setzeExtras(i, [...bisher, { id: neueId(), ...extra }]);
  };
  const extraAendern = (i: number, id: string, a: Partial<PlanExtra>) =>
    setzeExtras(i, (plan.tage[i].extras ?? []).map((e) => (e.id === id ? { ...e, ...a } : e)));
  const extraEntfernen = (i: number, id: string) => setzeExtras(i, (plan.tage[i].extras ?? []).filter((e) => e.id !== id));

  const neuVorschlagen = () => setzeTage(erzeugePlan(plan.tage, ctx), true);
  const tauschen = (i: number) => {
    const neu = tauscheTag(plan.tage, i, ctx);
    if (neu) setzeTage(neu);
    else setMeldungen({ [i]: "Kein anderes passendes Rezept gefunden – wähle eins selbst aus." });
  };

  const sensoren = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor));
  const beimAblegen = (e: DragEndEvent) => {
    if (!e.over || e.over.id === e.active.id) return;
    const a = Number(String(e.active.id).slice(4));
    const b = Number(String(e.over.id).slice(4));
    // Gericht, Beilage und Sperre wandern mit – Personen und Zeitlimit bleiben beim Tag
    const gericht = (t: PlanTag) => ({
      rezeptId: t.rezeptId,
      eigenesGericht: t.eigenesGericht,
      beilageId: t.beilageId,
      gesperrt: t.gesperrt,
    });
    const tage = [...plan.tage];
    tage[a] = { ...plan.tage[a], ...gericht(plan.tage[b]) };
    tage[b] = { ...plan.tage[b], ...gericht(plan.tage[a]) };
    setzeTage(tage);
  };

  const hinweise = pruefePlan(plan.tage, ctx);
  const text = begruendung(plan.tage, rezepte);
  const anzahlGeplant = plan.tage.filter((t) => t.geplant && t.rezeptId).length;
  const auswahlTag = auswahl ? plan.tage[auswahl.index] : null;
  const auswahlExtra = auswahl?.extraId ? auswahlTag?.extras?.find((e) => e.id === auswahl.extraId) : undefined;

  return (
    <>
      <div className="nicht-drucken">
      <div className={styles.woche}>
        <label>
          Woche ab
          <input
            type="date"
            value={plan.wocheAb}
            onChange={(e) => e.target.value && planAendern(plan.id, { wocheAb: aufMontag(e.target.value) })}
          />
        </label>
        <button type="button" className="knopf knopf-flach" aria-expanded={einstellungenOffen} onClick={() => setEinstellungenOffen(!einstellungenOffen)}>
          <Settings2 size={18} aria-hidden="true" /> Tage einstellen
        </button>
      </div>

      {einstellungenOffen && <TageEinstellungen tage={plan.tage} onAendern={aendereTag} />}

      <div className={styles.knoepfe}>
        <button type="button" className="knopf knopf-haupt" onClick={neuVorschlagen}>
          <Shuffle size={20} aria-hidden="true" /> Neu vorschlagen
        </button>
        {vorher && (
          <button type="button" className="knopf" onClick={() => setzeTage(vorher)}>
            <Undo2 size={18} aria-hidden="true" /> Rückgängig
          </button>
        )}
      </div>
      {plan.tage.some((t) => t.geplant && (t.gesperrt || t.eigenesGericht)) && (
        <p className={styles.klein}>Gesperrte Tage (Schloss) und eigene Gerichte bleiben beim Neu-Vorschlagen, wie sie sind.</p>
      )}

      <DndContext sensors={sensoren} onDragEnd={beimAblegen}>
        <ul className={styles.liste}>
          {plan.tage.map((t, i) => (
            <TagKarte
              key={i}
              index={i}
              tag={t}
              wocheAb={plan.wocheAb}
              rezept={t.rezeptId ? nachId.get(t.rezeptId) : undefined}
              beilage={t.beilageId ? sammlungNachId.get(t.beilageId) : undefined}
              meldung={meldungen[i]}
              onTauschen={() => tauschen(i)}
              onAuswaehlen={() => setAuswahl({ art: "rezept", index: i })}
              onEigenes={() => setAuswahl({ art: "eigenes", index: i })}
              onBeilage={() => setAuswahl({ art: "beilage", index: i })}
              onBeilageEntfernen={() => aendereTag(i, { beilageId: undefined })}
              onLeeren={() => aendereTag(i, OHNE_GERICHT)}
              onSperren={() => aendereTag(i, { gesperrt: !t.gesperrt })}
              onEinplanen={() => aendereTag(i, { geplant: true })}
              rezeptFuer={(id) => nachId.get(id)}
              onExtraNeu={() => setAuswahl({ art: "extra", index: i })}
              onExtraBearbeiten={(id) => setAuswahl({ art: "extra", index: i, extraId: id })}
              onExtraMenge={(id, menge) => extraAendern(i, id, { menge })}
              onExtraEntfernen={(id) => extraEntfernen(i, id)}
            />
          ))}
        </ul>
      </DndContext>
      <p className={styles.klein}>Tipp: Am Griff ⋮⋮ links ziehen und auf einem anderen Tag loslassen, um zwei Tage zu tauschen.</p>

      {anzahlGeplant > 0 && (
        <div className={styles.zusammenfassung}>
          <p>
            <strong>Diese Woche:</strong> {text}
          </p>
          {hinweise.length === 0 ? (
            <p className="leise">Alles ausgewogen – alle Regeln sind erfüllt.</p>
          ) : (
            <ul className={styles.hinweise}>
              {hinweise.map((h) => (
                <li key={h.regel}>
                  <Info size={16} aria-hidden="true" /> {h.text}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className={styles.knoepfe}>
        <Link to="/einkauf" className="knopf">
          <ShoppingCart size={18} aria-hidden="true" /> Einkaufsliste
        </Link>
        <button
          type="button"
          className="knopf"
          onClick={() => {
            const naechste = plusTage(plan.wocheAb, 7);
            const wocheAb = naechste > standardWocheAb() ? naechste : standardWocheAb();
            neuerPlan(wocheAb, tageAusVorlage(standardPersonen, plan.tage));
            setVorher(null);
            window.scrollTo(0, 0);
          }}
        >
          <CalendarPlus size={18} aria-hidden="true" /> Neuer Plan für die nächste Woche
        </button>
        <button type="button" className="knopf" onClick={() => setDruckFrage(true)}>
          <Printer size={18} aria-hidden="true" /> Drucken
        </button>
      </div>
      </div>

      <WochenplanDruck
        plan={plan}
        rezepte={rezepte}
        sammlungen={sammlungen}
        einkauf={druckMitEinkauf ? einkauf : null}
      />

      <Dialog offen={druckFrage} titel="Wochenplan drucken" onSchliessen={() => setDruckFrage(false)}>
        <p className="leise">Der Plan wird als Tabelle auf einer A4-Seite gedruckt. Im Druckfenster kannst du auch „Als PDF speichern“ wählen.</p>
        <label className={styles.druckOption}>
          <input type="checkbox" checked={druckMitEinkauf} onChange={(e) => setDruckMitEinkauf(e.target.checked)} />
          Einkaufsliste als Seite 2 mitdrucken
        </label>
        <button
          type="button"
          className={`knopf knopf-haupt ${styles.breit}`}
          onClick={() => {
            setDruckFrage(false);
            setTimeout(() => window.print(), 100); // erst das Fenster schließen lassen
          }}
        >
          <Printer size={20} aria-hidden="true" /> Drucken
        </button>
      </Dialog>

      <Dialog
        offen={auswahl?.art === "rezept"}
        titel={auswahl ? `Rezept für ${WOCHENTAGE[auswahl.index]}` : ""}
        onSchliessen={() => setAuswahl(null)}
      >
        {auswahl && auswahlTag && (
          <>
            <button
              type="button"
              className={`knopf knopf-flach ${styles.eigenesKnopf}`}
              onClick={() => setAuswahl({ art: "eigenes", index: auswahl.index })}
            >
              <NotebookPen size={18} aria-hidden="true" /> Nicht dabei? Eigenes Gericht eintragen
            </button>
            <RezeptAuswahl
              rezepte={rezepte}
              zeitlimit={auswahlTag.zeitlimit}
              imPlan={imPlan}
              onWaehlen={(id) => {
                aendereTag(auswahl.index, { rezeptId: id, eigenesGericht: undefined, beilageId: undefined });
                setAuswahl(null);
              }}
            />
          </>
        )}
      </Dialog>

      <Dialog
        offen={auswahl?.art === "eigenes"}
        titel={auswahl ? `Eigenes Gericht für ${WOCHENTAGE[auswahl.index]}` : ""}
        onSchliessen={() => setAuswahl(null)}
      >
        {auswahl && auswahlTag && (
          <EigenesGerichtFormular
            gericht={auswahlTag.rezeptId ? undefined : auswahlTag.eigenesGericht}
            onSpeichern={(gericht) => {
              // Salat/Dip bleibt nur, wenn schon vorher ein eigenes Gericht da war
              const bleibtBeilage = !auswahlTag.rezeptId && !!auswahlTag.eigenesGericht;
              aendereTag(auswahl.index, {
                rezeptId: null,
                eigenesGericht: gericht,
                ...(bleibtBeilage ? {} : { beilageId: undefined }),
              });
              setAuswahl(null);
            }}
          />
        )}
      </Dialog>

      <Dialog
        offen={auswahl?.art === "extra"}
        titel={auswahl ? `Backen & Dessert am ${WOCHENTAGE[auswahl.index]}` : ""}
        onSchliessen={() => setAuswahl(null)}
      >
        {auswahl && auswahlTag && auswahlExtra?.eigenes && (
          <EigenesGerichtFormular
            key={auswahlExtra.id}
            gericht={auswahlExtra.eigenes}
            onSpeichern={(eigenes) => {
              extraAendern(auswahl.index, auswahlExtra.id, { eigenes });
              setAuswahl(null);
            }}
            {...EXTRA_FORMULAR}
          />
        )}
        {auswahl && auswahlTag && !auswahl.extraId && (
          <ExtraAuswahl
            key={auswahl.index}
            rezepte={rezepte}
            onRezept={(r) => {
              const menge = r.mengenArt === "faktor" ? 1 : auswahlTag.geplant ? auswahlTag.personen : standardPersonen;
              extraHinzufuegen(auswahl.index, { rezeptId: r.id, menge });
              setAuswahl(null);
            }}
            onEigenes={(eigenes) => {
              extraHinzufuegen(auswahl.index, { rezeptId: null, eigenes, menge: 1 });
              setAuswahl(null);
            }}
          />
        )}
      </Dialog>

      <Dialog
        offen={auswahl?.art === "beilage"}
        titel={auswahl ? `Salat oder Dip für ${WOCHENTAGE[auswahl.index]}` : ""}
        onSchliessen={() => setAuswahl(null)}
      >
        {auswahl && auswahlTag && (
          <BeilagenAuswahl
            rezept={auswahlTag.rezeptId ? nachId.get(auswahlTag.rezeptId) : undefined}
            sammlungen={sammlungen}
            onWaehlen={(id) => {
              aendereTag(auswahl.index, { beilageId: id });
              setAuswahl(null);
            }}
          />
        )}
      </Dialog>
    </>
  );
}
