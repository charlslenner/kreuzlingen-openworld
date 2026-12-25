# Gelände und Verkehrsflächen

## Sicht über die Landesgrenze ab 0.9.0

Die Spielfigur startet am selben Ort. Begehbar und befahrbar bleibt die Schnittmenge aus Schweizer Landesgebiet und dem Kreis von 1’000 m um den amtlichen Adresspunkt der Station. Die Kamera blickt über beide Grenzen. Die dunkelgrauen Geländer und die geschlossenen Schlagbäume am Emmishofer Zoll und an der Hauptstrasse markieren die Landesgrenze. Form, Spurbreite und Kontrollposten sind Modellannahmen. Für das Spiel gelten die Segmente aus [swissBOUNDARIES3D](src/border.json), auch beim Springen. Es gibt keine zusätzliche Gemeindegrenze.

### Daten und Darstellung

[area.js](src/area.js) trennt die Schweizer Gebäude, Bäume und Verkehrsachsen von der Kulisse. Die Fahrzeugprüfung in [boundary.js](src/boundary.js) testet das gesamte gedrehte Rechteck gegen den Kreis und die Grenzsegmente. Die Kulisse enthält keine zusätzlichen Kollisionskörper. [spatial.js](src/spatial.js) gibt den Boden- und Fernmodellen beide Strassennetze. Die Navigation, der Belag für Reifen und die Simulation verwenden weiterhin die Schweizer Achsen.

Der getrennte Auszug [konstanz.json](src/konstanz.json) von © OpenStreetMap contributors ([ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)) umfasst 1’466 Grundrisse, 2’020 Weg-, Strassen- und Gleisabschnitte sowie 124 Baumstandorte. Fünf überlappende Zollgrundrisse und das schon individuell ausgearbeitete Osthaus in Emmishofen entfallen bei der generischen Darstellung. Der Ostbau und die Durchfahrt sind als eigene Modelle wieder sichtbar. Damit enthält die separate Kulisse 1’462 Baukörper, 2’017 Linien und 124 Bäume. Die ehemaligen überlappenden Vollkörper bilden keine zweite Dachfläche. Am Hauptzoll bleiben die seitlichen Auflager und die Untersicht der Durchfahrt erhalten.

Die Schweizer Stützpunkte beider Strassen bleiben fest. Beim Aufbau wählt das Spiel für die Enden der deutschen Linien innerhalb von 16 cm zur Grenze den nächsten passenden Grenzpunkt. Der erlaubte Versatz beträgt bis zu 50 cm bei Gleisen, 3,5 m bei Hauptachsen und 1,9 m bei den übrigen Wegen. Zusammenfallende Enden bilden keine zusätzliche Linie. Das Spiel verwendet dieselben Fenster, Dachformen, Sockel, Trottoir- und Strassenbeläge wie für die übrigen generischen Gebäude und Wege. Fassaden, Geschosszahlen bei fehlender Höhe und die grüne Bodenfarbe sind Näherungen. Die Auszüge enthalten keine vollständige Landnutzung.

### Höhen und Import

Die 1’147’427 Knoten aus [terrain.json](src/terrain.json) bleiben bytegleich erhalten, einschliesslich des früheren 12-m-Saums. [horizon.json](src/horizon.json) belegt nur die übrigen 175’784 Knoten desselben 2-m-Rasters. Die Daten stammen aus den lokalen swissALTI3D-Kacheln 2026, LV95/LN02, © swisstopo. Sie sind für das Spiel geglättet und keine neu vermessenen Höhen. [scenery.mjs](scripts/scenery.mjs) tastet die Höhen bilinear ab und glättet die Ergänzung in 80 Durchgängen. Pro Durchgang zählt der eigene Wert zur Hälfte und jeder der vier Nachbarn zu einem Achtel. Bestehende Knoten dienen dabei als feste Anschlüsse. Am äusseren Rand ersetzen die eigenen Werte fehlende Nachbarn.

- `node scripts/scenery.mjs` erzeugt ausschliesslich [horizon.json](src/horizon.json). Der zweite Lauf aus dem lokalen Cache ergab dieselben 248’179 Byte. Bei fehlenden Rohdaten lädt [alti.mjs](scripts/alti.mjs) die benötigten XYZ-Archive in `.cache/terrain/`.
- `npm run terrain` bereitet nach Änderungen der Basiskarte auch die Schweizer Höhen, das Grenzpolygon, Brücken, Tunnel und Durchgänge auf. Die Kulisse wird zuletzt erzeugt. [grading.mjs](scripts/grading.mjs) nutzt am Dreispitz und an der Löwenstrasse die ursprünglichen Fundamentgewichte und die beiden separaten Kartenpolygone der Villa und ihres Erkers. Damit wirken sich die später hinzugefügten Fassaden und Durchfahrten nicht auf die Hangneigung aus. Der vollständige Probelauf mit dem lokalen Cache reproduzierte alle sieben Dateien bytegleich.
- Der Build liest beide Dateien lokal in denselben Zentimeterpuffer ein. Es gibt keine Kartenabfragen während des Spiels. Die Zahl der für die Höhe reservierten Rasterplätze bleibt gleich.

### Sichtweite und Prüfungen

In [config.js](src/config.js) steuert `WORLD.buildingMedium` den Wechsel zur Fernstufe ab 180 m mit 12 m Hysterese. Die räumliche Suche berücksichtigt die Ausdehnung der 64-m-Abschnitte. `WORLD.hazeStart` lässt ab 195 m Dunst erscheinen. Bei `WORLD.buildingView` von 400 m erreicht er die Horizontfarbe. Die Fernstufe zeichnet vereinfachte Baumkronen und Gebäude zusammen mit dem Geländeraster in gemeinsamen Puffern. Die Kulisse hat keine eigenen Simulationsschritte.

Die vorhandene Abdeckung von 1’290 m reicht an beiden Zollübergängen für die vollen 400 m und selbst am äussersten Spielkreis für mindestens 290 m Kartendaten. Bei einer durchgängig kartierten Fernansicht wären 1’400 m plus Ladepuffer nötig. Wo die Sicht darüber hinausgeht, setzt die Darstellung nur die letzte Geländehöhe radial bis in den Dunst fort. Sie erfindet keine weiteren Gebäude oder Strassen. Im Horizontstreifen fehlen somit örtliche Details.

[Grenztests](test/scenery.test.js) prüfen die lückenlose, überschneidungsfreie Belegung des Rasters, die Lage der Sockel, die Verkehrsanschlüsse und beide Schrankenpaare. Sie fahren mit allen elf Autos vorwärts, rückwärts und mit Handbremse auf die Grenze zu und prüfen Gehen, Rennen, Sprung, Rückstoss, Türzugang, Übernahme, Sturz und Aufrichten. Die bisherigen [Geländetests](test/terrain.test.js) prüfen weiterhin NPC-Flucht, den Motorradumriss bei 90 km/h und die Busstrecken. Vor dem Emmishofer Zoll und 15 m dahinter unterscheiden sich die Höhen auf der verlängerten Fahrbahnachse um rund 10 cm. Der Rückfall auf die Nullebene hätte rund 5,51 m ergeben.

Die Sichtkontrolle in Edge unter Windows verwendete 960 × 540 Pixel, jeweils vor und nach der Änderung. An beiden Zollstellen wurden Annäherung, Fuss-, Auto- und Motorradansicht, Seitenblick, Blick nach Deutschland und Aufsicht verglichen. Weitere Aufnahmen zeigen den Grünstreifen und die Schweizer Seite am äusseren Spielradius. Das Hinzufügen der fehlenden Kulisse erhöht den Zeichenaufwand. Im Sportwagen am Emmishofer Zoll stieg der von Three.js gemeldete Aufwand für diese Ansicht von 50 auf 78 Zeichenaufrufe und von rund 40’500 auf 136’700 Dreiecke. Die Zahl der Zellen im Kollisionsindex blieb bei 1’701. Diese Messung umfasst den gezeigten Bildausschnitt und erlaubt keine Aussage zur Bildrate eines iPhones.

## Historischer Stand der Schweizer Geländeaufbereitung

Prüfstand vom 20. Dezember 2026. Der lokale Git-Zweig `sicherung/terrain-20261220` enthält mit `fe589cc` den Arbeitsstand vor der Überarbeitung, einschliesslich der damaligen lokalen Änderungen.

## Was sich im Spiel geändert hat

- Die Hauptstrasse führt auf einem durchgehenden Profil über den Bahneinschnitt. Unten verlaufen ein Strassentunnel und zwei Gleise. An der Konstanzerstrasse bleibt der bisherige Trog mit 5,90 m Höhenunterschied erhalten.
- Die übrigen Überbauten orientieren sich an den Brückenachsen der Basiskarte. Die Passerelle im Osten überquert sieben Gleisachsen. Im Westen und Südwesten laufen die unteren Strassen unter den Brücken weiter. Gemeinsame Querschnitte verbinden die Felder auch in Kurven. Widerlager, Pfeiler und Geländer lassen die unteren Verkehrswege frei.
- Die sechs zusätzlichen Strassendurchfahrten liegen an der Hauptstrasse, am Bahnhof, bei der westlichen Gleisquerung, im Nordwesten und in den beiden Autobahnröhren. Die Autobahnröhren reichen bis über den Spielkreis hinaus. Die offenen Rampen schneiden den Boden aus. Im gedeckten Teil bleibt die obere Fläche erhalten. Höhe, Wände und Decken bestimmen, auf welcher Ebene sich Figur, Fahrzeug und Kamera befinden.
- Gebäude stehen waagrecht. Die Höhen entlang ihrer Wandkanten bestimmen den Sockel. Generische Türen schliessen an den örtlichen Boden an. Wo Kartenachsen durch generische Häuser verlaufen, erhalten 31 Grundrisse Durchgänge mit passenden Kollisionsflächen. Die individuellen Standorte sind davon ausgenommen. Vier Dachflächen am Autobahnzoll erhalten eine gemeinsame Auflagehöhe und freie Fahrspuren.
- Der Perron folgt dem Gelände in kurzen Abschnitten. An der westlichen Rampe wurden drei Bäume zurückversetzt. Eine Hecke an der Hauptstrasse gibt die seitliche Zufahrt frei. Der Stationsvorplatz bleibt eben. Ein Geländer kennzeichnet die Schweizer Landesgrenze. Die Begrenzung folgt weiterhin dem Landespolygon und dem 1’000-m-Kreis.
- Die Fahrzeugneigung ergibt sich aus den Höhen an den Rädern. An einer Deckkante werden weit entfernte Höhen der anderen Ebene verworfen. Die seitliche Neigung der Karosserie ist auf ein Gefälle von 12 % begrenzt.

## Individuelle Gebäude und Aussenanlagen

Für die Geschosse gilt die gemeinsame Fundamenthöhe des Gebäudes. Hecken, Mobiliar, Einfahrten und andere bodennahe Details folgen dem Gelände an ihrem Standort. Lange Flächen werden an den Kanten des 2-m-Geländenetzes unterteilt. Ebenerdige Beläge wie der Beton vor dem Thai Express liegen als Bemalung direkt auf dem Boden. Eine zweite Platte mit eigener Höhe entfällt.

Bei Treppen bestimmen der Antritt im Gelände und das Gebäude am oberen Ende die Höhe der Tritte. Die Darstellung und die Kollisionsprüfung verwenden dieselben Stufendaten. Die Seitenrampe am Bahnhof und die Böschung an der Brückenstrasse teilen ihre Dreiecke mit der Bodenabfrage. Die Garagenrampe an der Konstanzerstrasse 38 bleibt wie bisher gesperrt.

Die [Standorttests](test/siteGround.test.js) erzeugen die 263 individuell bearbeiteten Gebäude in drei Detailstufen und prüfen unter anderem die Höhenbezüge und die Freigabe der Kollisionen. Strahlmessungen vergleichen sichtbare Oberflächen und Standhöhen an 137 Fassadenstufen, an den drei Aussentreppen der Schützenstrasse 34, auf dem Vorplatz des Thai Express sowie bei Dreispitz, Bärenplatz, Bahnhof und Brückenstrasse. Die sechs Hecken der Schützenstrasse 34 werden entlang ihrer Länge in allen Detailstufen abgetastet.

## Daten und Aufwand

Grundlage sind die in der [README](README.md) beschriebenen lokalen Daten von swisstopo und die separat ausgewiesenen OSM-Restflächen. Der [Import](scripts/terrain.mjs) verwendet swissALTI3D mit 2 m Rasterweite und die Brücken- und Tunnelkennzeichnungen der vorhandenen Vektorkacheln. Höhen, Durchfahrtsbreiten, Rampenlängen, Stützen, Gebäudedurchgänge und der Grenzabschluss sind spielerische Modellannahmen.

Die [Aufbereitung](scripts/grading.mjs) filtert die Rohhöhen und gleicht Längs- und Querneigung an beiden Dreiecken jeder Zelle ab. Strassen, Trottoirs, Parkflächen, Plätze und angrenzende Grundstücke teilen die Rasterpunkte. Fahrbahn und Fundament beeinflussen so auch die Übergänge zur Böschung. Der aufwendige Ausgleich und die [Grundrissschnitte](scripts/arcades.mjs) laufen einmalig vor dem Build. Im Browser genügen das kompakte Höhenraster und räumlich indizierte Abschnitte für die Ebenenwahl. Die zusätzlichen Bauteile werden mit der statischen Geometrie ihrer Umgebung zusammengefasst.

Ein erneuter Lauf von `npm run terrain` mit dem lokalen Cache erzeugte dieselben sechs Dateien bytegleich. Das Raster enthält 1’147’427 Werte einschliesslich Datenpuffer. Bei geänderten Kartendaten die Anschlussknoten in [passages.js](src/passages.js), die Stützen in [bridges.js](src/bridges.js) und die Zuordnung der Zollgebäude erneut prüfen.

## Ergebnisse der ursprünglichen Geländeprüfung

`npm test` bestand mit 148 von 148 Tests. Die [neun neuen Tests](test/grading.test.js) ergänzen die bisherigen [Geländetests](test/terrain.test.js), die Routen- und die Kollisionsprüfungen.

Die Profilprüfung umfasst 105’863 Messpunkte im Spielkreis. Sie prüft in höchstens 75 cm Abstand die Achse, beide Ränder, örtliche Neigungswechsel und bei breiteren Strassen die anschliessenden 1,60 m des Trottoirs. Brücken und abgesenkte Zufahrten werden separat geprüft. Die Werte sind Maxima des Spielmodells. Die Querneigung wird von der Achse bis zum jeweiligen Rand gemessen.

| Kartenklasse | Messpunkte | Maximal längs | Maximal quer |
| --- | ---: | ---: | ---: |
| Autobahn | 3’729 | 8,6 % | 1,8 % |
| Hauptachse, primary | 1’938 | 8,4 % | 1,4 % |
| Hauptachse, secondary | 6’984 | 10,8 % | 2,8 % |
| Nebenstrasse | 62’905 | 14,4 % | 7,0 % |
| Fussweg | 12’570 | 12,2 % | 7,8 % |
| Feldweg | 4’876 | 9,4 % | 2,7 % |
| Pfad | 445 | 9,6 % | 2,7 % |
| Zufahrt | 36 | 6,4 % | 2,5 % |
| Gleis | 12’380 | 6,8 % | 4,7 % |

- Die Sockelprüfung umfasst 3’902 geschlossene Grundrisse. An der Schulstrasse bilden Villa und Erker einen gemeinsamen Sockel. 22 offene Konstruktionen mit erhöhtem Boden oder Dach werden separat behandelt.
- Die Brückenprüfung erfasst 55 Abschnitte aus 38 Kartenlinien einschliesslich Datenpuffer. Für Strassenbrücken wird die Fahrzeugfläche geprüft, für Fussbrücken die Spielfigur. Die Schnittprüfung der oberirdischen Strassen- und Gleisachsen im Spielkreis findet sechs getrennte und acht niveaugleiche Querungen. Die zusätzlichen Tunnel und die Konstanzerstrasse werden gesondert geprüft.
- Sportwagen und Vespa durchfuhren die sechs neuen Strassentunnel in beiden Richtungen in 24 Simulationen. An den Autobahnröhren endet die Testfahrt vor der Spielgrenze. Die Prüfungen für Buslinien, Vespa-Fahrer, NPCs, Tamoil, individuelle Fassaden, Kamera, Eingaben und Abschnittswechsel bestanden ebenfalls.
- Die Kollisionsprüfung sucht mit Fahrzeugabmessungen und 5 cm Reserve an 57’391 Strassenquerschnitten eine freie Position. Alle 9’761 geprüften Hauptachsenpunkte haben Platz. Diese Stichprobe prüft die Fahrzeugfläche an einzelnen Orten. Durchgehende Lenkmanöver werden separat auf den modellierten Routen getestet.
- Die Sichtkontrolle im Desktop-Browser umfasste unter anderem Fahrerperspektiven an der Hauptstrasse, Schaufenster und Trottoirs, den Bärenplatz, den Bahnhof, die Rampen und Tunnel von innen und oben, die westlichen Brücken, das östliche Gleisfeld, die Zollstellen und mehrere Hofdurchfahrten.
- `npm run build` und abschliessend `npm run standalone` waren erfolgreich. Edge auf Chromium-Basis lud unter dem lokalen Unterpfad `/kreuzlingen-openworld/` in 1’280 × 720, 393 × 852 und 852 × 393 jeweils alle drei GLB-Dateien. Die 5’862’961 Byte grosse Einzeldatei öffnete sich offline im emulierten Querformat. Dabei gab es keine JavaScript-Fehler und keine externen Netzwerkanfragen.

## Grenzen der Prüfung

Bei 142 Messpunkten auf Nebenachsen passt der Sportwagen nicht in den untersuchten Korridor. Davon liegen 63 auf der abstrahierten Mittellinie am Bärenplatz und 38 auf einem Perron am Bahnhof. Die tatsächlichen Fahrspuren werden in den [Kreiseltests](test/kreisel.test.js) und [Bahnhofstests](test/bahnhof.test.js) geprüft. Die übrigen 41 Punkte betreffen unter anderem enge Abzweigungen, Zufahrtsenden und Inseln. Für diese Punkte ist die Durchfahrt entlang der Rohachse nicht belegt. Die zwei kurzen seitlichen Stichgänge zu den Perrons sind keine eigenen begehbaren Tunnel. Die durchgehende Bahnhofunterführung ist offen.

Einzelne Nebenstrassen und Fusswege am Hang bleiben steiler als die Hauptachsen. Die Kontrolle der Wandkanten deckt keine vollständige Sichtprüfung jeder Tür und jedes Ausstattungsdetails ab. Bis einschliesslich Version 0.8.0 endete die Karte sichtbar an der Landesgrenze.

Vite meldet weiterhin ein grosses JavaScript-Paket mit eingebetteten Kartendaten. Die Browserprüfung mit emulierten Mobilformaten erlaubt keine Aussage zur Bildrate auf dem iPhone 14 Pro. Safari, Homescreen-Modus, Speicherverbrauch und längere Fahrten auf echter Hardware bleiben offen.
