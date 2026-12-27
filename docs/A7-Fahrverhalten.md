# A7 – Fahrverhalten bei hohem Tempo

Die [Fahrtests](../test/a7Handling.test.js) starten die vier Fahrzeuge mit ihrem jeweiligen Nenntempo auf der vorhandenen A7. Danach berechnen die normalen Spielmodule Radkontakt, Lenkung, Kollisionen und Kamera. Die Messungen laufen in Node.js ohne Grafiktreiber. 30, 60 und 120 Hz bezeichnen die Simulationsfrequenz. Die erreichbare Bildrate auf einem iPhone lässt sich daraus nicht ableiten.

## Lenkwechsel und Leitplanken

Ab Streckenmeter 10’720 fährt jedes Fahrzeug zwei Sekunden mit Gas. Der Test lenkt 0,3 s voll in eine Richtung, 0,3 s in die andere und lässt dann die Lenkung los. Die Tabelle zeigt den kleinsten Abstand einer Fahrzeugecke zur Fahrbahngrenze während dieses Manövers, auf Zentimeter gerundet. Die Streckenmeter zählen ab dem Übergang vom Stadtmodell im Girsberg.

| Fahrzeug | Starttempo | Kleinster Abstand |
| --- | ---: | ---: |
| Mustang Foxbody | 220 km/h | 3,21 m |
| S6 Avant | 270 km/h | 3,06 m |
| Sportmotorrad | 290 km/h | 1,80 m |
| AMG GT Black Series | 320 km/h | 2,69 m |

Zwei weitere Läufe pro Fahrzeug und Frequenz beginnen jeweils 1,5 m neben der Achse und rund 6,6° zur Leitplanke gedreht. Die Fahrzeuge rollen ohne Gas gegen die linke bzw. rechte Leitplanke. Alle vier Ecken bleiben in den geprüften Bildern auf der Fahrbahn. Bei jedem Kontaktversuch prüft der Test einen messbaren Stoss und die anschliessende Weiterbewegung. Die Endpositionen desselben Manövers dürfen bei den drei Frequenzen in Längs- und Querrichtung um höchstens 2 cm voneinander abweichen. Die vorhandene Fahrphysik erfüllt diese Vorgaben. Die [Abstimmung der Fahrzeuge](Fahrphysik.md) bleibt erhalten.

## Kamera im Girsberg

In beiden Röhren fährt jedes Fahrzeug zwei Sekunden ab Streckenmeter 720 bzw. 27’640. Auf der Steigung hinkte die Blickpunkthöhe beim AMG mit 320 km/h und 120 Hz zuvor um rund 30 cm hinterher. Die [Kamera](../src/camera.js) gleicht jetzt die Verzögerung der Höhenfeder anhand der vertikalen Geschwindigkeit aus. Die Korrektur beginnt oberhalb von 100 km/h und ist mit `CAMERA.maxClimb` auf 36 cm begrenzt. Im Test bleibt der Höhenfehler nach dem Einschwingen unter 5 mm. Der automatische horizontale Vorhalt beträgt bei diesen Geschwindigkeiten höchstens 1,85 m.

Nach einer Sekunde schwenkt der Test den Blick innerhalb von 0,3 s um rund 40°. Die Kamera behält den gewählten Winkel und den zusätzlichen Abstand für hohe Geschwindigkeiten. Beim Schwenk verlagert sich der Blickpunkt zur sichtbaren Fahrzeugmitte. Verkürzt eine Tunnelwand den verfügbaren Abstand, öffnet sich das Sichtfeld abhängig vom projizierten Fahrzeugumriss. Die Obergrenze liegt bei `CAMERA.orbitFov` von 115°. Die Wand begrenzt weiterhin den Kamerastandort.

Der Test projiziert die acht Ecken der Fahrzeugmasse einschliesslich Dach bzw. Fahrerhöhe ins Hoch- und Querformat (393 × 852 und 852 × 393). In den geprüften Schwenks bleiben die Ecken vor der Kamera und innerhalb des Bildrands. Grössere Schwenks direkt an einer Wand können trotz der begrenzten Aufweitung Teile des Fahrzeugs abschneiden.

Einzelprüfung mit `node --test test/a7Handling.test.js`. Die bisherigen Brems- und Drifttests laufen mit `node --test test/fastWorld.test.js`.

