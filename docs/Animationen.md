# Bewegungen und Reaktionen

## Gegenwehr und Erholung

Nach dem ersten Kontakt einer Schlagserie kann die getroffene Person einen Gegenschlag ansetzen. [Combat](../src/combat.js) verwendet die beiden Geraden aus [strike.js](../src/strike.js). Ein Lenker kann sich erst nach dem Aussteigen wehren. Eine laufende Strassenquerung, das Einsteigen und ein Sturz haben Vorrang. Die Dame am Pylon steht vor der Gegenwehr auf. Der Rollator bleibt am Platz.

Die Person dreht sich zur Spielfigur und macht höchstens 54 cm Boden gut. Sie beginnt frühestens nach 0,36 Sekunden zu schlagen. Die Ausrichtung bleibt ab dann fest. Die berechnete Faust und die Hände der [Passanten](../src/citizenRig.js) und der [drei individuellen Figuren](../src/counterPose.js) verwenden dieselbe Bahn. Die Bewegungen beider Personen zählen nur für den Teil des Zeitschritts innerhalb des Kontaktfensters. Wände, Glas, andere Personen und Fahrzeuge können den Schlag abfangen. Bei einem Treffer erklingen die Aufprallgeräusche, die Spielfigur zuckt zurück und verliert 20 HP. Nachsetzen kann die Gegenwehr unterbrechen und verlängert die Orientierungszeit nicht.

Bei 0 HP bleibt die Spielfigur 2,5 Sekunden am Ort und richtet sich wieder auf. Währenddessen kann sie weder schlagen noch einsteigen oder springen. Die [Ablauftests](../test/counter.test.js) prüfen Ausweichen, Sichtlinie, Kontaktzeit und Abbrüche. Die [Modelltests](../test/counterPose.test.js) messen die Handpositionen bei 30, 60 und 120 Hz.

## Alltag und Verkehr

[Passanten](../src/citizenModel.js) verwenden die Spielzeit, ihre Wartezeit und bei einem Paar die tatsächliche Position der anderen Person. Die Gesten verändern keine Wege oder Haltezeiten. Eine Hupe wirkt auf Passanten bis 12 m und auf Lenker bis 17 m bei freier Sicht. [Die Verkehrssteuerung](../src/traffic.js) lässt je Tastendruck ein Signal zu, mit mindestens 0,4 Sekunden Abstand. Lenker reagieren zeitversetzt und beachten eine erneute Hupe erst nach einer Erholung von 3,5 Sekunden. Vortritt und Abstand gelten weiterhin.

## Schrittlänge und Bodenkontakt

[Player](../src/player.js) misst den Weg nach der Kollisionsauflösung. Eine halbe Schrittperiode löst einen Fussaufsatz und einen Schrittklang aus. Gehen und Rennen verwenden unterschiedliche Phasen des ursprünglichen Modells. [characterModel.js](../src/characterModel.js) mischt die beiden Bewegungen so, dass beim Tempowechsel derselbe Fuss trägt. [playerPose.js](../src/playerPose.js) richtet Knie und Knöchel während der Stützphase auf den Boden aus. Die Figur verlagert das Gewicht beim Anlaufen, beim Abbremsen und beim Umdrehen. Schulter und Kopf reagieren auf enge Begegnungen und vorbeifahrende Fahrzeuge.

Die Werte in [config.js](../src/config.js) beziehen sich auf Meter und Sekunden.

| Parameter in `MOVEMENT` | Wirkung |
| --- | --- |
| `walkStride`, `runStride` | 1,92 bzw. 3,28 m Weg pro vollständigem Links-rechts-Zyklus bei 12 bzw. 30 km/h |
| `plantWalk`, `plantRun` | Anteil einer Periode für einen Standfuss, 31 bzw. 18,5 % mit weichem Abrollen |
| `acceleration`, `changeDirection`, `braking` | Zeitliche Annäherung an das gewünschte Tempo beim Anlaufen, Wechseln und Loslassen |
| `stopStep` | 0,23 s für den letzten Ausgleichsschritt |
| `glanceRadius` | Blick zu fahrenden Fahrzeugen bei freier Sicht bis 9 m |

Mit der Sprungeingabe beginnt sofort der Absprung. In der ersten Bewegungsphase beugt die Figur die Knie. Das Tempo beim Absprung bestimmt Arm- und Beinbewegungen im Flug. Die vertikale Geschwindigkeit steuert den Sprungclip und das Abfedern bei Bodenkontakt. Schritte bleiben während des Flugs aus. Nach der Landung kann die Figur unmittelbar weiterlaufen.

## Deckung, Kontakt und Ausweichen

Die [sechs Bewegungen](../src/strike.js) haben getrennte Zeiten für Ausholen, Strecken und Abfangen. Für die Auswahl zählen Abstand, seitlicher Versatz, Bewegung, Sitzhöhe, letzte Variante und Schlaghand. Die Hände wechseln einander ab. Beim Schlag aus dem Stand bleibt ein Fuss am Boden, während sich Gewicht, Hüfte, Brust und Schulter zur Faust verlagern. Der Spieler kann sich während des Schlags mit der normalen Kollisionsprüfung bewegen.

Beim Ausholen prüft [Combat](../src/combat.js) die drei Bahnen der nächsten Hand vom Beginn des Trefferfensters bis zur grössten Streckung. Unter den erreichbaren Personen entscheidet die Kombination aus Abstand und Winkel. Zehn Grad seitlicher Versatz zählen etwa so viel wie zehn Zentimeter zusätzlicher Abstand. Die Varianten wechseln innerhalb der freien, ausreichend langen Bahnen. So bleibt zum Beispiel bei 1,06 m die linke Gerade verfügbar, auch wenn sie schon an der Reihe war.

Die Spielfigur dreht den Oberkörper beim Ausholen weich ein. Der Winkel bleibt während des Kontakts fest und klingt beim Zurückziehen ab. Die Kamera, die Laufrichtung und die Position der Füsse bleiben von der Hilfe unabhängig. Ist nur die ursprüngliche Richtung frei und erreichbar, entfällt die Korrektur. Die Arme zielen auf das Handgelenk. [playerPose.js](../src/playerPose.js) misst dessen Abstand zum mittleren Fingerknöchel einmal am geladenen Modell und berücksichtigt die Drehung der Faust.

[Combat](../src/combat.js) teilt die Faustbahn im Kontaktfenster an der maximalen Streckung. So kann ein langsames Bild die Schlagspitze überbrücken. Das Fenster beginnt 19 ms vor dem Spitzenwert und endet 45 ms danach. Die Faust muss den Bereich von Brust bis Gesicht erreichen. Beide Sichtlinien vom Oberkörper zum Gegenüber und zur Hand müssen frei sein. Die erste gültige Berührung beendet die Suche für diesen Schlag. Die Animation fängt den Arm ab, die Kamera reagiert kurz und der Treffer ist hörbar. Ein Fehlschlag schwingt weiter durch.

| Parameter in `COMBAT` | Bedeutung |
| --- | --- |
| `guardHold`, `guardFade` | 0,92 s Deckung ab Schlagbeginn, dann 0,42 s bis zur Ruhehaltung |
| `cooldown`, `range` | Mindestens 0,6 s zwischen Schlägen, höchstens 1,25 m bis zur Zielperson |
| `assist`, `assistFade` | Bis 20° seitlicher Abweichung zum Ziel eindrehen. Bei grösseren Winkeln nimmt die Hilfe weich ab und endet bei 35°. |
| `orient`, `breakAway` | 0,71 s Reaktion zuzüglich bis zu 0,105 s individueller Verzögerung. Nachsetzen darf den Fluchtbeginn höchstens bis 1,08 s nach dem ersten Treffer verschieben. |
| `health`, `damage`, `respawn` | 100 Lebenspunkte, 20 Punkte pro Treffer und rund 180 s bis zur Rückkehr |

### Schlagfolge bei blockiertem Rückweg

Der [Reichweitentest](../test/combatReach.test.js) stellt eine Person in eine enge Nische. Drei Wände verhindern das Ausweichen. Die Spielfigur schlägt fünfmal im Abstand von 0,6 s, links beginnend. Bei 30, 60 und 120 Hz, wechselnden Zeitschritten und einem Sprung über das Kontaktfenster ergeben sich dieselben Trefferzahlen.

| Abstand mittig | Vor Phase 1 | Phase 1 |
| --- | ---: | ---: |
| 0,55 bis 1,00 m | 5/5 | 5/5 |
| 1,04 m | 3/5 | 5/5 |
| 1,06 und 1,07 m | 2/5 | 5/5 |
| 1,08 und 1,10 m | 5/5 | 5/5 |
| 1,15 und 1,20 m | 2/5 | 2/5 |
| 1,25 bis 1,55 m | 0/5 | 0/5 |

Bei 1,15 m erreichen mittig noch die rechte Gerade und die Schrittgerade die Person, bei 1,20 m nur die Schrittgerade. Der Versuch bildet eine blockierte Situation ab. Auf freier Fläche können Rückstoss und Flucht die folgenden Schläge ins Leere gehen lassen.

### Stehende Schlagfolge auf freier Fläche

Spielfigur bei (0, 0), Blick in Richtung −Z, stehende Person bei (0, −0,90), Eingaben bei 0 und 0,6 s. Die Messung verwendet die Spiellogik mit 60 Schritten pro Sekunde. Die Abstände wurden vor dem nächsten Schritt der getroffenen Person erfasst.

| Beobachtung | 0.8.0 | 0.9.0 |
| --- | ---: | ---: |
| Abstand bei der zweiten Eingabe | 1,27 m | 1,02 m |
| Abstand nach 0,80 s | 1,78 m | 1,04 m |
| Beginn der Flucht ab der ersten Eingabe | 0,53 s | 1,23 s |
| Lebenspunkte nach beiden Schlägen | 80 | 60 |

Der zweite Kontakt erfolgt in 0.9.0 bei rund 1,02 m. Auch bei 30 und 120 Hz kommen zwei Schläge an. Der [Regressionstest](../test/interaction.test.js) prüft zusätzlich, dass ein dritter Schlag aus dem Stand die Flucht nicht aufhält.

## Passanten und individuelle Personen

[attention.js](../src/attention.js) prüft bei Hupen, Schlägen und Unfällen Distanz, Richtung und freie Sicht. Einzelne Personen schauen nach einer Verzögerung auf, halten an, gestikulieren oder treten zurück. Nahe Passanten passen Tempo und Weg an. Wer bereits einen Fussgängerstreifen überquert, behält Vorrang und Richtung. Nach einer Reaktion folgt eine kurze Sperrzeit für erneute Signale. Lenker in Fahrtrichtung eines Unfalls nehmen Tempo heraus und schauen zur Unfallstelle.

Der [Mitarbeiter](../src/employeeNpc.js), die [Dame am Preispylon](../src/npc.js) und der [Motorradfahrer](../src/scooterNpc.js) behalten ihre eigenen Modelle und Abläufe. Beim Aufstehen bleibt der Rollator zurück. Trefferseite, Lebenspunkte, vorherige Bewegung und Platz zum Ausweichen beeinflussen die Gegenbewegung. [bodyReaction.js](../src/bodyReaction.js) begrenzt die detaillierte Gelenkberechnung auf vier Personen. Bei einer leichten Kollision prüft die Person vor dem Aufstehen den verfügbaren Platz. Die logischen Zustände und die Lebenspunkte bleiben bei einem Wechsel der Detailstufe erhalten.

## Ton und Kontrolle

Die [Geräusche](../src/audio.js) entstehen lokal mit Web Audio. Aufsatz, Untergrund und Lauftempo bestimmen den Schrittklang. Absprung, Landung, Luftbewegung, Treffer, Stolpern und Sturz haben eigene Auslöser. [engineSound.js](../src/engineSound.js) koppelt Motor und Reifengeräusch an Gang, Last, Schlupf, Boden und Radkontakt. Ein laufender Motor bleibt beim Fahrerwechsel erhalten. Auch während der letzten 25 ms beim Ausblenden zählt jeder Motor bis zur Stille zu den höchstens fünf gleichzeitig hörbaren Quellen.

Die Bildserien aus Chrome unter Windows umfassen Gehen, Rennen, Wenden, Halt, beide Sprünge samt Landung, die sechs Schlagvarianten, Deckung, Fehlschlag, Schlagfolge, getroffene Passanten, Dame und Mitarbeiter sowie Sturz und Aufstehen. Die Messungen an Gelenken verwenden das geladene GLB. Ein stehender Fuss wurde in den sechs Varianten und bei konstantem Geh- und Renntempo mit 1,2 cm Toleranz geprüft. Die Toleranz bezieht sich auf das Gelenk in der Stützphase. Auf unebenem Boden, in engen Kurven oder beim Übergang zu einer anderen Pose können Schuhe kurz versetzen.

Die lokalen Audioprüfungen verwendeten zehn Sekunden pro Motorprofil bei 24 kHz und zusätzlich eine Kollision. In diesen synthetischen Durchläufen gab es keine stummen 50-ms-Blöcke und keine Übersteuerung. Pause und Fortsetzung wurden separat im Browser geprüft. Diese Kontrollen erfassen keine Gerätelatenz oder Lautsprecherqualität.

```powershell
node --test test/interaction.test.js test/combat.test.js test/input.test.js test/engineDynamics.test.js
```

Die [Fahrphysik](Fahrphysik.md) und der [Einstieg](Einstieg.md) dokumentieren die Bewegung im Fahrzeug und die Prüfungen an Türgriffen, Lenkrad, Sitzen und Motorrad.
