# A7 – Messstrecken für spätere Rennen

Die technische Vorbereitung läuft im Hintergrund. Sie erzeugt keine Gegner, Startaufstellung, Mission oder Ergebnisanzeige. Eine freie Fahrt bleibt jederzeit möglich. Die letzten gültigen Zeiten bleiben nur bis zum Spielreset im Arbeitsspeicher.

## Streckenverlauf

Die [Messstrecken](../src/a7Course.js) nutzen die [Fahrbahnachsen von swisstopo](A7-Import.md) und die Geometrie der Spielwelt. Die Stationierung folgt der befahrbaren Karte. Sie misst die Strecke entlang der Achse, unabhängig von der gewählten Fahrspur. Die Start- und Zielpositionen sind für das Spiel gewählt.

| Richtung | Rollender Start | Ziel | Länge im Spiel |
| --- | --- | --- | ---: |
| `outbound` | Auf der Schweizer Seite des Autobahnzolls, vor dem Euregiokreisel | Gerade zwischen den zwei Linkskurven in Müllheim | 15’699,47 m |
| `inbound` | Dieselbe Gerade in Müllheim | Parallele Zollzufahrt nach dem Euregiokreisel, vor den geschlossenen Schranken | 15’673,53 m |

Der Start nach Müllheim liegt 111 m hinter dem ersten importierten Punkt der Hinfahrt. Das Ziel Richtung Kreuzlingen liegt 40 m vor dem letzten Punkt der Rückfahrt. Die gemeinsame Linie in Müllheim liegt 55 m hinter der im Spiel verwendeten Station `a7.turn`. Der Freiraum 20 m vor und nach jeder Start- und Ziellinie wird geprüft. Zusammen sind es rund 31,37 km. Die Längen der vollständigen Kartenlinien ab und bis Zoll unterscheiden sich wegen des Vorlaufs, des Auslaufs und der geglätteten Übergänge am Kreisel.

Zwischen den beiden Linien liegen je acht Kontrollpunkte. In Richtung Müllheim sind dies Kreuzlingen Nord, Girsberg, Kreuzlingen Süd, Junkholz, Fuchswies, Seerücken, Aspiholz und Grüneck. Zurück werden die entsprechenden Punkte der Gegenfahrbahn in umgekehrter Reihenfolge durchfahren. Die Stationen der Überdeckungen liegen jeweils in der Mitte der modellierten Röhren. In den beiden älteren Abschnitten des Girsbergs folgt die Stationierung den Stadtachsen. Die Tangente der Oströhre zeigt dabei in Fahrtrichtung Zoll.

## Zeitmessung

[A7Progress](../src/a7Race.js) erhält je Simulationsschritt `update(dt, vehicle)` mit Sekunden und demselben Fahrzeugobjekt. Es verwendet dessen Position und Ausrichtung. Beim Motorrad berücksichtigt `cameraYaw` die umgekehrte Modellachse. Zu Fuss, beim Ein- und Aussteigen, bei einer Busfahrt, auf dem Elektro-Trottinett oder nach einem Sturz erhält der Tracker `null`. Im Pausezustand läuft die Simulationszeit nicht weiter. Ein Halt bei laufender Simulation zählt zur Fahrzeit.

Eine Messung beginnt an der Startlinie in Fahrtrichtung. Für jedes überquerte Tor interpoliert der Tracker den Zeitpunkt zwischen den beiden Positionen. Beim Wechsel in Müllheim geht die restliche Zeit desselben Schritts an die Rückfahrt. Die Rückfahrt lässt sich auch unabhängig beginnen. Kleine Korrekturen zählen keine Strecke doppelt. Beim Verlassen der Fahrbahn, einem Wechsel des Fahrzeugs, mehr als 8 m Rückfahrt, einer unplausiblen Versetzung oder einem ungültigen Kontrollpunkt bricht die laufende Messung ab. Eine Höhenprüfung trennt Tunnelröhren, Brücken und Oberflächen. Die Regeln sind Spielparameter.

| Zustand | Bedeutung |
| --- | --- |
| `running`, `direction` | Laufende Messung und Richtung |
| `distance`, `progress` | Weiteste erreichte Station seit dem Start in Metern und als Anteil von 0 bis 1 |
| `next`, `elapsed`, `splits` | Index des nächsten Kontrollpunkts, bisherige Sekunden, kumulierte Zeiten einschliesslich Start bei 0 |
| `results.outbound`, `results.inbound` | Letzte abgeschlossene Fahrt je Richtung mit `seconds` und `splits`, einschliesslich Zielzeit |
| `cancel()`, `reset()` | Laufende Messung abbrechen bzw. auch beide Ergebnisse löschen |

## Fahrweg und Prüfungen

`a7Course(direction).at(metres, lane)` liefert die Lage im Spiel mit `x`, `y`, `z`, die absolute Szenenhöhe `h`, die Tangente `dx`, `dz` und den Fahrwinkel `yaw`. Die Meter zählen ab der jeweiligen Startlinie. Negative und über das Ziel hinausreichende Werte erlauben Anfahrt und Vorhalt. Die Abfrage endet an den äussersten Kartenpunkten. Die Spurwahl reicht von −1 links über 0 in der Mitte bis +1 rechts. Am Kreisel und auf den einspurigen Rampen laufen die Linien zusammen. Die Funktion stellt nur die Geometrie für eine spätere Fahrplanung bereit.

`node --test test/a7Race.test.js` prüft Freiräume, beide Fahrspuren, die Zuordnung im Tunnel und oberhalb, Richtungswechsel, Abbruch sowie die Zeiten bei 30, 60 und 120 Hz. Für den Zeitvergleich dienen synthetische Positionen mit konstanter Abtastgeschwindigkeit.

`node scripts/a7Drive.mjs --zoll` fährt mit der Fahrzeugphysik von 50 m vor der ersten Messlinie über Müllheim bis 3 m hinter das Ziel beim Zoll. Alle vier schnellen Fahrzeuge durchfahren bei 30, 60 und 120 Hz beide Abschnitte ohne Versetzen. Der Prüfstand kontrolliert die beiden Zeitmessungen und die Reihenfolge aller Zwischenzeiten. Für vergleichbare Eingaben gibt der Testfahrer im Stadtabschnitt alle 1/30 s einen neuen Lenk- und Pedalbefehl. Die eigentliche Simulation und die Zeitmessung laufen mit der gewählten Frequenz. Die kürzeren Einzelprüfungen bleiben mit `node --test test/a7Zoll.test.js` und `node scripts/a7Drive.mjs` verfügbar.
