# Gelände und Kulisse an der A7

Der Import verwendet den amtlichen Adresspunkt der Station aus [tiles.mjs](../scripts/tiles.mjs). Ost- und Südabstände sind in Metern angegeben. Erst im Spiel dreht [area.js](../src/area.js) die Daten in die Szenenachsen.

## Daten lokal aufbereiten

Im Projektordner nach der Installation der Node-Abhängigkeiten ausführen.

```sh
node scripts/a7Roads.mjs
node scripts/a7Height.mjs
node scripts/a7Scenery.mjs
node scripts/a7Land.mjs
```

Die drei letzten Schritte verwenden die [Achsen der A7](../src/a7Roads.json). Beim ersten Lauf laden sie fehlende Rohdaten von swisstopo nach `.cache/terrain/`, `.cache/` und `.cache/a7-land/`. Build, Spiel und Einzeldatei benötigen dafür keinen Kartendienst. Ändert sich die Streckenführung, alle Auszüge neu erzeugen und insbesondere die Tunnelportale, Brücken und Rampen prüfen.

## Geländehöhen

Quelle ist [swissALTI3D](https://www.swisstopo.admin.ch/de/hoehenmodell-swissalti3d/) © swisstopo, Ausgabe 2026. [a7Height.mjs](../scripts/a7Height.mjs) liest 37 XYZ-Kacheln in LV95/LN02 mit 2 m Rasterweite. Die Dateinamen folgen dem Muster `swissalti3d_2026_<Ost-km>-<Nord-km>_2_2056_5728.xyz.zip`. Die Kennungen der Kacheln stehen in [a7Height.json](../src/a7Height.json).

Das Spielraster enthält 139’580 Stützpunkte einschliesslich Randpuffer. Die 4-m-Maschen entlang der Fahrbahnen gehen zwischen rund 14 und 24 m Achsabstand in das 16-m-Netz über. Dieses reicht mindestens 400 m auf beide Seiten der befahrbaren Achsen und mindestens 64 m über die Zubringer bei Kreuzlingen Süd und Müllheim hinaus. Gespeichert werden zeilenweise Höhendifferenzen in Schritten von 2 cm bzw. 10 cm. Das beschreibt die Rundung im Spiel. Die Unsicherheit der Geländedaten kann grösser sein.

[a7Elevation(east, south)](../src/a7Height.js) interpoliert im entsprechenden Netz bilinear und gibt die absolute Höhe in Metern über Meer zurück. Ausserhalb der belegten Bereiche liefert die Funktion `null`. Die Umrechnung auf den Nullpunkt beim Shop erfolgt separat. Das Gelände zeigt über Tunneln die Bodenoberfläche und unter Brücken teilweise die tiefere Verkehrsachse. Das geglättete Längsprofil der Fahrbahn einschliesslich der interpolierten Tunnel- und Brückenabschnitte ist ein Spielmodell. Besonders bei Müllheim liegen mehrere kurze Senken an den Querungen unter der A7.

## Gebäude, Bäume und Überführungen

Quelle sind die [Vektorkacheln des Bundes](https://docs.geo.admin.ch/visualize-data/vector-tiles.html) © swisstopo, `ch.swisstopo.base.vt` v1.0.0, Zoom 14. [a7Scenery.mjs](../scripts/a7Scenery.mjs) verarbeitet die 15 Kacheln aus dem Strassenimport. [a7Scenery.json](../src/a7Scenery.json) beschränkt die Kulisse auf höchstens 240 m Abstand zu einer Fahrtrichtung und auf mehr als 1’750 m Entfernung zum Stationspunkt.

| Bestand | Ableitung |
|---|---|
| 933 Einzelbäume | Kartierte Punkte aus `landcover_pt`, Klasse `tree`. |
| 9’805 Waldpunkte | Platzhalter für Kronen innerhalb der Flächen `landcover`, Klasse `wood`. Die Standorte entstehen aus einem leicht versetzten 14-m-Raster mit ausgesparten Lichtungen. Diese Punkte sind keine vermessenen Einzelbäume. |
| 185 Gebäude | Oberirdische Grundrisse ab 25 m² aus `building`, über Kachelgrenzen verbunden. Für die Silhouette dient ein umschliessendes Rechteck mit Höhe aus `render_height`. Position, Breite, Tiefe, Höhe und Winkel der langen Seite beschreiben Näherungen. |
| 14 Querachsen | Überführungen aus `transportation` mit `brunnel=bridge`, die die Fahrbahnen schneiden. Eine Querung hat zwei parallele Achsen. Die Endpunkte bestimmen die Richtung, die Breiten sind Modellannahmen. Brücken der A7 selbst und der Anschlüsse bei Kreuzlingen Süd und Müllheim sind separat in den Strassendaten enthalten. |

[a7Fields.js](../src/a7Fields.js) bündelt die Darstellung in 128 × 128 m grossen Feldern mit einem 8-m-Geländenetz. Die Stämme liegen auf den gezeichneten Dreiecken. Kartierte Bäume, Waldpunkte und Gebäude halten 9 m Abstand zum Fahrbahnrand. Am Waldrand stehen mehrteilige Kronen und Unterholz, auf den Böschungen niedrige Grasbüschel und Sträucher. Baumarten, Fensterläden, Tore, Kamine und Dachformen sind stilisierte Platzhalter. Die Kulisse erzeugt keine weiteren Routen oder Verkehrsteilnehmer.

## Bodenmaske und Landschaftsdetails ab Phase 2

[a7Land.mjs](../scripts/a7Land.mjs) verwendet zwölf Ausschnitte aus [SWISSIMAGE](https://www.swisstopo.admin.ch/de/orthobilder-swissimage-10-cm) © swisstopo, WMS des Bundes, Layer `ch.swisstopo.swissimage`, LV95. Jeder Ausschnitt deckt 2’048 × 2’048 m bei 2 m pro Bildpunkt ab. Die lokale Klassifikation fasst je 16 Proben zusammen. Nur die Klassen werden in [a7Land.json](../src/a7Land.json) übernommen. Fotos und originale Farbwerte bleiben ausserhalb von Git und Spiel.

Die 137’675 Rasterzellen zu 8 × 8 m bilden einen Streifen mit bis zu 320 m Abstand zur Hinfahrt und mindestens 1’750 m Abstand zum Stationspunkt. Die Klassen G, M, D und H stehen für unterschiedliche Grüntöne und dunkle Flächen, E und S für erdige und strohfarbene Flächen, P für hellere neutrale Flächen. Schatten und Aufnahmezeit können die Einteilung beeinflussen. Die Klassen beschreiben das Landschaftsbild, einzelne Feldfrüchte sind daraus nicht verlässlich ablesbar. Einzelne Rundballen auf strohfarbenen Flächen dienen als Platzhalter.

Die 15 Vektorkacheln des Bundes ergänzen die Maske um Wald (F), Feuchtgebiete (R), Gewässer (W), Obstgärten (O) und Baumschulen (N). [a7Land.js](../src/a7Land.js) legt die aus `transportation` und `waterway` gewonnenen 805 Weg- und Bachabschnitte auf das Geländenetz und schneidet sie an den Dreiecksgrenzen. Die Breiten sind Spielwerte. Aus 37 Teilstücken der `power_line`-Achsen und fünf Antennenpunkten der Klasse `mast` entsteht eine vereinfachte Kulisse. Die Masten der Freileitungen orientieren sich an den Stützpunkten. Ihre genaue Lage, Höhe, Stahlkonstruktion und der Durchhang der Seile sind Modellannahmen. Für alle Auszüge gelten die [Nutzungsbedingungen von swisstopo](https://www.swisstopo.admin.ch/de/nutzungsbedingungen-kostenlose-geodaten-und-geodienste).

## Prüfung der Auszüge

Für beide Richtungen wurden die Kartenlinien in höchstens 2 m Abstand abgetastet. Quer dazu wurden von −400 bis +400 m alle 10 m die Höhen geprüft. Alle 1’359’180 Abfragen lieferten Werte zwischen 396,05 und 563,90 m. Die Einzelpunkte, Gebäudemittelpunkte, Brückenenden und Achspunkte der Zubringer liegen innerhalb des Höhenrasters. Der erneute Import aus dem Cache erzeugte alle drei JSON-Dateien bytegleich. `node --test test/a7Height.test.js test/a7Land.test.js` prüft zusätzlich die Lage aller Bodenklassen, freie Fahrbahnhöhen, wiederholten Grafikaufbau und die Höhenanpassung der Wege und Bäche.
