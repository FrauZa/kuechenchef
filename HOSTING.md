# Küchenchef veröffentlichen

Es gibt zwei Varianten der App. Welche gebaut wird, steht in **`datenquelle.config.ts`**:

| | **Tablet-Version** (`"lokal"`, Standard) | **NAS-Version** (`"nas"`) |
|---|---|---|
| Wo läuft die Seite? | Vercel, über GitHub | Synology (oder Vercel per Befehl) |
| Wo liegen die Rezepte? | Nur auf dem Tablet. Einmal die Datei `rezepte.json` auswählen, das Gerät merkt sie sich. | In der Seite selbst (`data/rezepte.json`) |
| Rezepte neu machen | `npm run export`, dann auf dem Tablet „Rezepte aktualisieren“ | `npm run import`, dann neu bauen und hochladen |
| Anleitung | [Tablet-Version: Vercel über GitHub](#tablet-version-vercel-über-github) | ab [Gemeinsame Daten auf der Synology](#gemeinsame-daten-auf-der-synology) |

**Umschalten:** In `datenquelle.config.ts` die Zeile `export const DATENQUELLE … = "lokal";` auf `"nas"` ändern (oder zurück) und neu bauen.

---

## Tablet-Version: Vercel über GitHub

Die Seite auf Vercel enthält **keine Rezepte**. Die Rezepte kommen als eine Datei auf das Tablet und bleiben im Browser des Tablets gespeichert.

Dieses Projekt (Ordner `Küchenchef-Tablet`) ist ein eigenes Git-Repository **ohne Rezepte**. Darin fehlen `public/data/rezepte.json` und die Word-Beispiele, und `.gitignore` hält sie auch künftig heraus. Die NAS-Version mit ihrem bisherigen Verlauf liegt weiter im Ordner `Küchenchef`.

### 1. Rezepte-Datei erzeugen (am PC)

Im Terminal von VS Code:

```
npm run export
```

Das liest deine Word-Rezepte aus `D:\OneDrive\Desktop\Rezepte\Rezeptsammlung` und schreibt **eine** Datei:

`D:\OneDrive\Desktop\Rezepte\Küchenchef-Tablet\rezepte.json`

Darin stehen alle Rezepte mit Titel, Kategorien, Portionen (Mengen für 2, 3 und 4 Personen), Zutaten, Schritten, Tipps und Salaten/Dips/Soßen.

**Fotos (freiwillig):** Lege Fotos der Gerichte in den Ordner `D:\OneDrive\Desktop\Rezepte\Bilder`. Der Dateiname muss mit der Rezeptnummer beginnen, z. B. `Rezept_07.jpg` oder `Rezept_07_Lasagne.webp`. Erlaubt sind jpg, png und webp. Verkleinere die Fotos vorher auf etwa 1200 Pixel Breite, dann bleibt die Datei klein. Rezepte ohne Foto zeigen das Symbol ihrer Kategorie.

Andere Speicherorte stellst du in `rezepte.config.json` ein (`"exportDatei"`, `"bilderordner"`). Eine fremde Datei gleichen Namens überschreibt das Skript nie.

### 2. Einmalig: Projekt auf GitHub hochladen

1. Auf https://github.com ein kostenloses Konto anlegen und anmelden.
2. Oben rechts **+** → **New repository**:
   - Name: z. B. `kuechenchef`
   - **Private** empfohlen. Rezepte sind zwar keine enthalten, aber so bleibt dein Projekt für dich.
   - Kein README, keine .gitignore, keine Lizenz hinzufügen.
   - **Create repository**.
3. GitHub zeigt jetzt eine Adresse wie `https://github.com/DEINNAME/kuechenchef.git`. Im Terminal von VS Code:
   ```
   git remote add origin https://github.com/DEINNAME/kuechenchef.git
   git push -u origin main
   ```
   Wichtig: Das Terminal muss im Ordner `Küchenchef-Tablet` geöffnet sein (*Datei → Ordner öffnen…* in VS Code), nicht im alten Ordner `Küchenchef`.

   Beim ersten Mal öffnet sich ein Fenster zur Anmeldung bei GitHub. Bestätige es im Browser.

### 3. Einmalig: Vercel mit GitHub verbinden

1. Auf https://vercel.com → **Sign Up** → **Continue with GitHub**. Tarif **Hobby** (kostenlos).
2. **Add New… → Project**. Bei *Import Git Repository* auf **Install** bzw. **Adjust GitHub App Permissions** tippen und Vercel den Zugriff auf das Repository `kuechenchef` erlauben.
3. Neben `kuechenchef` auf **Import** tippen. Alle Einstellungen kommen aus `vercel.json` (Vite, `npm run build`, Ordner `dist`). Nichts ändern → **Deploy**.
4. Nach etwa einer Minute ist die Seite fertig. Im Bauprotokoll steht `Datenquelle: lokal – … die Seite enthält keine Rezeptdaten`.

Die Adresse steht unter **Domains**, z. B. **`https://kuechenchef-xyz.vercel.app`**. https ist automatisch dabei.

Ab jetzt gilt: Nach jeder Änderung an der App genügt im Terminal

```
git add -A
git commit -m "Was sich geändert hat"
git push
```

Dann baut Vercel die Seite automatisch neu. Auf dem Tablet erscheint danach „Neue Version verfügbar“. Für neue Rezepte brauchst du das nicht, siehe unten.

### 4. Auf dem Tablet einrichten

1. Die Datei `rezepte.json` muss auf dem Tablet erreichbar sein. Am einfachsten über die **OneDrive-App**, denn der Ordner `Rezepte` liegt schon in OneDrive.
2. Die Vercel-Adresse im Browser öffnen und als App installieren:
   - **iPad (Safari):** *Teilen* → **Zum Home-Bildschirm**.
   - **Android (Chrome):** Menü **⋮** → **App installieren**.

   Wichtig auf dem iPad: Öffne die App danach immer über das Symbol auf dem Home-Bildschirm. Safari allein löscht Daten von Seiten, die eine Woche nicht benutzt wurden.
3. In der App auf **Rezepte-Datei auswählen** tippen:
   - **iPad:** *Durchsuchen* → **OneDrive** → `Rezepte` → `Küchenchef-Tablet` → `rezepte.json`
   - **Android:** Menü **☰** → **OneDrive** → `Rezepte` → `Küchenchef-Tablet` → `rezepte.json`

   Fehlt OneDrive in der Liste, lade die Datei vorher in der OneDrive-App herunter („Herunterladen“ bzw. „In Dateien sichern“). Dann liegt sie unter *Downloads*.
4. Fertig. Die Rezepte bleiben auf dem Tablet, auch ohne Internet.

### Neue oder geänderte Rezepte

1. Am PC: `npm run export`
2. Auf dem Tablet: **Rezepte aktualisieren**. Der Knopf steht unten auf der Rezepte-Seite und unter *Einstellungen → Rezepte*. Dann die neue `rezepte.json` wählen.

Favoriten, Bewertungen, Notizen, Wochenpläne und Einkaufslisten bleiben dabei erhalten.

### Datenschutz bei der Tablet-Version

- Auf Vercel liegt nur die App selbst, **keine Rezepte**.
- Vercel speichert technische Zugriffsprotokolle wie IP-Adressen.
- Die Rezepte gehen vom Tablet nirgendwohin. Sie liegen im Speicher des Browsers.
- Auch auf GitHub liegen keine Rezepte. Vor jedem Hochladen kannst du mit `git status` prüfen, dass keine `rezepte.json` und keine `.docx`-Datei dabei ist.

---

## NAS-Version

> **Vorher umstellen:** Für alle folgenden Wege muss in `datenquelle.config.ts` `"nas"` stehen. Sonst fehlen in der gebauten App die Rezepte. Beim Bauen zeigt das Terminal an, welche Datenquelle aktiv ist (`Datenquelle: nas …`).
> Am einfachsten nimmst du dafür den alten Ordner `Küchenchef`, Zweig `nas-version`: Dort ist alles wie bisher, samt Rezepten.
> In diesem Ordner hier fehlt `public/data/rezepte.json`. Für die NAS-Variante müsstest du erst `npm run import` ausführen. Die Datei bleibt dann nur auf dem PC.

Mit dieser Anleitung ist die App auf dem Handy erreichbar, auch wenn dein Computer aus ist. Es gibt drei Wege:

| | **Synology mit gemeinsamen Daten** | **Synology (Web Station)** | **Vercel** |
|---|---|---|---|
| Mehrere Geräte sehen dieselben Pläne, Listen, Notizen | **Ja** | Nein | Nein |
| Wo liegen die Rezepte? | Auf deinem NAS zu Hause | Auf deinem NAS zu Hause | Bei Vercel (US-Firma) |
| Erreichbar | Im Heimnetz, auf Wunsch auch unterwegs | Im Heimnetz, auf Wunsch auch unterwegs | Überall mit Internet |
| https (nötig für Offline & Installieren) | Einrichtung nötig | Einrichtung nötig | Automatisch |
| Kosten | Keine | Keine | Keine („Hobby“-Tarif) |
| Aufwand | Mittel | Mittel | Gering |

**Für mehrere Geräte nimmst du den ersten Weg:** [Gemeinsame Daten auf der Synology](#gemeinsame-daten-auf-der-synology). Er ersetzt Weg A.

**Wichtig bei allen Wegen:**
- **Rezepte:** Die Rezepte (`data/rezepte.json`) liegen auf dem Server. Jeder, der die Adresse kennt, kann sie lesen. Gib die Adresse also nicht weiter.
- **Persönliche Daten:** Bei Weg A und B bleiben Favoriten, Bewertungen, Notizen, Pläne und Einkaufslisten nur im Browser des jeweiligen Geräts. Zum Übertragen nutzt du *Einstellungen → Datensicherung*. Mit gemeinsamen Daten liegen sie zusätzlich auf deiner Synology, geschützt durch euer Passwort.

---

## Gemeinsame Daten auf der Synology

Auf der Synology läuft dann ein kleiner **Küchenchef-Server** als Container. Er liefert die App aus und speichert die gemeinsamen Daten des Haushalts:

- Wochenpläne und Einkaufslisten (auch die Haken und eigene Einträge)
- Notizen zu Rezepten
- Favoriten und Bewertungen
- Personenzahl, Kochzeiten und Wochenplan-Regeln

Hell/Dunkel stellt jedes Gerät selbst ein.

Jedes Gerät behält eine eigene Kopie und funktioniert auch offline. Änderungen werden abgeglichen, sobald wieder Netz da ist. Ändern zwei Geräte dasselbe, gilt die spätere Änderung.

### Was du brauchst

- DSM 7.2 oder neuer mit dem Paket **Container Manager** (im *Paket-Zentrum*). Gibt es das Paket für dein Modell nicht, geht dieser Weg leider nicht.
- Für https und den Zugriff von unterwegs: eine Adresse wie `meinname.synology.me` mit Zertifikat. Wie du sie einrichtest, steht unter Weg A, Schritt 3, Punkte 1 und 2.

### 1. Paket bauen

Im Terminal von VS Code:

```
npm run import     (nur wenn sich deine Word-Rezepte geändert haben)
npm run nas
```

Danach liegt alles im Ordner **`nas-paket/kuechenchef`**:

| Datei / Ordner | Inhalt |
|---|---|
| `app` | die fertige App |
| `start.mjs`, `kuechenchef-server.mjs` | der Server |
| `docker-compose.yml` | Einstellungen für den Container Manager |

### 2. Passwort festlegen

Öffne `nas-paket/kuechenchef/docker-compose.yml` in VS Code. Ersetze in der Zeile `KUECHENCHEF_PASSWORT: "HIER-EUER-PASSWORT"` den Platzhalter durch euer gemeinsames Passwort. Die Anführungszeichen bleiben stehen.

- Es muss **mindestens 8 Zeichen** haben. Besser sind 12 oder mehr, z. B. mehrere zufällige Wörter.
- Nimm kein Passwort, das ihr schon anderswo verwendet.
- Schreib das echte Passwort **nirgends sonst ins Projekt**, auch nicht in diese Anleitung.

Das Passwort steht nur in dieser Datei und auf der Synology. Es landet nicht in Git, weil der Ordner `nas-paket` ausgenommen ist.

### 3. Auf die Synology kopieren

Mit dem Container Manager entsteht der freigegebene Ordner **`docker`**.

1. Öffne die *File Station* oder im Windows-Explorer `\\NAME-DEINES-NAS\docker`.
2. Kopiere den ganzen Ordner **`kuechenchef`** aus `nas-paket` dorthin.

Danach gibt es auf der Synology `/docker/kuechenchef` mit `app`, `start.mjs` usw.

### 4. Container starten

1. *Container Manager* → **Projekt** → **Erstellen**.
2. Projektname: **kuechenchef**, Pfad: **/docker/kuechenchef**.
3. Bei der Quelle wählst du die **vorhandene docker-compose.yml**.
4. Ein Webportal über die Web Station brauchst du nicht. Mit *Weiter* und *Fertig* abschließen.

Die Synology lädt jetzt einmalig *Node.js* herunter und startet den Server. Unter *Projekt → kuechenchef → Protokoll* sollte stehen:

```
Küchenchef-Server läuft auf Port 8090
```

Steht dort „FEHLER: Kein gültiges Passwort“, prüfe Schritt 2.

**Test im Heimnetz:** Öffne `http://IP-DES-NAS:8090`, z. B. `http://192.168.178.10:8090`. Die App sollte erscheinen.

### 5. https einrichten (Reverse Proxy)

Handys verlangen https für den Offline-Modus und das Installieren. Die Synology reicht dafür die https-Adresse an den Server weiter.

1. Läuft die App schon über die Web Station (Weg A), lösche dort das Webdienstportal für `meinname.synology.me`. Das übernimmt jetzt der Küchenchef-Server.
2. *Systemsteuerung → Anmeldeportal → Erweitert → Reverse Proxy → Erstellen*:
   - Beschreibung: **Küchenchef**
   - Quelle: Protokoll **HTTPS**, Hostname **meinname.synology.me**, Port **443**
   - Ziel: Protokoll **HTTP**, Hostname **localhost**, Port **8090**
3. *Systemsteuerung → Sicherheit → Zertifikat → Einstellungen*: Wähle für den Eintrag „Küchenchef“ dein Let's-Encrypt-Zertifikat.
4. Im Router müssen die Ports **443** und **80** zum NAS weitergeleitet sein, wie bei Weg A.

Die App läuft dann unter **`https://meinname.synology.me/`**.

**Leite Port 8090 nicht im Router weiter.** Von außen soll nur der https-Weg offen sein.

**Nur im Heimnetz erlauben:** Wähle beim Reverse-Proxy-Eintrag ein Zugriffskontrollprofil, so wie bei Weg A beschrieben. Unterwegs gleicht die App dann nicht ab. Sobald du wieder zu Hause im WLAN bist, holt sie alles nach.

### 6. Geräte verbinden

Fang am besten mit dem Gerät an, auf dem schon die meisten Pläne, Favoriten und Bewertungen liegen. Seine Daten kommen als Erste auf den Server.

Auf jedem Gerät:

1. `https://meinname.synology.me` öffnen. Ist die App auf dem Home-Bildschirm installiert, öffne sie dort.
2. *Einstellungen* → **Gemeinsam nutzen**. Die Adresse ist schon eingetragen.
3. Passwort eingeben → **Verbinden**.

Beim ersten Verbinden wird übernommen, was schon auf dem Server liegt. Was es nur auf diesem Gerät gibt, kommt dazu.

**iPhone:** Die installierte App und Safari haben getrennte Speicher. Verbinde die App, die du wirklich benutzt. Nach dem Installieren musst du dich in der App also noch einmal verbinden.

Auf der Wochenplan- und der Einkaufsseite zeigt eine kleine Zeile den Stand, z. B. „Abgeglichen“ oder „Offline – 2 Änderungen warten“.

### 7. Neue Version hochladen

1. `npm run nas`
2. Auf der Synology im Ordner `/docker/kuechenchef/app` den Inhalt löschen.
3. Den neuen Inhalt von `nas-paket/kuechenchef/app` hineinkopieren.

Der Server muss dafür nicht neu starten. Auf dem Handy erscheint „Neue Version verfügbar“.

Ändert sich einmal der Server selbst, sage ich dir Bescheid. Dann kopierst du zusätzlich `start.mjs` und `kuechenchef-server.mjs` und startest das Projekt im Container Manager neu. Die `docker-compose.yml` mit deinem Passwort überschreibst du dabei nicht.

### Datensicherung und Passwort

- **Wo liegen die Daten?** In `/docker/kuechenchef/daten/kuechenchef-daten.json`. Bei jedem Start legt der Server daneben eine Kopie an (`…beim-start.json`). Nimm den Ordner `docker` in *Hyper Backup* auf, dann ist alles gesichert.
- **Passwort ändern:** Halte das Projekt im Container Manager an. Ändere das Passwort in der `docker-compose.yml` (im Container Manager unter *Projekt → kuechenchef* oder mit dem Texteditor). Starte das Projekt danach wieder. Alle Geräte zeigen dann „bitte neu anmelden“. Nach der Eingabe des neuen Passworts geht es weiter, und nichts geht verloren.
- **Ein Gerät abgeben oder verloren:** Ändere das Passwort. Danach kommt dieses Gerät nicht mehr an eure Daten.

### Zum Ausprobieren am PC

```
npm run build
npm run server     (Passwort: kuechenchef, Daten in server/daten-entwicklung)
npm run dev        (in einem zweiten Terminal)
```

In der App unter http://localhost:5173 → *Einstellungen → Gemeinsam nutzen* mit dem Passwort `kuechenchef` verbinden. Öffne die App in einem zweiten Browserfenster, z. B. einem privaten Fenster, und verbinde es ebenfalls. Dann siehst du den Abgleich direkt.

---

## Schritt 0: Fertige Version bauen (für beide Wege)

Im Terminal von VS Code:

```
npm run import     (nur wenn sich deine Word-Rezepte geändert haben)
npm run build
```

Danach liegt die komplette App im Ordner **`dist`**. Er enthält `index.html`, den Ordner `assets`, den Ordner `data` und ein paar Symbole. Diesen Ordner lädst du hoch.

Vorher ansehen kannst du die fertige Version mit `npm run preview`. Sie läuft dann unter http://localhost:4173. Dort funktioniert auch schon der Offline-Modus.

> **Warum https?** Handys erlauben das Installieren als App, den Offline-Modus und „Bildschirm bleibt an“ im Kochmodus nur über **https://**. Über eine einfache `http://`-Adresse läuft die App zwar, aber ohne diese drei Funktionen.

---

## Weg A: Synology NAS mit Web Station

*Für DSM 7. Die Menünamen können je nach Version leicht abweichen.*

### 1. Web Station installieren

*Paket-Zentrum* → **Web Station** suchen → *Installieren*. Dabei entsteht der freigegebene Ordner **`web`**.

### 2. Dateien kopieren

1. Öffne die *File Station* oder im Windows-Explorer `\\NAME-DEINES-NAS\web`.
2. Lege dort einen Ordner **`kuechenchef`** an.
3. Kopiere den **Inhalt** von `dist` in diesen Ordner, also `index.html`, `assets`, `data` usw. Kopiere nicht den Ordner `dist` selbst.

Die App ist jetzt im Heimnetz erreichbar unter `http://IP-DEINES-NAS/kuechenchef/`, z. B. `http://192.168.178.10/kuechenchef/`. Das ist noch ohne https.

### 3. https einrichten (für Offline-Modus und Installieren)

Am einfachsten geht das mit einer kostenlosen Synology-Adresse und einem Let's-Encrypt-Zertifikat:

1. *Systemsteuerung → Externer Zugriff → DDNS → Hinzufügen*: Wähle als Anbieter **Synology** und als Name z. B. `meinname.synology.me`.
2. *Systemsteuerung → Sicherheit → Zertifikat → Hinzufügen*: Wähle **Zertifikat von Let's Encrypt** für `meinname.synology.me`. Dafür muss dein Router den Port **80** zum NAS weiterleiten. In der Fritz!Box geht das unter *Internet → Freigaben*.
3. *Web Station → Webdienstportal → Erstellen*:
   - Portaltyp: **Namensbasiert**, Hostname `meinname.synology.me`
   - Port: **HTTPS 443** anhaken
   - Dokumentstamm: `web/kuechenchef`
4. Leite im Router zusätzlich Port **443** zum NAS weiter.

Die App läuft dann unter **`https://meinname.synology.me/`**.

**Nur im Heimnetz erlauben:** Durch die Portfreigabe ist die Adresse aus dem Internet erreichbar. Wenn nur dein WLAN zugreifen soll, gehst du so vor:
1. Lege unter *Systemsteuerung → Anmeldeportal → Erweitert → Zugriffskontrollprofil* ein Profil an, das nur dein Heimnetz erlaubt (z. B. `192.168.178.0/24`).
2. Wähle dieses Profil im Webdienstportal aus.

Unterwegs geht die App dann nicht mehr. Da sie offline funktioniert, hast du deine Rezepte trotzdem dabei.

### 4. Neue Version hochladen

1. `npm run build`
2. Im NAS-Ordner `kuechenchef` den Inhalt löschen.
3. Den neuen Inhalt von `dist` hineinkopieren.

Beim nächsten Öffnen erscheint auf dem Handy „Neue Version verfügbar“. Tippe dort auf **Neu laden**.

---

## Weg B: Vercel

*NAS-Version per Befehl, mit den Rezepten in der Seite. Für die Tablet-Version ohne Rezepte in der Seite siehe [oben](#tablet-version-vercel-über-github).*

### 1. Einmalig: Konto und Anmeldung

1. Auf https://vercel.com ein kostenloses Konto anlegen (Tarif **Hobby**).
2. Im Terminal von VS Code:
   ```
   npx vercel login
   ```
   Folge den Anweisungen. Meist öffnet sich der Browser zur Bestätigung.

### 2. Hochladen

```
npm run build
npx vercel deploy dist --prod
```

Beim ersten Mal stellt Vercel ein paar Fragen:
- *Set up and deploy?* → **Y**
- *Which scope?* → dein Konto
- *Link to existing project?* → **N**
- *Project name?* → z. B. **kuechenchef**
- Die weiteren Fragen mit **Enter** bestätigen. Die App ist schon fertig gebaut, Vercel muss nichts mehr tun.

Am Ende zeigt Vercel die Adresse an, z. B. **`https://kuechenchef-xyz.vercel.app`**. https ist automatisch dabei.

### 3. Neue Version hochladen

```
npm run build
npx vercel deploy dist --prod
```

Die Adresse bleibt gleich. Auf dem Handy erscheint dann „Neue Version verfügbar“.

**Zum Datenschutz bei Vercel:**
- Die Rezepte liegen auf Servern einer US-Firma.
- Vercel speichert technische Zugriffsprotokolle wie IP-Adressen.
- Die App selbst sendet keine Daten an Vercel und lädt nichts von anderen Servern.

---

## Auf dem Handy installieren

- **iPhone (Safari):** Adresse öffnen → *Teilen* → **Zum Home-Bildschirm**.
- **Android (Chrome):** Adresse öffnen → Menü **⋮** → **App installieren** (oder *Zum Startbildschirm hinzufügen*).

Die App öffnet sich dann ohne Browserleiste. Nach dem ersten Öffnen funktioniert sie auch ohne Internet.

## Wenn etwas nicht klappt

| Problem | Lösung |
|---|---|
| „Unter dieser Adresse antwortet kein Küchenchef-Server“ | Läuft das Projekt im Container Manager? Stimmt der Reverse Proxy (Ziel `localhost`, Port `8090`)? Test im Heimnetz: `http://IP-DES-NAS:8090/api/gesund` muss `{"app":"kuechenchef","ok":true}` zeigen. |
| „Zu viele falsche Versuche“ | Nach 5 falschen Passwörtern sperrt der Server dieses Gerät für 15 Minuten. |
| Container startet immer wieder neu | *Projekt → kuechenchef → Protokoll* ansehen. Meist fehlt das Passwort, oder es ist kürzer als 8 Zeichen. |
| Abgleich zeigt „Offline“, obwohl Internet da ist | Der Server ist nicht erreichbar. Wenn der Zugriff nur im Heimnetz erlaubt ist, ist das unterwegs normal. |
| „Rezeptdaten nicht gefunden“ | Der Ordner `data` fehlt auf dem Server. Kopiere den ganzen Inhalt von `dist`. |
| Weiße Seite | Wahrscheinlich liegt der Ordner `dist` *selbst* im Webordner statt seines Inhalts. Hängt `/dist/` an die Adresse, und es geht? Dann war es das. |
| Kein „Installieren“ bzw. offline geht nicht | Die Adresse beginnt nicht mit `https://`. Siehe Weg A, Schritt 3. |
| Neue Rezepte erscheinen nicht | `npm run import` und `npm run build` erneut ausführen und hochladen. Dann auf dem Handy die App öffnen und **Neu laden** tippen. |
| **Tablet:** „Diese Datei stammt aus einer anderen App“ | Du hast eine andere `rezepte.json` gewählt (z. B. die direkt im Ordner `Rezepte`). Nimm die aus `Rezepte\Küchenchef-Tablet`. |
| **Tablet:** Neue Rezepte erscheinen nicht | `npm run export` am PC, warten bis OneDrive fertig synchronisiert hat, dann auf dem Tablet **Rezepte aktualisieren**. |
| **Tablet:** Rezepte sind plötzlich weg | Safari hat die Daten gelöscht, weil die Seite lange nicht geöffnet war. Datei einfach neu auswählen und die App künftig über den Home-Bildschirm öffnen. |
| **Tablet:** Die App zeigt keine Rezepte, sondern „npm run import“ | Es wurde die NAS-Version gebaut. In `datenquelle.config.ts` muss `"lokal"` stehen. |
| **NAS:** Die App fragt nach einer „Rezepte-Datei“ | Es wurde die Tablet-Version gebaut. In `datenquelle.config.ts` muss `"nas"` stehen, dann neu bauen. |
