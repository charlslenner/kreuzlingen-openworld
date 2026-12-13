# Kreuzlingen Open World

## Dauerhafte Anforderungen

- Das Spiel ist eine frei begehbare Low-Poly-Szene in Kreuzlingen TG. Die Spielgrenze liegt 1’000 m vom amtlichen Adresspunkt der Tamoil-Station an der Konstanzerstrasse 35 entfernt. Die Startfigur schaut direkt auf den Eingang.
- Das Spiel bleibt auf Erkundung beschränkt. Keine Missionen, Fahrzeuge, Waffen, NPCs, Dialoge, Wirtschaft oder Mehrspielermodi.
- Three.js, JavaScript-Module, HTML, CSS und Vite verwenden. Die Ausgabe muss statisch auf GitHub Pages unter einem Unterpfad laufen. Keine Datenbank, kein Backend, keine externen Dienste zur Laufzeit.
- Die Station bleibt der Schwerpunkt. Schriftzug, Markenfarben, Dach, Zapfsäulen, Shop mit Regalen und Kasse erhalten. Ohne Ladebildschirm durch die Tür gehen können.
- Die menschliche Spielfigur trägt einen blauen Trainingsanzug mit weissen Streifen ohne Logo. Gehen, Rennen und Springen animieren. Schwerkraft, weiche Drehung, Kollisionen und frei schwenkbare Third-Person-Kamera erhalten.
- iPhone im Querformat priorisieren. Joystick links, Rennen und Sprung rechts, freie Fläche für Wischgesten. Mehrere Pointer gleichzeitig unterstützen und bei Abbruch freigeben. Auf dem Desktop WASD, Maus, Shift und Leertaste erhalten.
- Tageslicht und einen einfachen Himmel verwenden. Kurze Startzeit und möglichst 60 FPS auf leistungsfähigen Smartphones anstreben. Statische Geometrie zusammenfassen, Schatten und Auflösung begrenzen. Messungen auf echter Hardware von Emulation unterscheiden.
- Oberfläche und Dokumentation auf Deutsch mit Schweizer Schreibweise halten.

## Welt und Leistung ab Version 0.2

- Station, Innenraum, Startposition, Blickrichtung und bestehenden Stil erhalten. Keine neue Spielmechanik ohne Auftrag.
- Radius, Abschnittsgrösse, Sichtweite, Vorladeabstand, Detailstufen und Schattenintervall zentral in `src/config.js` pflegen. Den Datenpuffer ausserhalb der Spielgrenze mitführen.
- 64-m-Abschnitte vorausschauend laden. Detailstufen und Schatten an der aktuellen Figur ausrichten. Kollisionen vor der Physik bereitstellen und unabhängig vom Grafikaufbau bis zum Entladen behalten.
- Geteilte Grundrisse zusammenführen, jedes Gebäude einmal erzeugen und Strassen über Kachelgrenzen hinweg durchziehen. Insbesondere bei grossen Grundrissen die Ausdehnung in der räumlichen Suche berücksichtigen. Deterministische Farben und Baumformen erhalten.
- Beim Entladen Geometrien, individuelle Materialien, Texturen, Canvas-Speicher und Kollisionsreferenzen freigeben. Gemeinsame Materialien und das Stationsmodell erhalten. Die Leerlaufoptimierung darf ausstehende Grafikaufgaben nicht stoppen.
- Kartenimport, Weltgrenze, Detailwechsel, Kollisionsverfügbarkeit und wiederholte Ortswechsel automatisiert testen. Pages-Unterpfad und eigenständige HTML-Ausgabe funktionsfähig halten.

## Daten und Entwicklung

- Geodaten von swisstopo vorab lokal aufbereiten. Die Quelle im Spiel und in der README nennen. Keine erfundenen Koordinaten als amtlich darstellen. Fehlende Details ausdrücklich als Platzhalter kennzeichnen.
- `scripts/geo.mjs` ermittelt automatisch die nötigen Kacheln und erzeugt `src/area.json` und `src/konstanz.json`. Das Skript und beide Dateien versionieren. Den deutschen OSM-Ausschnitt ausserhalb der Schweizer Abdeckung separat halten und die Quellenangaben einschliesslich ODbL erhalten. Nach Aktualisierungen die beiden Stationspolygone, die gemeinsame Fassadenkante und die Lage der Konstanzerstrasse mit SWISSIMAGE vergleichen. Neue Daten nie ungeprüft übernehmen.
- Einheiten sind Meter. In den gespeicherten Daten zeigen die Achsen nach Osten und Süden. In der Szene ist +Y oben und +Z zeigt aus dem Shop. Die Umrechnung bleibt in `src/area.js`.
- Kollisionskörper bei Änderungen an Geometrien mitführen. Breite und Höhe des Eingangs, Laufweg vom Start, Sprung unter der Decke und Kameraverhalten an Wänden prüfen.
- Vor Übergabe `npm test` und `npm run build` ausführen. Bei Änderungen an Grafik oder Eingabe zusätzlich Desktop und mobiles Querformat prüfen. Für die anklickbare lokale Datei zuletzt `npm run standalone` ausführen.
- Nur Quellcode, Quellenhinweise, lokale Spieldaten, Tests, Lockdatei und Deployment-Konfiguration einchecken. `dist/`, `.cache/`, `.tools/` und `node_modules/` bleiben lokal.
