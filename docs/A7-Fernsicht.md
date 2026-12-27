# Höhenraster für die Fernsicht an der A7

## Datenquelle

[Digitales Höhenmodell DHM25 / 200 m](https://www.swisstopo.admin.ch/de/hoehenmodell-dhm25-200m) © swisstopo. Die Geländehöhen stammen aus der Datei `DHM200.asc` im [Originalarchiv](https://data.geo.admin.ch/ch.swisstopo.digitales-hoehenmodell_25/data.zip). Das Gelände ist aus der Landeskarte 1:25’000 abgeleitet und enthält weder Bäume noch Gebäude. Für die Weitergabe gelten die [OGD-Nutzungsbedingungen von swisstopo](https://www.swisstopo.admin.ch/de/nutzungsbedingungen-kostenlose-geodaten-und-geodienste).

## Darstellung im Spiel

[a7Horizon.js](../src/a7Horizon.js) liest dieselbe Höhenmatrix unter jedem Blickwinkel in der gedrehten Spielwelt ab. Für den Hintergrund genügen 32 konzentrische Ringe mit je 384 Richtungen. Die äussersten Silhouetten gehen bei 9 km in den Dunst über. Die beiden Farbkanäle einer kleinen Textur halten die gerundeten Höhen verlustfrei. Durch die lineare Abtastung bleiben die Konturen beim Fahren zusammenhängend. Die schematische Baumkronenhöhe, Farbgebung und Wolken sind Gestaltungselemente. Die Darstellung schreibt keine Tiefe in die Szene und hat keinen Einfluss auf den befahrbaren Boden.

## Aufbereitung

`node scripts/a7Hills.mjs` lädt bei Bedarf das rund 45 MB grosse Archiv nach `.cache/terrain/a7-dhm25-200m.zip`. Das [Skript](../scripts/a7Hills.mjs) entpackt nur das ESRI ASCII GRID und schreibt den regionalen Ausschnitt nach [a7Hills.json](../src/a7Hills.json). Das Spiel und der Build lesen die beigefügten Daten lokal.

Die Originalmatrix ist in LV03/LN02 angegeben. Die erste Rasterposition liegt je eine halbe Masche östlich und nördlich der linken unteren Ecke. Für die Fernkulisse wird die Lage über den [geänderten Koordinatenursprung](https://www.swisstopo.admin.ch/dam/de/sd-web/YjtehRdlP1i2/Aufbau-LV95_Teil-3-Terrestrische-Bezugssysteme-Bezugsrahmen_Bericht8_DE.pdf#page=10) an LV95 angenähert. Das Skript addiert 2’000’000 m zum Ostwert und 1’000’000 m zum Nordwert. Die lokale Verzerrung zwischen den Bezugsrahmen bleibt bei diesem groben Netz unberücksichtigt. Die Fahrbahn und das nahe Gelände nutzen weiterhin [swissALTI3D](A7-Hoehen.md).

| Eigenschaft | Wert |
|---|---|
| Westlicher und östlicher Rand | E 2’707’000 bis 2’740’000 m |
| Südlicher und nördlicher Rand | N 1’261’000 bis 1’289’000 m |
| Maschenweite | 200 m |
| Matrix | 166 Spalten, 141 Zeilen |
| Gültige Höhen | 23’406, zwischen 381 und 772 m ü. M. |
| Fehlende Höhen | Keine im aktuellen Auszug, sonst −1 |

Die Liste `heights` beginnt im Südwesten. Der Wert `heights[j * width + i]` steht bei `west + i * step` und `south + j * step`. Die Höhen sind auf ganze Meter gerundet. Beim Abgleich mit der separaten Koordinatenliste `DHM200.xyz` aus dem Archiv waren alle 23’406 Punkte am erwarteten Standort vorhanden. Vor der Rundung lagen die Höhen beider Quelldateien höchstens 0,005 m auseinander. Der erneute Import aus dem lokalen Archiv erzeugte die JSON-Datei bytegleich.
