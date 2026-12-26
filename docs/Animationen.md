# Bewegungen und Reaktionen

## Gegenwehr und Erholung

Erst ein gültiger Kontakt in [Combat.testContact](../src/combat.js) kann eine Person zur Gegenwehr veranlassen. Ein Lenker ist erst nach dem Aussteigen angreifbar. Eine laufende Querung, der Wechsel aufs Motorrad und ein Sturz haben Vorrang. Beobachter behalten ihre eigenen [Aufmerksamkeitsreaktionen](../src/attention.js).

Die Person fängt den Treffer ab und reagiert entsprechend ihrer [Persönlichkeit](../src/personality.js). [Melee](../src/melee.js) hält das Ziel während der Begegnung fest. Die [Angriffssteuerung](../src/meleeAttack.js) beendet jeweils nur die einzelne Bewegung. So kann die Person zwischen zwei Angriffen die Hände heben, Abstand nehmen, seitlich ausweichen, erneut vorrücken oder eine kurze Kombination fortsetzen. Ein weiterer Treffer unterbricht die laufende Attacke. Die noch offene Schlagpause und die seit Kampfbeginn verstrichene Zeit bleiben erhalten.

Die Deckung ist sichtbar und gewährt keinen automatischen Schutz. Beide Hände gehen vor die Wangen, die Knie beugen sich und ein Fuss steht etwas weiter vorn. Bei der Verfolgung sinken die Hände mit zunehmender Entfernung. Beim Ausweichen bleibt der Oberkörper zum Gegner gedreht. Die Beine folgen dem tatsächlich zurückgelegten Weg. Die Schrittweite zur Seite ist begrenzt, damit sich die Füsse nicht überkreuzen.

### Abstand und Kontakt

Die folgenden Werte gelten für die NPCs. Die endgültige Wahl hängt auch von Schlaghand, vorheriger Bewegung, freiem Platz, Winkel und Höhenunterschied ab.

| Situation | Bewegung und Messpunkt |
| --- | --- |
| Bis 0,63 m, mit freiem Standbein | Kniestoss bei geeigneten Figuren. Das Kniegelenk erreicht etwa 0,42 m nach vorn. |
| Bis 0,78 m | Linker oder rechter Haken, bei kurzer Distanz auch eine kurze Gerade. |
| Mittlere Distanz | Linke oder rechte Gerade, kurze Gerade oder Schrittgerade. Der bevorzugte Abstand beträgt 0,82 m. Die Faust reicht höchstens 0,73 m vor die Körpermitte. |
| Ab 0,99 m bis rund 1,08 m | Frontkick bei geeigneten Figuren. Gemessen wird am Schuhballen bei bis zu 0,91 m Vorlauf. Reicht das Bein nicht aus, muss die Person aufschliessen. |

Die [Faustbahn](../src/strike.js) und die [Beinbahn](../src/legStrike.js) liefern sowohl die Vorschau als auch das Kontaktfenster. [counterPose.js](../src/counterPose.js) spiegelt die Vorwärtsachse für die nach +Z blickenden NPCs. Der Fahrer und ein Teil der Passanten und Lenker können mit Knie und Fuss angreifen. Die Dame und der Mitarbeiter nutzen ausschliesslich die sechs Faustvarianten. Die Dame steht auf, hebt die Füsse nacheinander über die freie Seitenstrebe und kehrt über denselben Zugang zum festen Sitz zurück.

Vor dem Ausholen berücksichtigt die Vorschau die tatsächliche Schlagseite und einen freien Angriffsschritt von höchstens 12,6 cm. Ab Angriffsbeginn bleibt die Richtung fest. Die Trefferprüfung zählt nur die relative Bewegung von Glied und Ziel innerhalb des Fensters. Sie trennt am Streckmaximum und prüft nochmals die Linie zum Glied, zur Zielperson, die Hüfthöhe und dazwischenstehende Personen. Knie und Fuss brauchen zusätzlich Platz vor dem Standbein. Dadurch kann ein Seiten- oder Rückschritt einen Treffer verhindern. Erst der einmalige Kontakt löst Ton, Rückzucken und 20 HP Schaden aus.

Bei 0 HP bleibt die Spielfigur 2,5 Sekunden am Ort und richtet sich wieder auf. Währenddessen kann sie weder schlagen noch einsteigen oder springen. Die [Ablauftests](../test/counter.test.js) und die [Kampfszenen](../test/melee.test.js) prüfen Ausweichen, Sichtlinie, Kombinationen und Abbrüche bei 30, 60 und 120 Hz. Die Modelltests vermessen die [individuellen Figuren](../test/counterPose.test.js) und die [Skelette der Passanten und Lenker](../test/citizenRig.test.js). Die [Herkunft und Abstimmung der Kampf-KI](Kampf-KI.md) ist separat dokumentiert.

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
| `orient`, `breakAway` | Ohne Kampfziel höchstens 0,71 s zuzüglich bis zu 0,105 s Orientierungszeit. Nachsetzen darf diese Phase nur bis 1,08 s nach dem ersten Treffer verlängern. Für direkt getroffene Personen gelten zusätzlich die eigenen Reaktionszeiten aus `MELEE`. |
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

### Schlagfolge auf freier Fläche

Der [Regressionstest](../test/interaction.test.js) startet die Spielfigur bei (0, 0) mit Blick nach −Z und eine vorsichtige Person bei (0, −0,90). Auf die drei Eingaben bei 0, 0,6 und 1,2 s folgen zwei Treffer. Die Person mit 60 HP zieht sich nach dem zweiten Kontakt zurück. Der dritte Schlag aus dem Stand verfehlt sie. Dieses Ergebnis gilt bei 30, 60 und 120 Hz für diese Situation. Im [Vergleich mit dem Mitarbeiter](../test/melee.test.js) bleibt das Kampfziel nach dem erneuten Treffer bestehen. Er stabilisiert sich und kann wieder kontern.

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
