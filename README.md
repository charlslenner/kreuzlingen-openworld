# Kreuzlingen Open World

Ein kleines 3D-Erkundungsspiel rund um die Tamoil-Tankstelle an der Konstanzerstrasse 35 in Kreuzlingen TG. Die Figur startet vor der Station. Geradeaus geht es zwischen den Zapfsäulen in den offenen avec-Shop. Der begehbare Radius beträgt 100 Meter.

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
| `npm test` | Tests zu Karte, Startweg, Bewegung, Schwerkraft, Hindernissen, Kamera und Weltgrenze |
| `npm run build` | Statische Website in `dist/` |
| `npm run preview` | Den gebauten Stand über einen lokalen Server spielen |
| `npm run standalone` | Neu bauen und zusätzlich `dist/Kreuzlingen.html` zum direkten Öffnen erzeugen |
| `npm run geo` | Nur bei Kartenänderungen nötig. Lokalen Kartenausschnitt aus zwei Vektorkacheln neu erzeugen |

Vite ersetzt bei jedem Build den Inhalt von `dist/`. Für die Einzeldatei daher zuletzt `npm run standalone` verwenden. Für iOS empfiehlt sich die Website über HTTP oder HTTPS.

## Auf GitHub Pages veröffentlichen

1. Die Projektdateien einschliesslich `package-lock.json`, `src/area.json` und `.github/workflows/pages.yml` in das GitHub-Repository übernehmen.
2. Im Repository unter **Settings → Pages → Build and deployment → Source** die Option **GitHub Actions** wählen.
3. Auf `main` pushen oder unter **Actions → GitHub Pages → Run workflow** den Workflow manuell starten.
4. Nach erfolgreichem Deployment den Link im Job `deploy` öffnen. Beim konfigurierten Repository ist die Standardadresse `https://charlslenner.github.io/kreuzlingen-openworld/`.

Der [Pages-Workflow](.github/workflows/pages.yml) installiert die festgehaltenen Versionen, testet und baut das Spiel. Nur `dist/` wird veröffentlicht. Vite erzeugt relative URLs, damit auch der Projektunterpfad funktioniert. [Anleitung für eigene GitHub-Pages-Workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

## Standort und Geodaten

**Geodaten © swisstopo.** Abruf am 13. Dezember 2026. Der Datenstand einzelner Objekte kann älter sein. Der Prototyp ist eine vereinfachte Darstellung und für die Navigation ungeeignet.

| Quelle | Verwendung |
| --- | --- |
| [Tamoil Kreuzlingen](https://www.tamoil.ch/de/tankstellen/tamoil-kreuzlingen-konstanzerstrasse/) | Adresse und avec-Shop. Der Betreiber setzt den Kartenmarker bei 47.650960° N, 9.165403° E. |
| [Amtliche Adresssuche des Bundes](https://api3.geo.admin.ch/rest/services/api/SearchServer?searchText=Konstanzerstrasse%2035%208280%20Kreuzlingen&type=locations&origins=address&sr=2056) | Der Eintrag für Nr. 35 mit der Kennung `665395_0` liegt bei 47.650997° N, 9.165529° E. Dieser Adresspunkt ist das Zentrum der Welt. LV95 (EPSG:2056) E 2 729 738.269, N 1 279 243.952. Der nahe Eintrag 35.1 ist separat erfasst. |
| [Vektorkacheln des Bundes](https://docs.geo.admin.ch/visualize-data/vector-tiles.html) | `ch.swisstopo.base.vt` v1.0.0, Zoom 14, [Kachel 8609/5718](https://vectortiles0.geo.admin.ch/tiles/ch.swisstopo.base.vt/v1.0.0/14/8609/5718.pbf) und [8609/5719](https://vectortiles0.geo.admin.ch/tiles/ch.swisstopo.base.vt/v1.0.0/14/8609/5719.pbf). Gebäude mit `render_height`, Strassen und Wege sowie Baumstandorte aus `building`, `transportation` und `landcover_pt`. |
| [SWISSIMAGE im Bundesgeoportal](https://map.geo.admin.ch/?lang=de&topic=ech&bgLayer=ch.swisstopo.swissimage&E=2729738.269&N=1279243.952&zoom=11) | Luftbildabgleich für Anordnung, Solardach, Vorplatz und Fussgängerstreifen. Das Spiel enthält keine Luftbildtextur. |

Auch [swissTLM3D](https://www.swisstopo.admin.ch/de/landschaftsmodell-swisstlm3d) und der [swissBUILDINGS3D-3.0-Katalog](https://data.geo.admin.ch/api/stac/v0.9/collections/ch.swisstopo.swissbuildings3d_3_0) wurden geprüft. Für diesen kleinen Ausschnitt liefern die Vektorkacheln kompakte, bereits generalisierte Geometrien. Es wurden keine vollständigen 3D-Gebäudemodelle importiert. Es gelten die [Nutzungsbedingungen von swisstopo](https://www.swisstopo.admin.ch/de/nutzungsbedingungen-kostenlose-geodaten-und-geodienste).

### Aufbereitung und Genauigkeit

Das [Importskript](scripts/geo.mjs) lädt fehlende Kacheln nach `.cache/`, dekodiert sie und projiziert die Koordinaten mit proj4 nach LV95. Es entfernt Überlappungen an der Kachelgrenze und wählt Geometrien mit mindestens einem Stützpunkt innerhalb von 158 m. Dadurch bleibt jenseits der Spielgrenze Hintergrund sichtbar. Die Datei [src/area.json](src/area.json) enthält zwei Stationspolygone, 179 weitere Gebäudeumrisse oder Teilflächen, 189 Weg- und Strassensegmente und 187 Baumstandorte. Die Koordinaten sind Meter nach Osten und Süden relativ zum Adresspunkt. Die Nachkommastellen stellen keine Vermessungsgenauigkeit dar.

Für einen erneuten Abruf die lokalen Kopien `.cache/base.pbf` und `.cache/south.pbf` beiseitelegen und `npm run geo` ausführen. Danach die beiden Stationsumrisse und deren gemeinsame Kante anhand des Luftbilds prüfen. Der reguläre Build benötigt keinen Geodatenabruf.

**Platzhalter und Vereinfachungen**

Das Gelände ist eben. Strassenbreiten, Trottoirs, Rasenflächen, Markierungen, Laternen, Dachformen, Fassaden und einzelne Zierpflanzen sind gestalterische Platzhalter. Gebäude folgen den äusseren Polygonringen. Höhen sind Darstellungswerte. Die Zuordnung von Shop und Vordach wurde am Luftbild abgeleitet. Stützen, Zapfsäulen, Beschilderung, Eingang, Kasse und Regale sind frei modelliert. Die Preise auf dem Pylon sind fiktiv. Die Darstellung ist ein unabhängiger Spielprototyp.

## Architektur und Leistung

- `src/main.js` initialisiert Three.js, Licht, Schatten und die Bildschleife. `src/input.js` verarbeitet Pointer und Tastatur.
- `src/player.js`, `avatar.js`, `camera.js` und `collision.js` steuern Bewegung, Gelenke, Kameraführung und Kollisionen.
- `src/area.js` dreht den Kartenausschnitt in das Koordinatensystem der Station. `ground.js`, `geometry.js`, `neighbourhood.js` und `station.js` erzeugen die Szene.

Das Spiel nutzt lokal erzeugte Boden- und Schildtexturen, räumlich zusammengefasste Geometrie, statische Schatten und dynamische Renderauflösung. 60 FPS sind ein Ziel für leistungsfähige Smartphones. Die Bildrate auf einem echten iPhone wurde noch nicht gemessen. In engen Winkeln kann die Kamera nah an die Figur rücken und sie vorübergehend ausblenden.
