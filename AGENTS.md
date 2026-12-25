# Kreuzlingen Open World

## Dauerhafte Anforderungen

- Das Spiel ist eine frei begehbare Low-Poly-Szene in Kreuzlingen TG. Die Spielgrenze liegt 1’000 m vom amtlichen Adresspunkt der Tamoil-Station an der Konstanzerstrasse 35 entfernt. Die Startfigur schaut direkt auf den Eingang.
- Das Spiel verbindet Erkundung mit waffenlosem Nahkampf. Genau ein schwarzer Sportwagen, ein rotes Sportmotorrad, das selbstständig fahrende Postauto 923 Altnau, die beiden bestehenden Linienbusse am Bärenplatz und drei NPCs sind vorgesehen. Keine weiteren Fahrzeuge oder NPCs, Missionen, Waffen, Dialoge, Wirtschaft oder Mehrspielermodi.
- Three.js, JavaScript-Module, HTML, CSS und Vite verwenden. Die Ausgabe muss statisch auf GitHub Pages unter einem Unterpfad laufen. Keine Datenbank, kein Backend, keine externen Dienste zur Laufzeit.
- Die Station bleibt der Schwerpunkt. Schriftzug, Markenfarben, Dach, Zapfsäulen, Shop mit Regalen und Kasse erhalten. Ohne Ladebildschirm durch die Tür gehen können.
- Die menschliche Spielfigur trägt einen blauen Trainingsanzug mit weissen Streifen ohne Logo. Gehen, Rennen und Springen animieren. Schwerkraft, weiche Drehung, Kollisionen und frei schwenkbare Third-Person-Kamera erhalten.
- iPhone im Querformat priorisieren. Joystick links, Rennen und Sprung rechts, freie Fläche für Wischgesten. Mehrere Pointer gleichzeitig unterstützen und bei Abbruch freigeben. Auf dem Desktop WASD, Maus, Shift und Leertaste erhalten.
- Tageslicht und einen einfachen Himmel verwenden. Kurze Startzeit und möglichst 60 FPS auf leistungsfähigen Smartphones anstreben. Statische Geometrie zusammenfassen, Schatten und Auflösung begrenzen. Messungen auf echter Hardware von Emulation unterscheiden.
- Oberfläche und Dokumentation auf Deutsch mit Schweizer Schreibweise halten.

## Steuerung und Darstellung ab Version 0.6.0

- Die Figur läuft mit 12 km/h und rennt mit 30 km/h. Das Auto fährt maximal 100 km/h. Das Motorrad erreicht 90 km/h bei Spielerfahrt und höchstens 34 km/h auf der NPC-Route. Geschwindigkeiten, Beschleunigung, Lenkung, Kamera und Modellabmessungen werden in `src/config.js` gepflegt.
- Bei durchgehendem Steuerimpuls die Bezugsrichtung vom automatischen Kameraschwenk entkoppeln. Manuelle Eingabe hat Vorrang. Nach einer kurzen Verzögerung bei Bewegung wieder folgen, im Stand den Blick erhalten. Diagonalen begrenzen. Schrittphase und Geräusche an den zurückgelegten Weg, Sprung und Landung an den Bodenkontakt koppeln.
- Erster Mausklick ins Spiel fordert Pointer Lock ohne Schlag an. Freies Umschauen in allen Modi, Mausempfindlichkeit und umkehrbare Y-Achse erhalten. Bei fehlendem Mausfang mit Ziehen umsehen. Escape, Fokusverlust und Hintergrundwechsel geben die Maus und alle Eingaben frei und pausieren das Spiel. Touch bleibt unabhängig vom Mausfang.
- Die nahe Third-Person-Kamera mit leichter Sichtfelderweiterung, Kurvenvorhalt, Rückfahrblick und Kollisionsprüfung an Wänden, Gelände und Unterführung erhalten. Die separate Fahrgastkamera in den Bussen schützen.
- Das eigenständig modellierte schwarze Keilcoupé in `src/carModel.js` mit Radläufen, vier rotierenden Rädern, lenkender Vorderachse, Innenraum, Brems- und Rückfahrleuchten erhalten. Keine fremden Fahrzeugmodelle oder Markenlogos einbauen. Den Laufweg zur Station und die Zapfsäulen frei halten.
- Ein- und Aussteigen per E oder Touch. Ausstieg nur bei geringer Geschwindigkeit und auf freie Flächen. Im Auto mit W/S Gas geben, bremsen und rückwärtsfahren sowie mit A/D lenken. Leertaste oder Handbremstaste nur im Auto für kontrollierten Schlupf verwenden. Lenkung, Rückstellung, Lastwechsel und Schräglage zeitbasiert berechnen. Mehrere gleichzeitige Touch-Eingaben und die km/h-Anzeige erhalten.
- Beim Moduswechsel Eingaben löschen. Das geparkte Auto bleibt ein Hindernis und behält seine Position über Chunk-Wechsel. Reset setzt Figur und Auto an die Ausgangspunkte zurück.
- Fahrzeugfläche und Teilschritte bei Kollisionen verwenden. Vor dem Fahren die Kollisionsabdeckung prüfen. Vorladen, Beleuchtung, Schatten und LOD folgen dem aktiven Objekt. Solange das aktive Fahrzeug rollt, weiter simulieren.
- Die CSS-Abmessungen des Canvas bestimmen die Kameraprojektion. Die Renderauflösung darf nur die Pixeldichte verändern. Safari, Homescreen-Modus, Drehung, Hintergrundwechsel und Safe Areas berücksichtigen. Manifest relativ zum Pages-Unterpfad halten. Echte iPhone-Tests und Browseremulation getrennt ausweisen.

## Realistische Umgebung ab Version 0.4.0

- Der 200-m-Testbereich und die Spielgrenze von 1’000 m haben denselben amtlichen Mittelpunkt. `WORLD.detailRadius`, `WORLD.blend` und `WORLD.npcRange` in `src/config.js` pflegen. Ausserhalb des Testbereichs die bisherige Umgebung erhalten.
- `npm run details` nach der Basisaufbereitung gemäss README ausführen. `src/detail.json` (swisstopo) und `src/orientation.json` (OpenStreetMap, ODbL) separat versionieren. Die Rohdaten verbleiben in `.cache/`. Für einen Build ist kein Kartenabruf nötig.
- Bei neuen CityGML-Kacheln Höhenbezug, Dreiecksorientierung, Wandhöhen, Dachüberstände, Ersetzung der Basisgrundrisse und Kollisionen prüfen. Shop und Vordach bleiben eigene Modelle. Bei fehlender eindeutiger Zuordnung die Basisgeometrie behalten.
- SWISSIMAGE nur als klassifizierte Bodenmaske und Zeichenreferenz verwenden. Parkreihen und Fussgängerstreifen am Luftbild prüfen. Keine Fotoobjekte übernehmen. Den Boden zum Rand ausblenden.
- Namen nur aus belegten Geodaten beziehen. Das HUD folgt dem aktiven Objekt. Schilder nach Land gestalten und Schildertexturen beim Detailwechsel freigeben. Der aktuelle Testkreis liegt in der Schweiz.
- Die Dame in `src/npc.js` sitzt im Normalzustand am Preispylon. Rollator, vier Räder, Sitz, Griffe, gelb-schwarzes Schild «FAKE TAXI», Zigarette, Atem-, Kopf- und Armbewegung und Rauch erhalten. Beim Flüchten bleibt der Rollator am Pylon. Im Stand sparsam animieren, bei Pause und ausser Reichweite stilllegen. Zufahrt, Einstieg und Weg zum Shop freihalten.

## Selbstständiger Motorradfahrer

- Den Fahrer mit dunkler Hautfarbe, kurzem schwarzem Haar, weissem T-Shirt, blauen Jeans, schwarzen Schuhen und Helm während der Fahrt sowie das eigene vollverkleidete Sportmotorrad mit roten, schwarzen und weissen Flächen in `src/scooterModel.js` und `src/motorcycle.js` erhalten. Räder, Vorderachse, Sitzposition, Hände am Lenker, Füsse an den Rasten, Stützfuss im Stand, Seitenständer beim Parkieren und gemeinsame Kurvenneigung erhalten.
- Die festen Hin- und Rückwege in `src/scooterRoute.js`, die beiden Parkplätze und den Hauseingang beim Thai Express vor unbeabsichtigten Änderungen schützen. Nach Kartenänderungen die Rechtsfahrspuren auf der Konstanzerstrasse, die Hindernisse an den Zufahrten und den freien Shop-Eingang prüfen.
- Den Ablauf in `src/scooterNpc.js` über Abschnittswechsel hinweg einmal pro Spielinstanz weiterführen. Der Fahrer hält für Spielfigur und Sportwagen an, parkiert vor dem Shop, betritt den echten Innenraum durch die Tür, wartet dort 15–30 Sekunden und kehrt danach zum Thai Express zurück. Am Eingang erscheint er nach zwei bis fünf Minuten erneut. Die bestehenden Modelle von Thai Express und Tamoil und die Dame am Preispylon erhalten.
- Das Motorrad in `src/scooter.js` als einzelnes Objekt mit den exklusiven Zuständen `PARKED`, `NPC_DRIVING` und `PLAYER_DRIVING` verwalten. E und die vorhandene Fahrzeugtaste zum Auf- und Absteigen verwenden. Spielerfahrt bis 90 km/h, Ausstieg im Stillstand auf freier Seite. Abschnittswechsel und NPC-Respawn dürfen das Motorrad weder verschieben noch duplizieren.
- Bei fehlendem Motorrad zuerst den ursprünglichen Parkplatz aufsuchen, dort nachsehen und kurz warten. Den festen Fussweg zum Thai Express erhalten und ein in der Nähe abgestelltes Motorrad bei freiem Zugang wieder übernehmen. Geänderte Positionen nur über kollisionsgeprüfte Verbindungen an die bestehende Fahrstrecke anbinden.

## Waffenloser Nahkampf

- Der Tamoil-Mitarbeiter bewegt sich zwischen Kasse, Shop, Eingang und Vorplatz. Die Haltepunkte halten die Tür und den Weg des Motorradfahrers frei. Der Mitarbeiter bleibt bei Abschnittswechseln eine einzelne Figur und nimmt am bestehenden Nahkampf teil.

- Fausttaste und Linksklick mit eingefangener Maus lösen zu Fuss einen Schlag aus. Bei verweigertem Mausfang kurzen Klick und Ziehen unterscheiden. Abwechselnd links und rechts schlagen und die Pause von 0,6 Sekunden einhalten.
- Treffer, Lebenspunkte und Reaktionen zentral in `src/combat.js` pflegen. 100 HP pro NPC, 20 HP pro Treffer. Distanz, Blickrichtung und freie Trefferlinie prüfen. Ein Schlag trifft höchstens einmal. Der Motorradfahrer ist beim Aufsteigen, Fahren und Absteigen geschützt.
- Getroffene NPCs reagieren und fliehen zu Fuss mit Kollisionsprüfung. Bei 0 HP bleiben sie rund drei Minuten bewusstlos und erscheinen danach möglichst ausser Sicht an ihrem Ausgangsort. Die normalen Abläufe danach wieder aufnehmen. Kein Blut, keine grafischen Verletzungen und keine Gegenangriffe.

## Ton und Sonnenlicht ab Version 0.6.0

- Nur lokale, eigene Effekte ohne Musik verwenden. Web Audio erst nach Eingabe aktivieren und bei Pause oder Hintergrundwechsel anhalten. Gesamtlautstärke, Fahrzeuge, Effekte, Umgebung und Stummschaltung lokal speichern. Motoren ausschliesslich für vorhandene Fahrzeuge betreiben, räumlich dämpfen und ausser Hörweite freigeben. Keine doppelten Schleifen nach Wiederaufnahme.
- Die konstante Sonnenrichtung und das weltfeste Texelraster in `src/shadowFade.js` und `src/sunShadows.js` erhalten. Drei statische Tiefenkarten zwischenspeichern. Neue Geometrie ergänzen, bewegte Objekte separat zeichnen und die Verschattung am Empfänger nur einmal anwenden. Die Sonne auch in der Ferne abschatten. Keine mitfahrende Aufhellung am alten Distanzlimit.
- Schattenänderungen in Bewegung bei 12, 30, 90 und 100 km/h über 64-m-Grenzen, bei Gebäuden und Bäumen sowie in der Unterführung prüfen. Vorher-Nachher-Aufnahmen und Messprotokolle in `.tools/` oder einem anderen ignorierten Ordner belassen.

## Welt und Leistung

- Station, Innenraum, Startposition, Blickrichtung und bestehenden Stil erhalten. Keine neue Spielmechanik ohne Auftrag.
- Die individuell modellierte Schützenstrasse 34 und die Tamoil-Tankstelle von automatischen Änderungen an Gebäudematerialien, Texturen und Fassaden ausschliessen. Geometrie und Dachform, Farben und Materialien, individuelle Bauteile und Umgebung sowie Position, Ausrichtung und Kollisionen erhalten. Allgemeine Beleuchtungs- und Schattenverbesserungen sind zulässig, solange das charakteristische Aussehen beider Modelle erhalten bleibt.
- Den gleichen Schutz für das Gebäude bei der Haltestelle Weiherstrasse, Thai Express, Unterseestrasse 13, Tellstrasse 9 (EGID 664887), Gottliebenstrasse 17 (EGID 190066213) und Konstanzerstrasse 38 (EGID 191351280) anwenden. Bei Kartenimporten die korrigierte Ausrichtung des Thai Express sowie Fassaden, Grundstückselemente, freie Strassen und Trottoirs und Kollisionen aller individuellen Standorte prüfen.
- Die Tellstrassenfront mit Balkonen und Sonnenstrahlenzaun, die Eckfassaden und Zufahrt an der Gottliebenstrasse und die Südfront mit Balkonen sowie die nördliche Garagenrampe an der Konstanzerstrasse 38 schützen. Die drei lokalen Referenzordner bleiben ausserhalb von Git und Produktionsbuild. Der generische Rest der Häuserzeile an der Gottliebenstrasse bleibt erhalten.
- Den individuellen Abschnitt der Konstanzerstrasse von der Tamoil Richtung Bahnhof bis zur ersten Kreiseleinfahrt in `src/konstanzerFacades.js` und `src/konstanzerStreet.js` schützen. Die 17 Grundrisse von generischen Fassadenänderungen ausnehmen. Fachwerkgiebel (EGID 665372) zum Finkernweg, Wohnblocks, weisse Giebelreihe ab EGID 9012552 mit Glasvordächern zur Strasse, hellblaues Giebelhaus und ältere Fronten erhalten. Die Konstanzerstrasse 38 bleibt separat geschützt.
- Nach Kartenimporten die Zuordnung über EGIDs und Grundrisspunkte, Dachanschlüsse, beide Inseln, die sieben Achsensegmente bis zum unveränderten Kreisel, Velostreifen, Trottoirs, Zufahrten, Bäume, Schilder und Kollisionskörper mit `test/konstanzer.test.js` und den Motorradtests prüfen. Die acht Bilder in `konstanzerstrasse_tamoil_bis_kreisel_references/` bleiben lokale Vorlagen ausserhalb von Git und Build.
- Den dokumentierten Finkernweg ab der Tamoil in `src/finkernFacades.js` und `src/finkernStreet.js` schützen. Alle 13 zugeordneten Grundrisse von automatischen Fassadenänderungen ausnehmen. Die offenen Balkone, Storen, Hecken, Ahorne, den Quergiebel und Hofeingang der EGID 665337, das Doppelhaus mit EGID 2753155 und 2753156 sowie die einzelne Garagenreihe mit Werkstatt erhalten. Fachwerkhaus, Stationsinsel und Schützenstrasse 34 bleiben separate bestehende Modelle.
- Nach Kartenimporten Grundrisse, Dachanschlüsse, Zufahrten, sieben Achsensegmente, Zone-30-Signal, freie Fahrbahn und Kollisionen mit `test/finkern.test.js`, den Konstanzerstrassen- und Motorradtests prüfen. Den nicht dokumentierten weiteren Weg unverändert lassen. Die neun Bilder in `finkernweg_tamoil_bis_schuetzenstrasse34_references/` bleiben lokale Vorlagen ausserhalb von Git und Build.
- Radius, Abschnittsgrösse, Sichtweite, Vorladeabstand, Detailstufen und Schattenstufen mit ihren Aktualisierungsabständen zentral in `src/config.js` pflegen. Den Datenpuffer ausserhalb der Spielgrenze mitführen.
- 64-m-Abschnitte vorausschauend laden. Detailstufen und Schatten an der aktuellen Figur ausrichten. Kollisionen vor der Physik bereitstellen und unabhängig vom Grafikaufbau bis zum Entladen behalten.
- Geteilte Grundrisse zusammenführen, jedes Gebäude einmal erzeugen und Strassen über Kachelgrenzen hinweg durchziehen. Insbesondere bei grossen Grundrissen die Ausdehnung in der räumlichen Suche berücksichtigen. Deterministische Farben und Baumformen erhalten.
- Beim Entladen Geometrien, individuelle Materialien, Texturen, Canvas-Speicher und Kollisionsreferenzen freigeben. Gemeinsame Materialien und das Stationsmodell erhalten. Die Leerlaufoptimierung darf ausstehende Grafikaufgaben nicht stoppen.
- Kartenimport, Weltgrenze, Detailwechsel, Kollisionsverfügbarkeit und wiederholte Ortswechsel automatisiert testen. Pages-Unterpfad und eigenständige HTML-Ausgabe funktionsfähig halten.

## Daten und Entwicklung

- Geodaten von swisstopo vorab lokal aufbereiten. Die Quelle im Spiel und in der README nennen. Keine erfundenen Koordinaten als amtlich darstellen. Fehlende Details ausdrücklich als Platzhalter kennzeichnen.
- `scripts/geo.mjs` ermittelt automatisch die nötigen Kacheln und erzeugt `src/area.json` und `src/konstanz.json`. Das Skript und beide Dateien versionieren. Den deutschen OSM-Ausschnitt ausserhalb der Schweizer Abdeckung separat halten und die Quellenangaben einschliesslich ODbL erhalten. Nach Aktualisierungen die beiden Stationspolygone, die gemeinsame Fassadenkante und die Lage der Konstanzerstrasse mit SWISSIMAGE vergleichen. Neue Daten nie ungeprüft übernehmen.
- Einheiten sind Meter. In den gespeicherten Daten zeigen die Achsen nach Osten und Süden. In der Szene ist +Y oben und +Z zeigt aus dem Shop. Die Umrechnung bleibt in `src/area.js`.
- Kollisionskörper bei Änderungen an Geometrien mitführen. Breite und Höhe des Eingangs, Laufweg vom Start, Sprung unter der Decke und Kameraverhalten an Wänden prüfen.
- Vor Übergabe `npm test` und `npm run build` ausführen. Bei Änderungen an Grafik oder Eingabe zusätzlich Desktop sowie mobiles Hoch- und Querformat prüfen. Für die anklickbare lokale Datei zuletzt `npm run standalone` ausführen.
- Nur Quellcode, Quellenhinweise, lokale Spieldaten, Tests, Lockdatei und Deployment-Konfiguration einchecken. `dist/`, `.cache/`, `.tools/` und `node_modules/` bleiben lokal.
