# Kampf-KI in Kreuzlingen Open World

## Was sich im Spiel ändert

Ein einziger Treffer auf dem Tamoil-Vorplatz kann für einen längeren Kampf reichen. Der Mitarbeiter hebt die Hände, schliesst eine Lücke und kann auch nach einer Unterbrechung wieder angreifen. Weicht die Spielfigur zurück, geht er ihr ein Stück nach. Im gleichen Versuch geht eine ängstliche Person nach dem Erschrecken auf Abstand. Beobachten allein löst keine Gegenwehr aus.

**Ausprobieren.** Die lokale Einzeldatei liegt in `dist/Kreuzlingen.html`. Vor dem Shop auf den Mitarbeiter warten. Auf dem Desktop mit dem ersten Klick die Maus fangen, mit einem weiteren Klick aus kurzer Distanz schlagen. Auf dem Touchscreen die Fausttaste verwenden. Nach dem ersten Konter mit S oder dem Stick zurückgehen. Sobald die Person ausholt, kann ein seitlicher Schritt aus ihrer Bahn führen. Für den Vergleich mit dem Motorradfahrer warten, bis er vollständig abgestiegen ist.

Die Regeln bleiben bei 100 HP pro Person und 20 HP Schaden pro erfolgreichem Kontakt. Die Deckung zeigt die Kampfbereitschaft an. Sie absorbiert keinen Schaden. Wer ausweicht, muss die Trefferbahn tatsächlich verlassen. Die Spielfigur erholt sich am Ort nach 2,5 Sekunden, die NPCs nach rund drei Minuten mit der bisherigen Prüfung des Rückkehrorts.

## Die 35 Personen

Die [Zuordnung](../src/personality.js) richtet sich nach der bestehenden Identität. Die Nummern 0–19 bezeichnen Passanten und 20–31 Lenker. Der Lenker des Audi ist vorsichtig, der des Mercedes selbstbewusst. Sie erhalten die Profilnummern 33 und 34, damit die drei individuellen Personen ihre bisherigen Profile 30–32 behalten. Die sechs persönlichen Werte für Angst, Temperament, Mut, Aggressivität, Reaktionszeit und Durchhaltevermögen stehen am unveränderlichen Profil. Das Spiel benötigt dafür keinen neuen Zufallswert aus dem Verkehr oder den Tagesabläufen.

| Typ | Personen | Erste Reaktion¹ | Radius ab erstem Treffer | Ohne Kontakt | Ohne Sicht |
| --- | ---: | ---: | ---: | ---: | ---: |
| Ängstlich | 8 | 0,18–0,26 s | keine Verfolgung | – | – |
| Vorsichtig, mit Dame am Rollator | 9 | 0,55–0,64 s | 2 m | 2,8 s | 0,72 s |
| Selbstbewusst, mit Tamoil-Mitarbeiter | 13 | 0,43–0,54 s | 6 m | 6 s | 1,45 s |
| Aggressiv, mit Motorradfahrer | 5 | 0,32–0,41 s | 15 m | 12 s | 2,35 s |

¹ Gerundete Wartezeiten der zugeteilten Profile ab erlittenem Treffer. Aufstehen, Hinwenden, Deckung, Annähern und Ausholen kosten zusätzlich Zeit. Der Radius begrenzt die Position der verfolgenden Person. Bis zu einem weiteren Meter Entfernung der Spielfigur bleibt ein Angriff von innerhalb des Radius möglich, sofern die sichtbare Bewegung reicht.

- **Ängstliche Personen** suchen nach der Schreckreaktion einen freien Weg, auch wenn die direkte Fluchtlinie versperrt ist.
- **Vorsichtige Personen** schützen das Gesicht und können je nach Durchhaltevermögen einen oder zwei Angriffe versuchen. Danach weichen sie zurück, beobachten kurz und lösen sich. Ein weiterer Treffer oder eine bedrängte Lage kann die Flucht auslösen.
- **Selbstbewusste Personen** schliessen die Distanz, kombinieren bis zu zwei Angriffe und wechseln zwischen Deckung, Ausweichen und Nachsetzen. Spätestens bei 40 HP ziehen sie sich zurück.
- **Aggressive Personen** können nach einem eigenen Treffer bis zu drei Angriffe kombinieren. Bei 20 HP kämpfen sie unter günstigen Umständen weiter. Mehrere Fehlschläge oder ein versperrter Weg ohne eigenen Erfolg können bei starker Bedrängnis zur Flucht führen.

Die persönlichen Werte bleiben über Sitzwechsel, Entladen, Bewusstlosigkeit, Respawn und Reset erhalten. Die [Konfiguration](../src/config.js) enthält die Grundwerte in `MELEE`, die Trefferregeln in `COMBAT` und die Körperreaktionen in `IMPACT`.

## Ablauf und Herkunft

Technische Grundlage war der bereitgestellte Ordner `C:\GitHub\reVC\src\peds` im lokalen Stand `a26fff4a`. Die folgende Zuordnung trennt die aus dem C++-Ablauf übertragenen Entscheidungen von den Anpassungen an die Three.js-Simulation.

| Lokale Referenz | Verwendeter Ablauf und Umsetzung |
| --- | --- |
| `PedAI.cpp`, `ReactToAttack` und `CivilianPed.cpp` | Eine konkrete Bedrohung löst nach Prüfung eine Entscheidung zwischen Gegenwehr und Flucht aus. In der Referenz steht die eigene Angst dem Wert 100 abzüglich des **Temperaments des Angreifers** gegenüber. Hier schätzt `withdraw` den Druck der Spielfigur aus Treffern und Bewegung. Eigene HP, Mut, Temperament, Durchhaltevermögen, Fehlschläge, Hindernisse und kürzlich erzielte Treffer verändern die Entscheidung. |
| `PedType.cpp` und `PedType.h`, `LoadPedStats` sowie `Ped.cpp`, `SetPedStats` | `m_fear`, `m_temper` und Fähigkeiten gehören zur Person. Die 35 festen Werteprofile und die Eignung für Beinangriffe sind eigene Daten. |
| `Ped.h` sowie `PedAI.cpp`, `SetObjective`, `SetObjectiveTimer`, `ProcessObjective` und `RestorePreviousObjective` | Ein länger lebendes Ziel ist von der laufenden Bewegung getrennt. `Melee.react` bindet den ersten Kontakt an die Person. Weitere Treffer unterbrechen den Einzelangriff und erneuern die Kontaktzeit. Ursprung und Gesamtdauer bleiben erhalten. Die ursprüngliche Alltagssteuerung ruht und kann danach weiterlaufen. |
| `PedAI.cpp`, `KillCharOnFootMelee` und `FindBestCoordsFromNodes`, dazu `Ped.cpp`, `SetSeek`, `Seek`, `SeekFollowingPath` und `TurnBody` | Ziel prüfen, einen erreichbaren Stand suchen, herantreten, begrenzt eindrehen und erst aus passender Entfernung angreifen. Die lokale Wegsuche ersetzt den Knotenplan der Referenz. |
| `PedFight.cpp`, `SetAttack`, `StartFightAttack`, `Fight`, `FinishFightMoveCB` und `EndFight` | Kampfhaltung, einzelne Bewegung, Kontaktphase, Erholung und Verlassen des Kampfes haben verschiedene Endbedingungen. Das Ende eines Angriffs lässt die nächste Lagebeurteilung zu. Die kurzen NPC-Kombinationen sind eine eigene Erweiterung. |
| `PedFight.cpp`, `ChooseAttackAI`, und `Ped.cpp`, `SetAttackTimer` | Fähigkeiten und Distanz bestimmen die engere Auswahl. In der Referenz finden sich unter anderem Schwellen von 0,95 für Knie, 1,4 für Faust und 2 für Tritt. Hier entscheiden die tatsächlich erreichbaren Bahnen. Eine Sperrzeit verhindert den sofortigen nächsten Angriff, auch nach Unterbrechung. |
| `PedFight.cpp`, `FightStrike`, `FightHitPed` und `StartFightDefend` | Die aktive Hand, das Knie oder der Fuss muss im passenden Zeitabschnitt Kontakt haben. Ein Treffer löst einmal Schaden, Ton und eine Reaktion aus. Die bestehende Körperreaktion berücksichtigt die Richtung, Höhe und Stärke. |
| `PlayerPed.cpp`, `UpdateMeleeAttackers`, `FindMeleeAttackPoint`, `GetMeleeAttackCoords` und `RemovePedFromMeleeList` | Sechs mögliche Richtungen, die nächste freie Position und versetzte Angriffszeiten. `Melee` verwaltet dafür eine Menge direkt Getroffener. Jede Person hat eigene Zeiten, Ziele, Wege und eine eigene laufende Bewegung. |
| `Ped.cpp`, `ScanForDelayedResponseThreats`, `CheckThreatValidity`, `SetFlee` und `Flee` | Bedrohung mit Verzögerung prüfen, Sichtverlust tolerieren, Ziel wieder freigeben und eine freie Fluchtrichtung suchen. Das bestehende `attention.js` steuert Zeugen weiterhin getrennt. |
| `PedIK.cpp`, `MoveLimb`, `LookInDirection`, `LookAtPosition` und `RestoreLookAt` | Die Referenz trennt begrenztes Hinwenden, Körperhaltung und Rückkehr. Die Gelenkberechnung ist für die vorhandenen Skelette, Achsen und Körpergrössen in Three.js neu ausgeführt. |

Bei den Abhängigkeiten wurden auch `PedFight.cpp/LoadFightData`, `src/modelinfo/PedModelInfo.cpp` mit `AnimatePedColModelSkinnedWorld` und `src/weapons/WeaponInfo.cpp` geprüft. Die Laufzeitdateien `FISTFITE.DAT`, `PEDSTATS.DAT` und `WEAPON.DAT` lagen im lokalen Referenzbaum nicht vor. Deshalb stammen Attributwerte, Fähigkeitsverteilung, Angriffszeiten, Reichweiten, Posen, Kollisionsflächen und Schadenswerte aus diesem Spiel oder der eigenen Abstimmung. Die C++-Objektverwaltung, RenderWare, Animationsdateien und das dortige Navigationsnetz werden nicht benötigt. Waffen, Angriffe auf am Boden liegende Personen, Polizei und Gruppenaggression gehören nicht zu dieser Umsetzung.

## Umsetzung im Projekt

**Ziel und Bewegung.** Nur ein bestätigter Kontakt in `Combat.testContact` kann ein Kampfziel setzen. `NpcHealth.hit` verarbeitet zuerst den Treffer. Nach der Orientierungszeit entscheidet `Melee.advance`, ob die Person flieht, beobachtet, sich nähert, ausweicht oder ausholt. `COUNTERING` beschreibt eine einzelne Attacke innerhalb der Begegnung. Am Bewegungsende folgt `FIGHTING` mit Erholung. Ein Treffer auf die kämpfende Person kann ihren Angriff unterbrechen. Die frühere Einzelbelegung, das Limit von 54 cm und der erzwungene Übergang in die Flucht nach der Animation sind entfernt.

**Wahrnehmung.** Die Sichtprüfung läuft für beteiligte Personen etwa alle 0,12 Sekunden. Die nächste Entscheidung fällt im Mittel nach 0,17 Sekunden mit individueller Streuung. Die Person erkennt die Bewegung der Spielfigur aus beobachteten Positionen. Bei fehlender Sicht steuert sie nur den letzten bekannten Punkt an. Ein sichtbares Ausholen kann frühestens nach 0,145 Sekunden einen Ausweichversuch auslösen. Richtung, Platz und Bereitschaft müssen passen.

**Bewegung und Rückkehr.** Bei versperrtem Direktweg sucht die Person lokal mit einer gewichteten A*-Suche. Sie prüft höchstens 112 Knoten im 32-cm-Raster und plant frühestens nach 0,38 Sekunden erneut. Jeder tatsächlich zurückgelegte Teilschritt ist höchstens 6,8 cm lang. Höhen, Landesgrenze, Gebäude, Zapfsäulen, Fahrzeuge und freie Standflächen bleiben massgebend. Die Haltung folgt der Blickrichtung, die Schrittphase dem tatsächlich zurückgelegten Weg.

Nach längerem Sichtverlust, Überschreiten der persönlichen Grenzen, anhaltendem Stillstand beim Nachsetzen oder spätestens 20 Sekunden pro Begegnung wird das Ziel freigegeben. Auf den Abbruch folgen 0,86 Sekunden Beruhigung und der überprüfte Rückweg. Bei Flucht sucht die Person bis zu sechs Sekunden eine freie Richtung. Auf dem Rückweg orientiert sie sich an ihren letzten Standorten. Ist der frühere Platz inzwischen dauernd besetzt, kann sie vom letzten freien Punkt aus weitergehen. Die Dame benötigt ihren echten Sitz. Der Rollator bleibt am Pylon.

**Kontakt.** Für Knie, Haken, Geraden und Frontkick gelten die [Messpunkte und Distanzen](Animationen.md#abstand-und-kontakt) des eigenen Modells. Die sechs Faustvarianten bleiben für alle kämpfenden Personen verfügbar. Der Motorradfahrer und dreizehn Passanten und Lenker können auch das Knie und den Frontkick einsetzen. Die Dame und der Mitarbeiter kämpfen mit den Fäusten. Ein freier Angriffsschritt von höchstens 12,6 cm kann eine Lücke schliessen. Die Richtung bleibt ab Beginn fest. Der Kontakt wird von 19 ms vor bis 45 ms nach der grössten Streckung geprüft, einschliesslich der Relativbewegung im aktuellen Zeitschritt. Die Sicht zum Ziel, zum angreifenden Glied und auf Hüfthöhe wird erneut kontrolliert. Auch vorbeilaufende Dritte können den Weg versperren.

**Mehrere Beteiligte.** Zwischen zwei Faustangriffen derselben Person vergehen mindestens 0,6 Sekunden, nach einem Frontkick mindestens 0,74 Sekunden. Persönliche Pausen und Erholung kommen hinzu. Die Gruppe staffelt die Angriffsbeginnzeiten um mindestens 0,55 Sekunden und lässt zwischen Gegentreffern mindestens 0,47 Sekunden frei. Nach zwei raschen Treffern mit mehreren Beteiligten darf der nächste Angriff frühestens nach 0,82 Sekunden beginnen. Bei 0 HP der Spielfigur werden sämtliche Kampfziele freigegeben.

### Geänderte Dateien

| Bereich | Dateien |
| --- | --- |
| Neue Module | [personality.js](../src/personality.js), [melee.js](../src/melee.js), [meleeAttack.js](../src/meleeAttack.js), [meleePath.js](../src/meleePath.js) |
| Regeln und Spielschleife | [config.js](../src/config.js), [combat.js](../src/combat.js), [main.js](../src/main.js) |
| Zuordnung und Alltag | [pedestrians.js](../src/pedestrians.js), [employeeNpc.js](../src/employeeNpc.js), [scooterNpc.js](../src/scooterNpc.js), [npc.js](../src/npc.js) einschliesslich Sitz und Aufstehen |
| Darstellung | [counterPose.js](../src/counterPose.js), [citizenRig.js](../src/citizenRig.js), [citizenModel.js](../src/citizenModel.js), [employeeModel.js](../src/employeeModel.js), [scooterModel.js](../src/scooterModel.js) |
| Verhaltenstests | [melee.test.js](../test/melee.test.js) neu, [combat.test.js](../test/combat.test.js), [counter.test.js](../test/counter.test.js), [employeeNpc.test.js](../test/employeeNpc.test.js), [impact.test.js](../test/impact.test.js), [interaction.test.js](../test/interaction.test.js) |
| Posen und Skeletttests | [citizenRig.test.js](../test/citizenRig.test.js), [counterPose.test.js](../test/counterPose.test.js) |
| Dokumentation | [AGENTS.md](../AGENTS.md), [README.md](../README.md), [ASSET_CREDITS.md](../ASSET_CREDITS.md), [Animationen.md](Animationen.md) und dieser Bericht |

[Die Faustbahnen](../src/strike.js), [Beinbahnen](../src/legStrike.js), [Körperreaktionen](../src/bodyReaction.js) und [Zeugenreaktionen](../src/attention.js) werden direkt weiterverwendet. An der Karte, den Modell- und Tondateien, der Kamerasteuerung, den Eingaben und der Fahrzeugsteuerung gab es keine Änderungen. Die Messprogramme, Protokolle und Bilder liegen nur lokal in `.tools/kampf-ki/`. Sie gehören nicht zum Spiel oder zu den Dateien für Git.

## Prüfergebnisse vor der Erweiterung auf zwölf Verkehrsautos

**Automatisierte Tests.** `npm test` meldete 478 bestandene Tests, keine Fehler und keine übersprungenen Fälle. Die Ausgangsversion hatte 421 bestandene Tests. Die zeitabhängigen Kampfabläufe wurden mit 30, 60 und 120 Simulationsschritten pro Sekunde geprüft. Die Frequenzen bezeichnen keine gemessenen Bildraten eines Telefons.

| Abgedeckte Anforderungen | Prüfungen |
| --- | --- |
| 1–6 | Freie Flucht trotz Hindernis, kurzzeitige Gegenwehr, wiederholte Angriffe, Verfolgung, Fortsetzung nach dem ersten Konter und Wiederaufnahme nach erneutem Treffer |
| 7–9 | Verschiedene Angriffspositionen, zeitlich versetzte Treffer, unbeteiligte Zeugen, Fahrer vor und nach dem Aussteigen, Motorrad und geschützte Spielfigur |
| 10–12 | Wand, Scheibe, hohe und niedrige Karosserie, dazwischentretende Person, Ausweichen beider Seiten, Eintritt erst nach Fensterschluss, Abbruch bei 0 HP |
| 13–15 | Rückweg über die echte Shoptür, Rückkehr zum Sitz und zum Fussweg, Abschnittswechsel, alle 33 Personen nach Respawn und Reset, exakte Verteilung |

Der lokale Belastungstest führte 1’152 Begegnungen in 790’187 Schritten bei den drei Frequenzen durch. Er variierte Blickrichtung und Bewegung für Mitarbeiter, Motorradfahrer und alle 30 Passanten und Lenker. Der Sitzfall der Dame wurde separat geprüft. Alle Begegnungen gaben Ziel, Pose, Nachbarliste und Rückweg wieder frei. Der belegte JavaScript-Heap nach der Speicherbereinigung lag in diesem isolierten Node-Test zwischen 32,3 und 32,7 MiB. Das ist keine Messung des gesamten Browsers.

`node scripts/drivingCheck.mjs` lief erfolgreich. `node --expose-gc scripts/trafficCheck.mjs 1800 7 923 2006` ergab in drei Durchläufen von je 30 simulierten Minuten keine Kollisionen, Personenkontakte oder Fahrzeugversetzungen. In jedem Lauf kamen fünf Shopbesuche zustande. Der längste Halt von 33 Sekunden bei Startwert 923 trat auch im Vergleich mit dem vorherigen Projektstand auf.

### Spiel im Browser

Getestet wurde in Chrome 159 unter Windows mit WebGL 2. Für die Vergleichsaufnahmen wurden Desktop (1120 × 650), emuliertes Querformat (852 × 393) und emuliertes Hochformat (393 × 852) verwendet. Die Bilder und Rohwerte sind lokal in `.tools/kampf-ki/Pruefbericht.html` erreichbar. Die Messungen stammen von drei getrennten Versuchsarten.

1. **Unveränderte Offline-Datei.** Unter `file://` mit abgeschaltetem Browsernetzwerk vom regulären Startpunkt zum Shop gehen und auf den Mitarbeiter warten. Am Desktop wurden W, A und die Maus verwendet, in den beiden emulierten Touchformaten Stick und Fausttaste. Bei den ersten Touchversuchen stand der Mitarbeiter seitlich neben der Schlagrichtung. Die Angriffe gingen vorbei und lösten keine Gegenwehr aus. Für die Wiederholung wurde der Stick kürzer diagonal gehalten. Die Spielregeln blieben unverändert. Nach dem sichtbaren Treffer gab es in den drei erfolgreichen Durchläufen keine weitere Angriffseingabe. Der Mitarbeiter konterte jeweils fünfmal. Die Anzeige verlief über 80, 60, 40 und 20 HP bis zum K. o. und verschwand nach der Erholung wieder. Die Aufnahmen in `spielstart/` enthalten das normale HUD und einen Fehlschlag zum Vergleich. Alle Positionen wurden über die normale Spielsteuerung erreicht.
2. **Echtzeit mit vorbereiteter Ausgangslage.** In der lokalen Entwicklungsversion den Mitarbeiter auf seinem regulären Weg bis zum Vorplatz gehen lassen, die Spielfigur in Schlagdistanz ausrichten und die unveränderte Spielschleife laufen lassen. Mausfang und Klick bzw. Touch auf die Faust lösten den Angriff aus. Mit S legte die Spielfigur beim Rückzug rund 2,58 m zurück, mit dem Touchstick im Querformat 2,69 m. Der Mitarbeiter folgte und blieb kampfbereit. Im Hochformat blieb die Spielfigur am Ort. In allen drei Versuchen stand sie wieder mit 100 HP auf. Der Mitarbeiter kehrte in seinen normalen Zustand zurück. Je sieben Bilder mit HUD und die abgelesenen Werte liegen in `live/`.
3. **Vergleichbare Bildserien.** Für die 17 Situationen wurden vorhandene Personen und bei Bedarf das Motorrad vor dem Versuch positioniert. Der Fahrer war bereits zu Fuss. Bei 60 festen Schritten pro Sekunde wurden Gehbewegungen und einzelne Folgeeingaben vorgegeben. Der erste Angriff erfolgte über Maus oder Touch. Die Entwicklungsansicht hielt den Ausgangszustand für die Aufnahme fest und verwendete zusätzlich zur Spielkamera eine Beobachterkamera. In `serie/` liegen 51 Reihen mit je sechs beschrifteten Bildern und zwei weiteren Aufnahmen der normalen Spielkamera. Ergebnisse je Format waren 18 Treffer der Spielfigur, 43 Gegentreffer und 156 Messungen an Hand, Knie oder Schuh. Alle acht Angriffsvarianten kamen vor. Die Kollisionsproben an den ausgewählten Personen und die WebGL-Prüfung meldeten keine Fehler.

| Beobachtung in den Bildreihen | Ergebnis |
| --- | --- |
| Mitarbeiter vor dem Shop und zwischen den Regalen | Drei Gegentreffer je Ausschnitt. Nach der ersten Bewegung bleiben die Hände oben. Der Mitarbeiter kann seitlich ausweichen, wieder aufschliessen und erneut treffen. |
| Motorradfahrer zu Fuss | Frontkick, Schrittgerade und linke Gerade. Beim Zurückweichen der Spielfigur schliesst er die Distanz. An der Zapfsäule läuft er um die Insel und trifft auf der freien Seite nach rund 4,12 s. |
| Dame am Rollator | Aufstehen, seitliches Übersteigen, Deckung, zwei Gegenangriffe, Rückzug und beim letzten Bild nach 10,4 s wieder am Sitz. Bei zwei versperrten Ausgängen blieb sie im separaten Test sitzen. |
| Vier Passantenprofile | In den gewählten Ausschnitten 0, 1, 3 bzw. 4 Gegentreffer. Der ängstliche Passant entfernt sich, die vorsichtige Person weicht zurück. Selbstbewusste und aggressive Personen schliessen erneut auf. Die Zahlen sind Beobachtungen dieser Versuche. |
| Zwei direkt Getroffene | Beide verlieren je 20 HP und wehren sich aus verschiedenen Richtungen. Gegentreffer bei 0,83, 1,55, 2,55 und 3,12 s. Zwischen dem zweiten und dritten liegt eine Sekunde. |
| Zwischen Auto und Motorrad | Mehrere gültige Kontakte im freien Zwischenraum. Kein gemessenes Eindringen der getesteten Person in die Fahrzeuge. |
| Kniestoss, beide Haken und Ausweichen | Die Seite wechselt sichtbar. Ein zweiter Angriff der Spielfigur geht durch den Seitenschritt des Mitarbeiters ins Leere. Er kontert nach dem erneuten Annähern. |
| Bewusstlosigkeit und Rückkehr | Keine weitere Trefferkette am Boden. Nach der Erholung befindet sich die Spielfigur wieder am Ort des K. o. |

### Korrekturen aus den Prüfungen

- Die Dame wählt jetzt einen freien seitlichen Zugang und hebt die Füsse nacheinander über die Strebe. Für den Rückweg nutzt sie denselben Zugang.
- Die Prüfung auf Hüfthöhe verhindert Angriffe über eine niedrige Motorhaube. Ein kurzer Umweg ist möglich. Eine zu lange Sperre beendet die Verfolgung.
- Ein nachträglich längs über dem Ausgangspunkt parkierter Lieferwagen führte im ersten erweiterten Test bei allen drei Frequenzen zu dauerhaftem Warten. Nach der Korrektur kann die Person am letzten freien Punkt zum Alltag zurückkehren.
- Beim Tritt verschob sich der Standfuss im isolierten Versuch zunächst um 12,7 cm. Das Bein bleibt nun stehen. Die Hüfte gleicht beim Kniestoss die unterschiedlichen Körpergrössen aus, die Fussberechnung berücksichtigt die Skalierung nach der Schuhdrehung. Die vorherigen Abweichungen von bis zu 17,4 mm am Knie und 8,7 mm am Schuh sanken im ruhenden Skeletttest auf unter 1 mm. In den bewegten Browserreihen lag der grösste gemessene Abstand zwischen Modellpunkt und berechneter Bahn bei rund 6 mm. Gemessen wurde am jeweiligen Gelenk oder Kontaktpunkt, nicht an jedem Dreieck der Kleidung.

### Build und Grenzen

`npm run build` wurde zuerst lokal unter `/kreuzlingen-openworld/` geöffnet. Alle vier GLB-Pakete luden aus dem Unterpfad. Danach erzeugte `npm run standalone` die Datei `C:\GitHub\kreuzlingen-openworld\dist\Kreuzlingen.html` mit 44’089’979 Bytes. Beim Öffnen der Einzeldatei waren beide Browserkontexte bereits offline. Jeder lud ausschliesslich die lokale HTML-Datei. Desktop (1280 × 720), Touch, Rotation zwischen Hoch- und Querformat, Schlag, Sprint, Sprung, Pause, Fortsetzen und Reset funktionierten in beiden Ausgaben. Vite wies bei beiden Builds auf JavaScript-Pakete über 500 kB hin.

- **Gerätetest offen.** Die Touchprüfungen sind Chrome-Emulationen. Es gab keinen Test auf einem echten iPhone oder in Safari und keine belastbare Messung von FPS, Ladezeit oder Speicherbedarf auf iOS.
- **Sicht und Wege.** Die nahe Spielkamera kann einzelne Kontakte hinter dem Rücken der Spielfigur verdecken. Deshalb enthalten die Vergleichsbilder zusätzliche Seitenansichten. Bei weiträumigen Sperren oder anhaltendem Sichtverlust wird ein Kampf abgebrochen. Eine versperrte Sitzfläche oder ein blockierter regulärer Weg kann den Alltag bis zur Freigabe verzögern.
- **Abdeckung.** Die Messungen belegen die geprüften Abläufe und Anordnungen. Zufällige Begegnungen mit beliebigem Verkehr oder alle Kombinationen in der gesamten Stadt wurden nicht systematisch durchgespielt.

### Herkunft und offene Lizenzfrage

Die Entscheidungsabläufe wurden auf Basis der bereitgestellten reVC-Dateien als JavaScript für dieses Spiel geschrieben. Es wurden keine C++-Dateien, fremden Modelle, Texturen, Sounds oder Animationsdateien eingebunden. Der Referenzordner blieb unverändert. `git status` zeigte dort keine Änderungen.

Die lokale `LICENSE.md` von reVC nennt «MIT License with Proof-of-Usage Condition (MIT-PoU)» und «Copyright (c) 2020-2026 mrxenginner and the reVC contributors». Sie beschreibt neben dem Lizenzhinweis zusätzliche Vorgaben zu einem Nutzungsnachweis mit Prüfsumme und Namensnennung. Vor einer Veröffentlichung ist zu klären, welche Rechte und Bedingungen für die übertragenen Entscheidungsabläufe gelten und wie ein allfälliger Nachweis zu führen wäre. Es wurden weder Nutzungsdaten übermittelt noch ein externer Eintrag, eine Veröffentlichung oder ein Push vorgenommen.
