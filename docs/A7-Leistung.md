# A7 – Vorladen und Leistung bei hohem Tempo

## Was sich beim Fahren ändert

Die [A7](../src/a7Layer.js) hält die Strasse im Umkreis von 420 m und das Umland im Umkreis von 360 m bereit. Hinzu kommt ein Streifen in Fahrtrichtung. Bei normaler Vorwärtsfahrt folgt er der Kurve. Bei Rückwärtsfahrt wechselt er die Richtung. Beim seitlichen Rutschen zählt die tatsächliche Bewegung. Die Werte stehen in [A7](../src/config.js).

| Tempo | Zusätzlicher Vorlauf auf der Achse |
| ---: | ---: |
| 0 km/h | 0 m |
| 220 km/h | 82,5 m |
| 270 km/h | 101,25 m |
| 290 km/h | 108,75 m |
| 320 km/h | 120 m |

Der Vorlauf entspricht 1,35 s Fahrt und endet bei 120 m. Nach 12 m Bewegung oder einer Änderung des Geschwindigkeitsvektors um 4 m/s wird neu geplant. Ein 12 m breiter Puffer verhindert wiederholtes Laden und Freigeben an derselben Grenze.

- Die Leitplanken, Wände, Brücken und Schildstützen werden vor der Fahrzeugphysik registriert. Die Prüfung der Fahrbereitschaft berücksichtigt auch die tatsächlich geladene Strassenzelle.
- Ausserhalb der Stadt plant das Spiel für den Grafikaufbau pro Bild 1,5 ms ein. Ein begonnener Arbeitsschritt läuft zu Ende und kann den Wert überschreiten. Die Strassenabschnitte werden nach jeweils rund 2’400 Eckpunkten unterbrochen und erst vollständig in die Szene eingesetzt.
- Der Aufbau der Ortsindizes für die [Landschaft](A7-Gelaendeleistung.md) beginnt schon auf der Zufahrt. Benachbarte Geländefelder teilen sich an den Kanten die Beleuchtungsrichtung. Die Sichtprüfung verwendet die Ausdehnung der fertigen Geometrie. Auch ausgeblendete Felder stehen für die statischen Schatten zur Verfügung.
- [A7Batch](../src/a7Batch.js) behält die Positionen in 32-Bit-Gleitkommazahlen. Die Normalen benötigen drei vorzeichenbehaftete Bytes. Für die Farben genügen drei 16-Bit-Gleitkommazahlen, auch für die hellen Tunnellichter. Auf dem Boden verweisen mehrere Dreiecke auf dieselben Eckpunkte.

## Aufbau und Speicher

`node scripts/a7Performance.mjs` durchläuft je 1’400 m ab den A7-Stationen 30, 2’620, 12’220 und 23’500 m. Die vier Geschwindigkeiten ergeben zusammen 22,4 km. Die Position wird mit 60 Hz vorgegeben. Die Startumgebung ist vor jeder Fahrt vollständig aufgebaut. Im laufenden Test blieb kein Strassenabschnitt innerhalb von 128 m um das Fahrzeug in der Warteschlange. Beim Entladen blieben keine A7-Netze und keine Kollisionszellen zurück.

Lokaler Vergleich mit dem Stand vor Phase 4 unter Node.js 26.15.0. Angegeben ist der Median aus drei Durchläufen je Variante. Für jeden Durchlauf wurden die 16 Fahrten gleich gewichtet. Die Perzentile sind Mittelwerte der 16 jeweiligen 95. Perzentile. Der Höchstwert bezieht sich auf die grösste einzelne Speicherstichprobe.

| Messwert | Vor Phase 4 | Phase 4 |
| --- | ---: | ---: |
| Gleichzeitige Geometriepuffer im Mittel | 13,34 MiB | 8,36 MiB |
| Höchster beobachteter Wert | 18,41 MiB | 12,09 MiB |
| Rechenzeit für Planung und Aufbau je 1’400 m | 117,4 ms | 90,6 ms |
| Planung und Aufbau je aktivem Bild, 95. Perzentil | 3,35 ms | 2,03 ms |
| Einzelner Arbeitsschritt Strasse, 95. Perzentil | 2,28 ms | 0,71 ms |
| Einzelner Arbeitsschritt Umland, 95. Perzentil | 2,05 ms | 1,59 ms |

Die Speicherstichproben zählen die Attribut- und Indexpuffer der fertigen A7-Netze bei jeder vierten Neuplanung. Der gesamte Speicherverbrauch des Spiels, Texturen, temporäre Arbeitsdaten und Treiberspeicher sind darin nicht enthalten. Die Zeiten umfassen nur Bilder mit anstehender Arbeit oder Neuplanung. Ohne Browser fallen weder der Upload zur Grafikkarte noch die Rasterung und der Aufbau von Schildertexturen an.

## Grafik im Browser

Lokaler Edge-Test mit WebGL 2 auf einem Windows-PC mit Intel Arc. Emuliertes Querformat 852 × 393, Pixeldichte 1. Die Messung folgt vorgegebenen Positionen im Abstand von 1/60 Simulationssekunde. Die Bildrate stammt aus den realen Zeitabständen von `requestAnimationFrame`. Nach dem Aufwärmen wurden je 230 Bilder pro Abschnitt ausgewertet.

| Fahrzeug und Startstation | Tempo | Zeichenaufrufe je Bild vorher | Zeichenaufrufe je Bild nachher | FPS nachher |
| --- | ---: | ---: | ---: | ---: |
| Mustang, 1’520 m | 220 km/h | 65,8 | 63,4 | 60,0 |
| Audi, 3’950 m | 270 km/h | 63,7 | 61,2 | 60,0 |
| Motorrad, 23’500 m | 290 km/h | 46,4 | 44,1 | 60,0 |
| AMG, Girsbergausfahrt ab 1’020 m | 320 km/h | 73,6 | 71,0 | 60,0 |
| AMG, 3’450 m | 320 km/h | 66,7 | 63,2 | 60,0 |

Beide Stände erreichten auf diesen kurzen Abschnitten gerundet 60 FPS. Das 95. Perzentil der Bildabstände lag jeweils bei 16,8 ms. Der Vorteil zeigt sich vor allem beim Speicher und bei der Rechenzeit für das Nachladen. Die Messung deckt keine vollständige Fahrt auf einem echten iPhone ab.

Weitere 73 kurze Fahrproben auf dem Desktop und im emulierten Hoch- und Querformat überprüften unter anderem beide Girsbergröhren, die Überdeckungen, die Anschlüsse, die Fahrt über Abschnittsgrenzen und das Wenden in Müllheim. Die 979 simulierten Bilder dieser Stichproben ergaben keine unerwarteten Kontakte, Unterbrüche der Kollisionsabdeckung oder WebGL-Fehler.

## Prüfungen

- `node --test test/a7Streaming.test.js` prüft Vorlauf, Richtungswechsel, Abbruch eines laufenden Aufbaus, freie Kamera und einen Arbeitsschritt je Bild bei 320 km/h.
- `node scripts/drivingCheck.mjs` und die [Hochgeschwindigkeitstests](A7-Fahrverhalten.md) prüfen Fahrverhalten und Kamera.
- `node scripts/a7Drive.mjs --zoll` prüft die [gesamte Messstrecke](A7-Rennen.md) mit der Fahrzeugphysik in beiden Richtungen. Bei den zwölf Fahrten wurden alle 24 Zielzeiten und 192 Zwischenzeiten erfasst.

