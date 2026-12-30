# Automatische Zielwahl im Nahkampf

Zu Fuss genügt die Fausttaste oder ein Linksklick bei eingefangener Maus. Die Figur dreht sich beim Angriff zum gewählten Gegenüber. Der Stand der Kamera spielt für die Auswahl keine Rolle. Ohne passendes Ziel schlägt die Figur in Blickrichtung. Beim normalen Gehen findet keine Zielsuche statt.

## Auswahl und Reichweite

[findMeleeTarget](../src/meleeTarget.js) läuft einmal beim Beginn eines freigegebenen Angriffs. Eine kurz vor Ende der Schlagpause vorgemerkte Eingabe verwendet die Positionen beim Auslösen. Die Suche verwendet das bestehende 8-m-Raster der Personenkollisionen und die drei individuellen Personen. Vor dem ersten Rasteraufbau stehen die vorhandenen Personenlisten zur Verfügung. Die Abfragen für Lenker und Motorradfahrer liefern während der geschützten Zustände kein Ziel. Auch friedliche Passanten sind grundsätzlich angreifbar.

Ein Ziel muss auf Brust- und Hüfthöhe erreichbar sein. Mauern, Scheiben, Fahrzeuge und dazwischenstehende Personen sperren die Verbindung. Die Bewertung addiert zur horizontalen Distanz 0,55 m pro Radiant Abweichung von der **Figurenrichtung**. Ein aktueller Gegenangriff reduziert diesen Wert um 0,58 m. Das letzte Ziel erhält während 0,8 s im vorderen Kegel einen Vorteil von 0,43 m. Wer sich bewusst zu einer anderen Person dreht, löst diesen Vorteil. Seitlich wird nur eine Person berücksichtigt, die gerade einen Gegenangriff gegen die Spielfigur ausführt.

| Abstand bei Auswahl | Aktion aus dem Stand |
| --- | --- |
| Unter 0,95 m | Kurze Faustbewegung. Im laufenden Kampf ist bei genügend Platz und passendem Abstand auch ein Kniestoss möglich. |
| 0,95 bis 1,40 m | Gerade, Jab oder Folgevariante der nächsten Hand. Die Vorschau berücksichtigt die tatsächliche Faustbahn. |
| Über 1,40 bis 2,00 m | Ausfallschritt mit Frontkick. Wenn das Bein keinen Platz hat, kommt eine erreichbare Faustbahn infrage. |
| Über 2,00 bis 2,70 m | Zuerst bis zu 0,70 m herantreten, dann die weite Attacke ausführen, falls der Weg frei bleibt. |
| Über 2,70 m | Freier Schlag ohne Drehung oder Schritt zum Gegner. |

Die Angriffsreichweite von 2 m schliesst den Ausfallschritt der weiten Attacke ein. Der Schuhballen erreicht maximal 0,97 m vor der Körpermitte. Mit der bisherigen Kontaktfläche erreicht der Kick mittig rund 1,19 m. Aus 2,50 m geht die Figur daher zunächst 0,50 m bis zur Angriffsgrenze und setzt dann den Standfuss für den Kick bis zu 0,90 m weiter vorne auf. Die gesamte Bewegung kann aus 2,70 m bis zu 1,60 m betragen. Die Gehphase folgt dem zurückgelegten Weg. Bei Geraden bleibt der kurze, animierte Vorschub der Faust erhalten.

Die Richtung steht ab dem Tastendruck fest. Die Spielfigur folgt keiner seitlichen Bewegung des Ziels. Die sechs 60°-Sektoren in `meleeSector` halten die ursprüngliche Richtung für spätere Animationsvarianten fest. Die vorhandenen Animationen zeigen einen Angriff nach vorne. Seitliche oder rückwärtige Spezialtritte gibt es nicht.

Die Bewegung durchläuft die Kollisionsprüfung der Spielfigur in Teilschritten von höchstens 1/120 s. Ein entgegenkommendes Ziel verkürzt den Weg. Ein entfernteres Ziel verlängert ihn nie. Ein Hindernis, ein verlorenes Ziel, manuelles Gehen, Springen oder ein Fahrzeugwechsel brechen das Herantreten ab. Während einer selbst gesteuerten Bewegung bleibt der Weg in der Hand der spielenden Person.

Die Zielwahl verändert keine Lebenspunkte. Erst [Combat.testContact](../src/combat.js) prüft, welche Person die Faust, das Knie oder der Schuh tatsächlich erreicht. Das Fenster reicht von 19 ms vor bis 45 ms nach der grössten Streckung. Auch bei langen Bildern zählt für das gewählte Ziel nur die Relativbewegung im überstrichenen Fenster. Ein Treffer löst einmal den Aufprallton, die bisherige Reaktion und 20 HP Schaden aus. Die Pausen betragen mindestens 0,6 s für die Fäuste und 0,74 s nach einem Frontkick.

## Einstellen und prüfen

Die Voreinstellungen liegen in [src/config.js](../src/config.js) unter `MELEE_TARGET`. Entfernungen sind in Metern, Zeiten in Sekunden und Winkel in Grad angegeben.

| Einstellung | Vorgabe | Wirkung |
| --- | --- | --- |
| `enabled`, `debug` | `true`, `false` | Zielhilfe und Prüfanzeige unabhängig schalten |
| `searchRadius`, `autoAimAngle` | 2,70 m, ±30° | Suchbereich der Figur |
| `attackerRange`, `attackerAngle` | 1,70 m, ±100° | Erweiterung für aktuelle Gegenangriffe |
| `closeRange`, `punchRange`, `attackRange` | 0,95 / 1,40 / 2,00 m | Übergänge zwischen den Angriffen |
| `targetMemory`, `memoryBonus` | 0,80 s, 0,43 m | Bevorzugung des vorherigen Gegners |
| `maxStepDistance`, `stepSpeed` | 0,70 m, 3,30 m/s | Herantreten bis zur Angriffsgrenze |
| `maxLunge`, `lungeSpeed`, `plantDistance` | 0,90 m, 4,20 m/s, 1,10 m | Ausfallschritt und Restabstand vor dem Kick |

Für eine einzelne Sitzung **`?meleeDebug=1`** an die Spieladresse anhängen, beispielsweise `/kreuzlingen-openworld/?meleeDebug=1` oder `Kreuzlingen.html?meleeDebug=1`. Der gelbe Kreis zeigt den Suchradius, der grüne die Angriffsreichweite und der hellblaue Kegel den normalen Sichtbereich. Ein roter Pfeil, ein Fusskreis und eine Linie markieren die gewählte Person. Oben rechts stehen der laufende Abstand und der Winkel **vor** der Drehung. Ohne Parameter und mit der Voreinstellung entstehen keine Debug-Objekte.

## Geänderte Dateien

| Bereich | Dateien |
| --- | --- |
| Suche und Parameter | [meleeTarget.js](../src/meleeTarget.js), [config.js](../src/config.js) |
| Raster und Personen | [personContacts.js](../src/personContacts.js), [pedestrians.js](../src/pedestrians.js) |
| Angriffsablauf, Bewegung und freie Kamera | [combat.js](../src/combat.js), [player.js](../src/player.js), [camera.js](../src/camera.js) |
| Spielschleife und Prüfanzeige | [main.js](../src/main.js), [meleeDebug.js](../src/meleeDebug.js) |
| Abnahme und Regressionen | [meleeTarget.test.js](../test/meleeTarget.test.js), [combat.test.js](../test/combat.test.js), [combatMotion.test.js](../test/combatMotion.test.js), [combatReach.test.js](../test/combatReach.test.js) |
| Dokumentation | [README](../README.md#nahkampf), [Animationen](Animationen.md) und dieser Bericht |

## Prüfung und Grenzen

`npm test` meldete 735 bestandene Tests, keine Fehler und keine übersprungenen Fälle. Die Prüfungen bei 30, 60 und 120 Simulationsschritten pro Sekunde umfassen die Distanzklassen, beide Kegelränder, freie Schläge, friedliche Personen hinter der Figur, Zielwechsel im Gedränge, Seitenangriffe, Ausweichen, Wände, Personen, Fahrzeuge, Abbruch und wiederholte Eingaben. Der isolierte Reichweitentest misst das ruhende Modell. Die neuen Bewegungstests verwenden die echte Spielerphysik.

In der Entwicklungsversion wurde der Mitarbeiter vor dem Shop bei 2,50 m Abstand und 20° Startwinkel aufgestellt. Mausklick und Fausttaste lösten den Schritt und anschliessend einen Frontkick aus. Die Kamera behielt ihren Winkel. Die Anzeige wechselte von 2,50 m auf 1,10 m. Die Lebenspunkte sanken erst beim Kontakt von 100 auf 80. Die Vergleichsreihen zur [Kampf-KI](Kampf-KI.md) verwenden vorbereitete Standorte und feste Simulationsschritte. Die Bilder und Messwerte bleiben lokal in `.tools/softlock-browser/` und `.tools/softlock-qa/`.

Die 21 Bildreihen in Chrome umfassten den Kampf mit zwei Personen, den Rückzug, den Weg um die Zapfsäule, den Shop und die Rückkehr der drei individuellen Figuren. Beim bewussten Wechsel um 90° verloren beide Gegner je 20 HP. Alle drei Figuren kehrten an ihren Ausgangsort zurück. Die 315 Messungen an Hand, Knie und Schuh der Gegner ergaben eine maximale Abweichung von rund 6 mm von der Kontaktbahn.

`node scripts/drivingCheck.mjs` und `node --expose-gc scripts/trafficCheck.mjs 1800 7 923 2006` liefen erfolgreich. In den drei halbstündigen Simulationen wurden keine Kollisionen, Personenkontakte oder Fahrzeugversetzungen gezählt. Bei Startwert 7 protokollierte das Skript einen längeren Halt von 51 Sekunden.

`npm run build` und `npm run standalone` waren erfolgreich. Der Produktionsbuild lief unter `/kreuzlingen-openworld/`. Anschliessend startete `dist/Kreuzlingen.html` mit abgeschaltetem Browsernetzwerk. In beiden Ausgaben funktionierten Start, Schlag, Sprint, Sprung, Pause, Fortsetzen, Drehung und Reset. Die Debug-Anzeige war standardmässig aus. Vite meldete bei beiden Builds JavaScript-Pakete über 500 kB.

Die Touchprüfungen sind Browseremulationen unter Windows. Ein echter iPhone- oder Safari-Test steht aus. Im Projekt gibt es kein Schusswaffensystem. Ein Waffenwechsel war daher nicht prüfbar. Die Tests decken den Wechsel zwischen Nahkampf und geschütztem Fahrzeugzustand ab.

Die neue Zielhilfe verwendet eigenen JavaScript-Code und die vorhandenen Modelle, Animationen und Töne. Die bestehende Gegner-KI orientiert sich an den zuvor untersuchten lokalen reVC-Entscheidungsabläufen. Die [Herkunft und die offene Lizenzfrage](Kampf-KI.md#herkunft-und-offene-lizenzfrage) einschliesslich des möglichen Nutzungsnachweises bleiben für eine Veröffentlichung zu klären. Die lokale Referenz blieb unangetastet.
