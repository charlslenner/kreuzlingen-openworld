# A7 – Aufbau der Landschaft in Phase 4

Die 128-m-Felder behalten ihre 8-m-Stützpunkte, die Diagonalen der
Dreiecke und die Positionen der Wege, Gewässer und Einzelobjekte. Ein
vollständig bedecktes Feld speichert für den Boden 289 Eckpunkte statt
1’536. Für die Beleuchtung verwenden benachbarte Felder an der gemeinsamen
Kante dieselben Höhendifferenzen. Pro Feld entsteht weiterhin höchstens
ein Netz, einschliesslich Bewuchs und Bauten.

Der Aufbau der Ortsindizes lässt sich nach `prepareLandscape` mit
`prepareFields` über mehrere Bilder verteilen. Beim Direkteinstieg
schliesst das erste benötigte Feld die Vorarbeit ab. Das Höhenraster und
die Hilfspolygone für den Wegzuschnitt werden wiederverwendet. Die
facettierten Laubkronen benötigen nur eine Drehung der Normale je Dreieck.

## Lokale Messung

Je Stützpunkt der A7-Achse das umgebende Quadrat von 7 × 7 Feldern
besucht, jede Feldadresse nur einmal. Von 1’091 Feldern erzeugten 884
ein Netz. Vergleich des Arbeitsstands vor Phase 4 mit den indizierten
Feldern und den kompakten A7-Puffern unter Node.js 26.15.0. Nach einem
Warmlauf pro Variante folgen sechs Durchläufe in wechselnder Reihenfolge,
mit Speicherbereinigung vor jedem Durchlauf. Angegeben ist jeweils der Median.

| Messwert | Vor Phase 4 | Phase 4 |
| --- | ---: | ---: |
| Dreiecke | 1’068’446 | 1’068’446 |
| Gespeicherte Eckpunkte | 3’205’338 | 2’278’392 |
| Summe der Attribut- und Indexpuffer in Byte | 115’392’168 | 54’256’908 |
| Gesamte Zeit einschliesslich Freigabe | 725 ms | 535 ms |
| Aufbau pro Feld, Median | 0,46 ms | 0,27 ms |
| Aufbau pro Feld, 95. Perzentil | 1,93 ms | 1,61 ms |

Die Puffergrössen summieren alle besuchten Felder über die Strecke.
Der gleichzeitig belegte Speicher ist kleiner. Die Einzelzeiten umfassen
`drawField` und `flush` ohne GPU-Ausgabe. Die Messung gibt keine Auskunft
über Bildraten im Browser oder auf einem echten iPhone.

`node --test test/a7FieldBuffers.test.js test/a7Land.test.js test/a7Height.test.js`
prüft unter anderem das Vorladen, die Zuordnung von Indizes, Höhen, Farben
und Normalen, die Feldgrenzen und den Zuschnitt der Wege und Bäche.
