# A7 vom Autobahnzoll Kreuzlingen bis zum Anschluss Müllheim

## Quelle und Nutzungsbedingungen

Die Schweizer Fahrbahnachsen stammen aus der [Base Map von swisstopo](https://www.swisstopo.admin.ch/de/webkarten-base-map), Kachelsatz `ch.swisstopo.base.vt`, Version `v1.0.0`, Zoomstufe 14, Ebene `transportation`. Der Import liest nur Linien der Klasse `motorway` einschliesslich der Rampen. Die gespeicherten Strecken liegen in der Schweiz.

Für die Base Map nennt der Anbieter © swisstopo, © EDA, © BAFU, © BABS, © SAC, © Naturfreunde Schweiz, © opentransportdata.swiss.

Es gelten die [OGD-Nutzungsbedingungen von swisstopo](https://www.swisstopo.admin.ch/de/nutzungsbedingungen-kostenlose-geodaten-und-geodienste) und die auf der Produktseite verlinkten Bedingungen der Bundes-Geodaten-Infrastruktur. Die Daten dürfen unter Quellenangabe bearbeitet und weitergegeben werden.

## Erzeugung der Fahrbahnachsen

Im Projektverzeichnis nach der Installation der Abhängigkeiten ausführen.

```sh
node scripts/a7Roads.mjs
node --test test/a7Import.test.js
```

Das [Importskript](../scripts/a7Roads.mjs) lädt fehlende Kacheln über das bestehende [Kartenmodul](../scripts/tiles.mjs). Die PBF-Rohdaten bleiben lokal in `.cache/`. Die 15 verwendeten Kachelpaare stehen in `tiles`. Der Build und die Einzeldatei verwenden die vorbereiteten Achsen aus [a7Roads.json](../src/a7Roads.json). Ein erneuter Abruf kann nach einer Nachführung durch swisstopo neue Geometrien liefern. Bei einem abweichenden Ergebnis zuerst die Anschlüsse und Bauwerke prüfen und die abhängigen Höhen- und Landschaftsdaten neu erzeugen.

Die Linien werden an den Kachelgrenzen beschnitten. Gemeinsame Endpunkte werden vor der Umrechnung nach LV95 verbunden. Wie bei der Stadtkarte ist der Ursprung der amtliche Adresspunkt der Station bei E 2’729’738.269 und N 1’279’243.952. In der Datei stehen die Abstände von diesem Punkt in Metern nach Osten und Süden. Die Rundung auf Zentimeter dient dem Abgleich der Achsen und beschreibt keine Vermessungsgenauigkeit.

| Eintrag | Bedeutung |
| --- | --- |
| `outbound` | 329 Stützpunkte vom Zoll über die westliche Röhre des Girsbergtunnels bis zum Abbieger in Müllheim, rund 15’767 m |
| `inbound` | 328 Stützpunkte ab demselben Abbieger unter dem Brückenpaar hindurch und über die östliche Röhre zum Zoll, rund 15’780 m |
| `ramps` | Indizes der Ausfahrt und der Wiedereinfahrt in Müllheim. Die Verbindung dazwischen misst rund 670 m. |
| `tunnels` und `bridges` | Indexpaare je Richtung vom ersten bis zum letzten Stützpunkt einer Tunnel- oder Brückensignatur, beide einschliesslich |
| `south` | Anschluss Kreuzlingen Süd mit je zwei Ein- und Ausfahrten sowie einem gemeinsamen Zubringer als Kulisse |
| `scenery` | A7-Brückenpaar Richtung Frauenfeld und Teilstücke der A23 als Kulisse bei Grüneck |

Die Entfernungen folgen den ebenen Kartenlinien. Die Länge des geglätteten Fahrwegs mit Steigungen kann davon abweichen. Die nord- und südwärts führenden Fahrbahnen sind getrennt erfasst. Am Euregiokreisel setzen sich die Achsen aus einzelnen Kartensegmenten zusammen. Für die Durchfahrt ist dort weiterhin die bestehende Stadtgeometrie massgeblich. Die Rampen bei Müllheim enthalten kurze kartografische Querverbindungen. Der Import überspringt rückwärts verlaufende Spitzen und verbindet die ausgewählten Originalpunkte direkt. Fahrbahnbreite, Markierungen, Höhen innerhalb der Tunnel und Übergänge zwischen den Signaturen sind Näherungen für das Spiel.

## Kontrolle bei Kartenänderungen

Der [Importtest](../test/a7Import.test.js) prüft die Anschlüsse an die bisherigen Nordportale, die vier Tunnelabschnitte und die Brücke je Richtung, die Lage der Gegenfahrbahn sowie die Überführungen bei Kreuzlingen Süd und Müllheim. Bei der Sichtprüfung beide Röhren des Girsbergs, die kurze Überdeckung südlich des Anschlusses, Fuchswies und Aspiholz durchfahren. In Müllheim führt die Rückfahrt unter beiden A7-Brücken hindurch. Die abzweigenden Strecken nach Frauenfeld und auf die A23 liegen ausserhalb der spielbaren Route.
