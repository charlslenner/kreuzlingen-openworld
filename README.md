# Kreuzlingen Open World 0.2

Ein kleines 3D-Erkundungsspiel rund um die Tamoil-Tankstelle an der Konstanzerstrasse 35 in Kreuzlingen TG. Die Figur startet vor der Station. Geradeaus geht es zwischen den Zapfsäulen in den offenen avec-Shop. Der begehbare Radius beträgt 1’000 Meter. Die Station, der Startpunkt und die Steuerung entsprechen Version 0.1.

![Start vor dem Tamoil-Shop im Querformat](docs/querformat.png)

## Starten

**Lokale Einzeldatei**

Falls vorhanden, `dist/Kreuzlingen.html` direkt in einem Desktop-Browser mit WebGL 2 öffnen. Diese Datei enthält auch Three.js und den Kartenausschnitt. Sie wird lokal erzeugt und ist im Git-Repository ausgenommen.

**Entwicklung**

Node.js ab 22.12 mit npm installieren. Für die Entwicklung und GitHub Actions empfiehlt sich Node 24. Im Projektordner ausführen

```sh
npm ci
npm run dev
```

Die von Vite angezeigte URL im Browser öffnen. Für einen Test auf dem iPhone im selben vertrauenswürdigen WLAN `npm run dev -- --host 0.0.0.0` starten. Die angezeigte Netzwerkadresse in Safari öffnen und das Gerät ins Querformat drehen.

| Aktion | Touch | Computer |
| --- | --- | --- |
| Gehen | Joystick links | W, A, S, D |
| Rennen | Laufsymbol halten und steuern | Shift und Richtung |
| Springen | Sprungsymbol antippen | Leertaste |
| Umschauen | Auf freier Fläche wischen | Mit linker Maustaste ziehen |
| Pause und Rückkehr zur Station | Pause oben rechts | Escape oder Pause anklicken |

Die Laufrichtung richtet sich nach der Kamera. Joystick, Rennen, Sprung und Kamerabewegung können sich überlagern. Die Spielfläche unterdrückt Scrollen und Zoomen. Systemgesten am Displayrand können auf iOS weiterhin Vorrang haben.

## Prüfen und bauen

| Befehl | Ergebnis |
| --- | --- |
| `npm test` | Tests zu Geodaten, Chunk-Wechseln, Detailstufen, Ressourcenfreigabe, Bewegung, Kollisionen, Kamera und Weltgrenze |
| `npm run build` | Statische Website in `dist/` |
| `npm run preview` | Den gebauten Stand über einen lokalen Server spielen |
| `npm run standalone` | Neu bauen und zusätzlich `dist/Kreuzlingen.html` zum direkten Öffnen erzeugen |
| `npm run geo` | Nur bei Kartenänderungen nötig. Swisstopo-Kacheln automatisch ermitteln und beide lokalen Kartenausschnitte neu erzeugen |

Vite ersetzt bei jedem Build den Inhalt von `dist/`. Für die Einzeldatei daher zuletzt `npm run standalone` verwenden. Für iOS empfiehlt sich die Website über HTTP oder HTTPS.

## Auf GitHub Pages veröffentlichen

1. Die Projektdateien einschliesslich `package-lock.json`, `src/area.json`, `src/konstanz.json` und `.github/workflows/pages.yml` in das GitHub-Repository übernehmen.
2. Im Repository unter **Settings → Pages → Build and deployment → Source** die Option **GitHub Actions** wählen.
3. Auf `main` pushen oder unter **Actions → GitHub Pages → Run workflow** den Workflow manuell starten.
4. Nach erfolgreichem Deployment den Link im Job `deploy` öffnen. Beim konfigurierten Repository ist die Standardadresse `https://charlslenner.github.io/kreuzlingen-openworld/`.

Der [Pages-Workflow](.github/workflows/pages.yml) installiert die festgehaltenen Versionen, testet und baut das Spiel. Nur `dist/` wird veröffentlicht. Vite erzeugt relative URLs, damit auch der Projektunterpfad funktioniert. [Anleitung für eigene GitHub-Pages-Workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

## Standort und Geodaten

**Geodaten © swisstopo und © OpenStreetMap contributors.** Abruf am 13. Dezember 2026. Der Datenstand einzelner Objekte kann älter sein. Der Prototyp ist eine vereinfachte Darstellung und für die Navigation ungeeignet.

| Quelle | Verwendung |
| --- | --- |
| [Tamoil Kreuzlingen](https://www.tamoil.ch/de/tankstellen/tamoil-kreuzlingen-konstanzerstrasse/) | Adresse und avec-Shop. Der Betreiber setzt den Kartenmarker bei 47.650960° N, 9.165403° E. |
| [Amtliche Adresssuche des Bundes](https://api3.geo.admin.ch/rest/services/api/SearchServer?searchText=Konstanzerstrasse%2035%208280%20Kreuzlingen&type=locations&origins=address&sr=2056) | Der Eintrag für Nr. 35 mit der Kennung `665395_0` liegt bei 47.650997° N, 9.165529° E. Dieser Adresspunkt ist das Zentrum der Welt. LV95 (EPSG:2056) E 2 729 738.269, N 1 279 243.952. Der nahe Eintrag 35.1 ist separat erfasst. |
| [Vektorkacheln des Bundes](https://docs.geo.admin.ch/visualize-data/vector-tiles.html) | `ch.swisstopo.base.vt` v1.0.0, Zoom 14. Vier Kacheln in den Spalten 8608 und 8609 und Zeilen 5718 und 5719. Gebäude mit `render_height`, Strassen und Wege sowie Baumstandorte aus `building`, `transportation` und `landcover_pt`. |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | Ergänzung für den deutschen Teil des Radius. Separate Datei [src/konstanz.json](src/konstanz.json) aus [Overpass](https://overpass-api.de/), © OpenStreetMap contributors, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). |
| [SWISSIMAGE im Bundesgeoportal](https://map.geo.admin.ch/?lang=de&topic=ech&bgLayer=ch.swisstopo.swissimage&E=2729738.269&N=1279243.952&zoom=11) | Luftbildabgleich für Anordnung, Solardach, Vorplatz und Fussgängerstreifen. Das Spiel enthält keine Luftbildtextur. |

Auch [swissTLM3D](https://www.swisstopo.admin.ch/de/landschaftsmodell-swisstlm3d) und der [swissBUILDINGS3D-3.0-Katalog](https://data.geo.admin.ch/api/stac/v0.9/collections/ch.swisstopo.swissbuildings3d_3_0) wurden geprüft. Für diesen kleinen Ausschnitt liefern die Vektorkacheln kompakte, bereits generalisierte Geometrien. Es wurden keine vollständigen 3D-Gebäudemodelle importiert. Es gelten die [Nutzungsbedingungen von swisstopo](https://www.swisstopo.admin.ch/de/nutzungsbedingungen-kostenlose-geodaten-und-geodienste).

### Aufbereitung und Abdeckung

[geo.mjs](scripts/geo.mjs) berechnet mit [tiles.mjs](scripts/tiles.mjs) die Kacheln aus dem LV95-Adresspunkt und dem benötigten Umkreis. Für 1’000 m Spielradius werden 1’290 m Datenabdeckung eingeplant. Die zusätzlichen 290 m decken Sichtweite, Vorladen und einen weiteren Abschnitt ab. Das Spiel benötigt zur Laufzeit keinen Kartendienst.

| Lokaler Ausschnitt | Gebäudeumrisse neben der Station | Weg- und Strassensegmente inkl. Gleise | Baumstandorte |
| --- | ---: | ---: | ---: |
| [Schweiz](src/area.json) | 3’982 | 6’645 | 8’921 |
| [Konstanz](src/konstanz.json) | 1’466 | 2’020 | 124 |
| Gesamt | 5’448 | 8’665 | 9’045 |

Die Zahlen umfassen auch die Umgebung ausserhalb der Spielgrenze. Shop und Vordach sind separat abgelegt. [seams.mjs](scripts/seams.mjs) verwirft reine Pufferkopien, vereinigt geteilte Grundrisse und schneidet die Strassen an den Kachelgrenzen zu. Benachbarte Endpunkte werden im gemeinsamen Kachelkoordinatensystem zusammengeführt. Die Ausgabe speichert Meter nach Osten und Süden relativ zur Adresse, gerundet auf zwei Nachkommastellen. Die tatsächliche Genauigkeit hängt von den generalisierten Quelldaten ab.

Der verwendete [Swisstopo-Dienst](https://www.swisstopo.admin.ch/de/webkarten-light-base-map) deckt den deutschen Teil des Radius nicht ab. Zur Abgrenzung dient die Landesfläche aus der Schicht `administrative_unit`. Der Import übernimmt nur OSM-Strassenanteile, Baumstandorte und Gebäudemittelpunkte ausserhalb dieser Fläche. Die beiden Quellen können an der Staatsgrenze leicht versetzt sein. Für OSM-Gebäude ohne Höhenangabe dienen Etagenzahlen oder ausdrücklich geschätzte Ersatzhöhen von 3 m für Nebengebäude und 10 m für andere Gebäude. Komplexe OSM-Relationen und Innenhöfe werden nicht rekonstruiert.

Für einen neuen Datenstand die entsprechenden Dateien `.cache/14-*.pbf` und `.cache/konstanz-*.json` beiseitelegen und `npm run geo` mit Internetzugriff ausführen. Ohne Cache nutzt der Import die öffentlichen Dienste. Beide JSON-Dateien mit dem Quellcode versionieren. Vor der Übernahme die Station und die Anbindung der Strassen am Luftbild prüfen. Der Build läuft unabhängig vom Import.

**Platzhalter und Vereinfachungen**

Das Gelände ist eben. Strassenbreiten, Trottoirs, Rasenflächen, Markierungen, Laternen, Dachformen, Fassaden und einzelne Zierpflanzen sind gestalterische Platzhalter. Gebäude folgen den äusseren Polygonringen. Höhen sind Darstellungswerte. Die Zuordnung von Shop und Vordach wurde am Luftbild abgeleitet. Stützen, Zapfsäulen, Beschilderung, Eingang, Kasse und Regale sind frei modelliert. Die Preise auf dem Pylon sind fiktiv. Die Darstellung ist ein unabhängiger Spielprototyp.

## Weltaufbau und Leistung

[config.js](src/config.js) enthält die zentralen Einstellungen. Für einen grösseren Radius `WORLD.radius` ändern, die Karte mit `npm run geo` neu erzeugen und die Abdeckung sowie die Sollwerte in den Tests prüfen. Bei mehreren Kilometern auch die Grösse der OSM-Abfrage und der eingebetteten Daten prüfen.

- [area.js](src/area.js) richtet die Karte an der Shopfassade aus. Die kompakten Vektordaten und der [räumliche Index](src/spatial.js) bleiben lokal im Arbeitsspeicher. Dadurch funktionieren auch die Offline-Datei und Kollisionen ohne Netzverbindung.
- [chunks.js](src/chunks.js) aktiviert 64 × 64 m grosse Abschnitte. Die Grösse hält die Bodentextur pro Abschnitt bei 480 × 480 Pixeln inklusive Rand. Sie begrenzt zugleich die Zahl der Zeichenaufrufe. Der Manager priorisiert die Laufrichtung, lädt 30 m vor der Sichtgrenze von 196 m vor und gibt Abschnitte mit 12 m Abstand zur Ladeschwelle wieder frei.
- [neighbourhood.js](src/neighbourhood.js) baut Fassaden bis 54 m, vereinfachte Häuser bis 110 m und dahinter einfache Baukörper. Die Entfernung zählt zum nächsten Punkt des Abschnitts inklusive überstehender Gebäude. Eine 12-m-Toleranz verhindert häufige Wechsel. Objektfarben und Bäume hängen von ihren Koordinaten ab.
- [groundTiles.js](src/groundTiles.js) zeichnet überlappende Strassen, Gehwege und Grünflächen im selben Koordinatensystem. Der 16-Pixel-Rand verhindert helle Nähte beim Filtern. [markings.js](src/markings.js) führt Fahrbahnlinien als schmale Flächen über Abschnittsgrenzen weiter.
- [collision.js](src/collision.js) registriert Hindernisse vor dem nächsten Physikschritt. Die Grafik folgt zeitlich gestaffelt mit einem Richtwert von 3 ms pro Bild. Ein einzelner Arbeitsschritt kann länger dauern. Bei Detailwechseln bleibt das vorhandene Modell bis zur Fertigstellung sichtbar. Beim Entladen werden Kollisionsreferenzen, Geometrien, Bodentexturen und individuelle Materialien freigegeben.
- [main.js](src/main.js) aktualisiert die Schattenkarte nach 18 m Ortswechsel. Die dynamische Renderauflösung und die Leerlaufoptimierung bleiben aktiv. Die unveränderte Station bleibt als eigene Gruppe verfügbar und wird ausserhalb der Sichtweite ausgeblendet.

## Prüfstand für Version 0.2

Die automatisierten Tests prüfen unter anderem die 1’000-m-Grenze, überlappende Kacheln, den Laufweg zur Tür, LOD-Wechsel, Kollisionen vor dem Grafikaufbau und wiederholtes Entladen und Aufbauen. In Chrome wurden zusätzlich der Start, die Kamerasteuerung, Shop-Ein- und -Ausgang, gleichzeitige Touch-Eingaben, entfernte Strassen und die Weltgrenze geprüft. Bei zwei Rückkehrtests blieben die Ressourcenanzahlen für dieselbe Startansicht stabil. Das ist eine Stichprobe, kein Langzeitnachweis.

Auf einem iPhone 14 Pro in Safari noch zu prüfen sind die Bildrate, die Speicherbelegung bei längerem Spielen und die Bedienung im Querformat. 60 FPS sind das Ziel. In engen Winkeln kann die Kamera nah an die Figur rücken und sie vorübergehend ausblenden.
