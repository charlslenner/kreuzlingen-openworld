# Bahnhof Kreuzlingen an der Bahnhofstrasse

## Orientierung und Bauzustand

Die [Bahnhofsachse](../src/bahnhofAxis.js) beginnt an der Apollo-Zufahrt. Das Längsmass s nimmt Richtung Osten zu. Der Querabstand v nimmt von der Bahnhofstrasse zur Bahn hin zu. Beide Masse sind in Metern angegeben. Gleis 1 liegt am Hausperron. Zwischen den Gleisen 2 und 3 steht das einzige Inselperrondach. Nördlich davon verläuft die vierte Gleisachse.

Die Bildnummern beziehen sich auf die lokale Reihenfolge in `HB.zip`. Das Verzeichnis `.tools/hb-analyse/Bilder/` und die Zuordnung `bilder.json` bleiben ausserhalb der Auslieferung.

| Beleg | Verwendung und Grenzen |
| --- | --- |
| [area.json](../src/area.json), [area.js](../src/area.js), [tunnels.json](../src/tunnels.json), [terrain.js](../src/terrain.js) | swisstopo-Grundrisse, Verkehrsachsen und Geländeraster. Das Spiel dreht den Kartenausschnitt in die Szenenachsen und verwendet ein geglättetes 2-m-Höhenmodell. |
| 17, 18 und 37 | Lage der beiden Querungen zu Glasdach, Bahnhof, Velodächern und Kreisel. Die Dächer verdecken einen Teil der Wege. |
| 04, 23 und 29 | Zwei Öffnungen mit Leitstreifen, Glasfelder, Holzuntersicht, zwei Treppenläufe mit Podest, mittlere Wange und tiefere Ebene mit zwei Plakaten. 29 wiederholt 04. |
| 02 | Der Blick über das Portal zum Perrondach und zur höheren Bebauung auf der Stadtseite passt zur Nordrampe der östlichen Querung. Die Zuordnung beruht auf dem Vergleich mit 18 und der schrägen Achse. Aus dem Foto allein lässt sich der Standort nicht vermessen. |
| 05–09, 17, 26 und 27 | Zweifache Biegung im Baumsaum bei «CONSTANCIA», Trennung für Fuss- und Veloverkehr, Gegenrampe bei Bellevue. Die separate Strassenunterführung Richtung Tägerwilerstrasse behält ihr eigenes Profil. |
| 20, 21, 24, 25, 31, 32, 34 und 36 | Offene Inselenden, Rampe zwischen beiden Perronkanten, Treppe am westlichen Dachende, Gleisbett, Oberleitung, Sektoren, Schilder und Möblierung. Beim Blick entlang der Rampe nach Osten steht 3 links und 2 rechts. |
| 01, 10–16, 28, 30, 33, 35, 37 und 38 | Ansicht der Fassade, des niedrigen Anbaus, des avec und des Vorplatzes. Klappläden, Gauben, Balkon und Velodächer bleiben Teil des Ensembles. |
| 03, 19 und 22 | 03 nennt eine ehemalige Telefonzentrale/Post und 22 Arbon. Beide dienen nicht als Grundriss. 19 zeigt ein abweichendes Aussenperron. Das [Ausbauprojekt für Gleis 4](https://www.kreuzlinger-nachrichten.ch/uploads/images/articles/62760161/documents/64757213.pdf#page=2) mit weiteren Rampen bleibt ausgeklammert. |

## Begehbare Profile

Die beiden bestehenden Durchgänge behalten ihre modellierten Bodenhöhen von 400,49 m und 400,20 m im Höhenbezug des Projekts. Sie sind keine amtlichen Höhenangaben zu den Unterführungen. Der östliche Trog ist 4,16 m breit und führt schräg unter der Bahnhofstrasse weiter. Der westliche Trog ist 4,36 m breit. Die lichte Höhe bis zur modellierten Decke beträgt an den engsten Querschnitten rund 2,13 bzw. 2,12 m. An der Westkurve beginnt das Deck 1,50 m früher, damit der südliche Schotterrand aufliegt. Der Bogen vor dem Portal und die Ausrundung des Gefälles sind angenähert.

| Zugang | s am Einstieg → s am unteren Portal | v der Öffnungsmitte | Breite | Höhenunterschied |
| --- | ---: | ---: | ---: | ---: |
| Platz beim avec | 146,7 → 156,2 | 16,27 | 4,24 m, davon 2,12 m Treppenseite vor Abzug der Mittelwand | ca. 2,88 m |
| Hausperron | 169 → 160,6 | 22,00 | 2,56 m | ca. 2,79 m |
| Insel Ost | 113 → 143 | 38,82 | 3,30 m | ca. 3,06 m |
| Insel West | −13 → −24 | 38,82 | 3,00 m | ca. 2,99 m |

Die Fotos belegen weder alle Verzweigungen noch die genauen Masse. Die Aufgänge münden jeweils über ein kurzes ebenes Podest direkt in die schräge Tunnelwand. Die tiefere Ebene neben der Platztreppe endet bei den Plakaten. Die drei Treppen haben je zwei Läufe zu neun Stufen mit 34 cm Auftritt und einem 1,32 m langen Zwischenpodest. Die 30 m lange Inselrampe weist rund 10,2 % Gefälle auf. Diese Spielmasse erlauben keine Aussage zur realen Barrierefreiheit.

[Die vier Öffnungen](../src/bahnhofAccess.js) bestimmen die Ausschnitte der Geländehaut, des Pflasters und der Perronplatten. [Die Profile](../src/bahnhofProfile.js) teilen die Tunnelabschnitte an jeder Abzweigung. [Stufen und Rampen](../src/bahnhofStairs.js) sowie die Bodenabfrage nutzen dieselben Laufmasse. Die generalisierten Linien zum Platz und auf der Insel gehören jetzt wie die übrigen Rampen zu den modellierten Zugangswegen. Über den gedeckten Teilen bleiben die obere und untere Ebene getrennt. Die vorhandene Kamera tastet Wände und Decken über die Kollisionswelt ab.

## Gleise und Perrons

Die 25 Linien in `bahnhof.rails` bilden einen Teil des Gleisfelds ab. [Der Gleisplan](../src/bahnhofRails.js) verwendet ganze Kartenkanten bis zu den anschliessenden Verzweigungen. Der Abstand der inneren Schienenkanten ist auf 1,435 m ausgelegt. Die Schwellen folgen der Bogenlänge mit rund 62,5 cm Abstand. Benachbarte Stränge teilen sich im Weichenbereich Schotter und längere Schwellen. Die Schnittpunkte der inneren Schienen bestimmen die vereinfachten Herzstücke. Die [Fahrleitung](../src/bahnhofWire.js) folgt diesen Achsen mit einem gemeinsamen Portalplan über die Übergänge bei 53,4 und 315 m hinweg. Die Höhen der Lauffläche und des Fahrdrahts von rund 14 cm bzw. 5,75 m über Gelände sind Modellmasse. Maststandorte, technische Kästen und Signale sind nach Bildanordnung gesetzt. Es gibt keinen simulierten Zugbetrieb.

[Die Insel](../src/bahnhofPerrons.js) reicht im Modell von s = −48 bis 168 m. Davon liegen je rund 12 m ausserhalb des vorhandenen Dachs. Neben der Rampe bleiben auf beiden Seiten rund 2 m, an den seitlichen Stützen rund 1,73 m bis zur Kante. Hausperron und Insel liegen 28 cm über Gelände. Die Länge der offenen Enden, die Platzierung von Stützen, Mobiliar und Schildern, das Pflaster und die teilweise offenen, opaken Glasfelder sind nach den Bildern angenähert. Der Bahnhof-avec bleibt eine Fassade.

## Stehender Thurbo auf Gleis 3

Der [Standort](../src/thurboSite.js) beginnt bei s = 40 m. Die 54,447 m lange Zugachse folgt dem dritten Gleis. Die Längspositionen der perronseitigen Türen liegen 8,28 m, 31,65 m und 46,167 m hinter der Westkupplung. Je zwei Tritte überbrücken den Abstand zwischen dem Perron und dem Niederflurboden, der 58,5 cm über der Schienenoberkante liegt. [Kollisionskörper](../src/thurboPhysics.js) begrenzen die Sitzreihen, Führerstände und Übergänge. Der Zug gehört zur ortsfesten Bahnhofsausstattung. Die Strassenfahrzeuge, Haltestellen, Personen und ihre Abläufe bleiben unabhängig davon.

Beim Annähern wird [ein Modell](../src/thurbo.js) unabhängig von der Zahl der berührten Abschnitte geladen. Die Distanz zählt bis zur Aussenkante des Zugs. Unter 32 m erscheinen Wagenkasten, Scheiben, drei getrennt sichtbare Fahrgasträume und die Tritte in höchstens sechs Zeichenaufrufen im Hauptbild. Jenseits davon ersetzt ein einziges Modell die Nahgeometrie. Ab 94 m bleibt die einfachste Silhouette, die auch den statischen Schatten wirft. Die Wechsel nutzen den Abstandspuffer aus [config.js](../src/config.js). Beim Verlassen des Ladebereichs werden Geometrien, Materialien und Kollisionsreferenzen freigegeben.

Für einen neuen Export mit dem lokal vorhandenen, freigegebenen Blender-Modell nach `npm ci` den Befehl `node scripts/thurbo.mjs "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe"` ausführen. Optional kann der Pfad zur Blend-Datei als zweites Argument folgen. Ein normaler Spielbuild liest nur die mitgelieferte GLB.

## Prüfungen

- Die [Modelltests](../test/thurbo.test.js) prüfen Ausrichtung, freie Einstiege, geschlossene Gegenseite, Detailstufen und Freigabe bei einem Ortswechsel während des Ladens. Die [Wegtests im Zug](../test/thurboPhysics.test.js) prüfen Ein- und Aussteigen, Gehen und Rennen im Gang, Sprünge und Kamera.

- [Wegtests](../test/bahnhofAccess.test.js) bewegen die Spielfigur mit Geh- und Renntempo vom avec und vom Hausperron über die östliche Querung und die Insel zum Westausgang und zurück. Sie prüfen beide Querungen längs, mittige und seitliche Linien, Schwenks, Sprünge, die Ebenenwahl sowie den erneuten Aufbau nach Ortswechseln.
- [Perrontests](../test/bahnhofPerrons.test.js) prüfen die Platten, Stützen, Tafeln und beide Gehstreifen. [Gleistests](../test/bahnhofRails.test.js) prüfen Spurweite, Schwellen, Verzweigungen, Fahrleitung, Detailwechsel und die Übergänge zwischen Abschnitten. Die bestehenden [Durchfahrten](../test/grading.test.js) bleiben Teil der Tests.
- Die lokale Draufsicht mit Schnitten liegt in `.tools/hb-profil/Schnitte.svg`. Die Galerie `.tools/hb-vergleich/Vergleich.html` enthält paarweise Ansichten und Messwerte der Kamerafahrten. Das sind Browseraufnahmen mit vorgegebenen Kamerastandorten. Vom unteren Standpunkt 23 gab es im alten Modell noch keinen begehbaren Raum. Der zusätzliche Blick von oben zeigt den damaligen Verschluss. Die mobilen Formate sind emuliert.
