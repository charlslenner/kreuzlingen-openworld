# NPC-Sozialverhalten in Phase 4

## Selbst ausprobieren

* **Am Preispylon** sitzt die Dame #30 rechts vom Startblick zum Shop. Geh vor ihren Rollator, lass etwas Platz, schau sie an und drücke **G**. Auf dem Touchscreen erscheint in Reichweite die Handtaste **Grüssen**. Ein erster friedlicher Besuch führt meist zu einem Nicken. Bei grösserem Vertrauen winkt sie zurück. Nach einem Übergriff kann sie den Kopf abwenden.
* **Gegenüber der Tamoil** sind #4 in Grün und #5 in Rot bereits miteinander bekannt. Schau zur Haltestelle Weiherstrasse. Beim geprüften Start erreichten sie die Bank nach rund 20 Spielsekunden, sassen nach 22 Sekunden und wechselten zwischen Gesten und Zuhören. Nach rund 37 Sekunden stand die erste Person auf. Wer die Zugänge blockiert, besetzt oder die beiden erschreckt, verändert diesen Ablauf.
* **Auf Trottoirs, am Bahnhof und bei den Haltestellen** können sich zwei Passanten im Vorbeigehen grüssen und an einem freien Platz weiterreden. Am Bahnhof gibt es Bänke mit weiteren Plätzen. Dort kannst du dich bei freiem Zugang mit **E** oder der bestehenden Interaktionstaste dazusetzen. Einen Platz zu teilen erzwingt keine Freundschaft. Der Verlauf hängt von der Spielzeit, dem Weg der Personen und deinen Beobachtungsorten ab.
* **Im Shop** kannst du #31 auf seinem Rundgang und bei der Arbeit vergleichen. Bei einer Bedienung bleibt es bei einem kurzen Blick oder Nicken. Der Motorradfahrer #32 ist zu Fuss ansprechbar. Beim Fahren bleiben seine Hände am Lenker.
* **Vor dem Fussgängerstreifen** früh und vollständig anhalten. Erst ein wirklich gewährter Vortritt kann nach der Querung zu einer sichtbaren Dankesgeste führen. Lass den Weg frei und bleib für einen Blick zurück sichtbar.

### Bedienung

**G** war frei. Ein Tastendruck oder die Handtaste kann einen Gruss beginnen oder den Gruss einer bekannten Person innerhalb von 3,45 Sekunden erwidern. Weitergehen ist ebenfalls möglich. Der Spieler kann im Stand, beim normalen Gehen bis 3,55 m/s und nach dem vollständigen Hinsetzen grüssen. Die Auswahl reicht bis 6,2 m und bewertet Körper- und Kamerarichtung, Abstand, Bewegung, Erkennung und Blick des Gegenübers. Ein kleiner Bonus für das vorherige Ziel stabilisiert die Auswahl bei einer Kamerabewegung.

Die Taste verschwindet ohne geeignetes Ziel. Während einer Fahrt, beim Ein- oder Aussteigen, Rennen, Springen, Schwimmen, Fallschirmspringen, im Kampf und beim Aufstehen ist der Gruss gesperrt. Die Aktion gibt keinen Schlag in Auftrag. **E**, Mausfang, Kamera und Bewegung bleiben unabhängig. Ein eigener Touch-Pointer erlaubt gleichzeitiges Gehen, Schwenken und Grüssen. Abbruch, Pause und Moduswechsel geben die Eingaben frei.

### Debugansicht

Hänge einen Parameter an die Spieladresse oder direkt an `Kreuzlingen.html` an. Ohne Parameter bleibt die Anzeige aus.

| Parameter | Anzeige |
| --- | --- |
| `?npcDebug=1` | Tagesablauf der nächsten Person, geplante Route und Ziel |
| `?npcDebug=1&npcId=30` | Feste Person, hier die Dame |
| `?npcDebug=1&npcId=30&memory=1` | Spielerbeziehung, Wahrnehmung, Reaktionen und persönliche Erlebnisse |
| `?npcDebug=1&npcId=4&social=1` | Begleitung, gemeinsame Aktivität und Beziehung aus Sicht von #4 |

Die Sozialansicht zeigt ID, Persönlichkeit, Geselligkeit, Zustand, Geste, Gruppenkennung, Mitglieder, Abstand, gemeinsames Ziel, Restzeit der laufenden Phase, vorherige und geplante Tätigkeit. Für ein aktuelles oder zuletzt angetroffenes Gegenüber zeigt sie Stufe, Bekanntheit, Sympathie, Vertrauen, Begegnungen, letzten Gruss und Sperrzeit. «+ Distanz» bedeutet, dass das Paar sich noch voneinander entfernen muss. Ablehnung und Abbruch haben eigene Zeilen. Bei drei Personen beschreibt die Beziehungszeile jeweils ein Gegenüber. Ändere die ID, um die andere Perspektive zu prüfen.

## Aufbau und Verantwortlichkeiten

Der verwendete Spielstand hat bereits **35 NPCs**. #0 bis #19 sind Passanten, #20 bis #29 sowie #33 und #34 Verkehrslenker. Die drei individuellen Personen behalten #30 bis #32. Alle Verweise zeigen auf bestehende Personen. Es gibt keine zusätzlichen Figuren, Fahrzeuge, gesprochenen oder geschriebenen Dialoge.

| Modul | Aufgabe |
| --- | --- |
| [npcEncounters.js](../src/npcEncounters.js), [npcPerception.js](../src/npcPerception.js), [vehicleRecognition.js](../src/vehicleRecognition.js) | Personen und Fahrzeuge im bestehenden Sichtfeld erkennen, Besuch und Vortritt bestätigen |
| [npcMemory.js](../src/npcMemory.js), [npcRelationships.js](../src/npcRelationships.js) | Persönliche Erlebnisse speichern, Kontaktindex pflegen und eine gerichtete Beziehung berechnen |
| [npcSocialRules.js](../src/npcSocialRules.js) | Erreichbarkeit, Zustimmung, Platzbedarf, Zeitbudget, Hände und Spielerziel prüfen |
| [npcSocial.js](../src/npcSocial.js) | Gemeinsame Begegnung beginnen, Antworten und Rollen koordinieren, abbrechen und freigeben |
| [npcCompanions.js](../src/npcCompanions.js) | Gemeinsames Ziel, seitlichen Abstand, Tempo, Warten und getrennte Platzwahl koordinieren |
| [npcSocialEvents.js](../src/npcSocialEvents.js) | Kurze Reaktionen auf beobachtete Vorkommnisse auslösen, Sicht eines Begleiters eigens prüfen |
| [npcGesturePose.js](../src/npcGesturePose.js) | Blick und anatomische Armziele für die verschiedenen vorhandenen Modelle berechnen |
| [npcSocialConfig.js](../src/npcSocialConfig.js), [npcMemoryConfig.js](../src/npcMemoryConfig.js), `COMPANIONS` | Zeiten, Entfernungen, Bewertungsgrenzen, Wahrscheinlichkeiten und Abstände einstellen |

Die [Session](../src/session.js) besitzt genau einen Koordinator. [main.js](../src/main.js) lässt ihn nach der Wahrnehmung arbeiten. Ein Eintrag in `social.active` besitzt eine fortlaufende Kennung, Teilnehmer, eine gemeinsame Uhr, aktuelle Phase und Frist. Die beteiligten `health.social.meeting` und gegebenenfalls `player.social.meeting` zeigen auf denselben Eintrag. Die exklusive Belegung verhindert sich kreuzende Einladungen. Eine kurz eingeblendete Blickreaktion belegt keine zweite Gruppe. Die soziale Zufallsfolge hat einen eigenen Startwert. Pause hält die Spielzeit an. «Zurück zur Tankstelle» und Neuladen löschen Begegnungen, Sperren und persönliche Erlebnisse.

### Was eine Person über andere weiss

Die Grundlage bleibt das [Gedächtnis aus Phase 3](NPC-Gedaechtnis.md). `memory.contact(id)` liefert den letzten Kontakt, `memory.relationship(id)` die heutige Einschätzung. `memory.relation` bleibt der Spielfigur vorbehalten. Pro Person sind höchstens 32 Erlebnisse, 48 Ereigniskennungen und zehn Kontakte möglich. Ein wichtiger Vorfall kann einen Kontakt trotz neuer flüchtiger Sichtungen schützen. #4 und #5 haben als bestehendes Spazierpaar von Anfang an je einen geschützten Eintrag füreinander.

Persönliche Sichtungen schaffen Bekanntheit. Ein erwiderter Gruss oder mindestens 2,5 Sekunden gemeinsamer Aktivität können die Bindung stärken. Eigene Wahrnehmungssicherheit, verbleibende Erinnerungsstärke, Geselligkeit, Hilfsbereitschaft, Geduld, Empfindlichkeit, Nachtragen und Verzeihen bestimmen die Bewertung. Ein eindeutig erkannter gefährlicher Lenker kann Misstrauen wecken. Eine Fahrzeugbeobachtung allein weist niemandem die Schuld zu. Bekanntheit, Vertrautheit, Vertrauen, Sympathie, Unsicherheit, Abneigung, Angst und Ärger sind getrennte Werte. Sie verändern sich mit nachlassender Erinnerung. Die Zähler beziehen sich auf noch erinnerte Begegnungen.

Die positiven Stufen reichen von «Unbekannt» über «Bereits gesehen», «Flüchtig bekannt», «Bekannt», «Sympathisch» und «Vertraut» bis «Befreundet». «Distanziert», «Misstrauisch» und «Abgeneigt» haben Vorrang. Beide Richtungen können voneinander abweichen. Es gibt weder einen stadtweiten Ruf noch eine Weitergabe von Erinnerungen.

Eine Ereigniskennung kombiniert Begegnung und Gegenüber. Pro Richtung und Gegenüber wird höchstens einmal gewertet, auch beim Übergang vom Gruss zum Gespräch und Spaziergang. In einer Dreiergruppe sind das bis zu zwei unterschiedliche Kontakte. Erst eine wahrgenommene Antwort zählt als erwiderter Gruss. Schweigen löst keine Strafe aus. Beim Spieler beschränken die Besuchsregel, 75 Sekunden Abstand zwischen positiven Grusseinträgen und höchstens zehn Vertrauenspunkte aus diesem Ereignistyp die Wirkung. Ein schwerer Angriff wirkt weiter.

### Wie eine Begegnung abläuft

1. Das Personenraster liefert Kandidaten in höchstens 5,8 m Entfernung. Beide müssen sich erkennen können. Sichtstrahlen prüfen Wand, Fahrzeug, Höhe und Blickrichtung. Der Höhenunterschied darf höchstens 1,15 m betragen. Geselligkeit, Zeitdruck, Tätigkeit, Neugier, Hilfsbereitschaft und persönliche Erfahrung beeinflussen Auswahl und Reaktion.
2. Ein kurzer Blick von 0,24 bis 0,45 Sekunden geht dem Gruss eines NPCs voraus. Die Antwort beginnt 0,39 bis 0,65 Sekunden später. Fremde schauen eventuell nur hin. Bekannte nicken oder heben die Hand. Vertraute winken deutlicher. Vorsicht, Ärger oder Angst können zum Abwenden oder zu einer Abwehrgeste führen.
3. Zwei Personen können auf ihren bereits geprüften Wegen einander näherkommen. Einen Halt gibt es nur auf geeigneten freien Flächen. Die typische Distanz liegt zwischen 1,05 und 2,08 m. Ängstliche Personen verlangen 19 cm mehr Mindestabstand. Türen, Fahrbahn, Querungen, wartende Kunden, Busse, Hindernisse, Höhensprünge und weitere Personen begrenzen den Platz. Unterwegs bleibt ein kurzer Gruss auch ohne Gespräch möglich.
4. Bei Zustimmung und verfügbarer Zeit halten die Beteiligten ihre Standpunkte und wenden sich einander zu. Für einen kurzen Austausch gelten 3–8 Sekunden, gewöhnlich 8–20, bei Vertrautheit bis 20–45. Massgebend ist die kürzere verfügbare Zeit. Alle 1,65–2,45 Sekunden wechselt die aktive Rolle. Der Zuhörer reagiert zeitversetzt. Beim Gehen sind die Gesten kleiner und die Wechsel seltener.
5. Bei einem Gespräch oder einer Sitzpause kann eine weitere Person dazukommen. Sie muss mindestens einen Beteiligten gegenseitig kennen. Der andere braucht eigene Sicht und Bereitschaft. Abneigung, ein blockierter Weg oder fehlender Platz für ein Dreieck verhindern den Beitritt. Der Besuch ist auf 4–12 Sekunden und das verbleibende Zeitbudget begrenzt. Die dritte Person kann früher gehen. Die beiden anderen können weiterreden.
6. Beim Abschied folgen eine kleinere Winkbewegung und ein zeitversetztes Nicken. Bekannte mit passendem Weg können auch zusammen weitergehen. Nach der Freigabe gelten 5–11 Sekunden allgemeine Pause und pro Paar 32–67 Sekunden, mit dem Spieler 18 Sekunden. Erst nach einer Trennung um mehr als 8 m ist derselbe Kontakt wieder möglich.

## Gemeinsame Wege und Pausen

[Passanten](../src/pedestrians.js) behalten jeweils Wegpunkt, Körper, Kollisionen, Schritttakt, Geschwindigkeit und [Tagesablauf](NPC-Tagesablaeufe.md). Das ursprüngliche Paar #4 und #5 beginnt bei Sichtkontakt und erreichbarem Ziel einen gemeinsamen Weg. Für weitere Paare braucht es beidseitige Bekanntheit, Sympathie, eine positive Antwort und eine passende Strecke auf demselben Fussweg. Auch bei entgegenkommenden Personen kann ein freier Spaziergänger mit geeignetem Profil und wenig Zeitdruck auf dem gerade begangenen Abschnitt umkehren. Eine geplante Aufgabe hat Vorrang. Für die drei individuellen NPCs und für Verkehrsteilnehmer auf ihren besonderen Routen bleibt es bei Kontakten am Weg.

**Tempo und Engstellen.** Die Gehenden streben seitlich rund 82 cm Abstand an. Der Vorsprung auf dem Fussweg bestimmt die Tempokorrektur. Bei einem Hindernis rücken sie hintereinander mit rund 1,10 m Längsabstand, danach wieder nebeneinander. Die Position wird bei der Bildung eines Paars nie versetzt.

**Trennung durch Verkehr.** Beide beurteilen Vortritt und Querung einzeln. Die vorausgehende Person wartet bei etwa 2,35 m Vorsprung an einem sicheren Ort und schaut zurück. Beim Aufschliessen auf etwa 1,40 m kann sie weitergehen. Auf dem Streifen oder unmittelbar an dessen Ende bleibt der Weg frei. Bei fehlender Sicht zählt nur die zuletzt gesehene Reihenfolge. Nach 12 bis 19 Sekunden ohne ausreichende Annäherung oder 18 Sekunden ohne Sicht endet die Begleitung. Eine sichtbar aufschliessende Person bekommt Zeit für die restliche Querung.

**Zielwahl.** Die Suche nutzt die vorhandenen Abzweigungen, die vergangenen Besuche, freien Plätze, Bedürfnisse, Präferenzen, örtliche Risiken und beide Fristen. Mögliche Ziele sind Bänke, Mauerkanten, eine Terrasse, Schaufenster, Fahrplan, Brunnen, Parkweg oder der Tamoil-Shop. Zum Beobachten halten die Personen an getrennten Punkten. Beim Einkauf gehen beide selbst durch die Tür, benutzen einzeln die Warteschlange und können erst draussen aufeinander warten. Bei einem längeren Einkauf endet die Begleitung. Die Kasse und der Weg des Motorradfahrers bleiben frei.

**Plätze.** Die [interaktiven Orte](Interaktive-Orte.md) bleiben Eigentümer der Reservierungen. Beide Zugänge werden vom realen Standort geprüft. Für eine gemeinsame Sitzpause wählt das System zwei benachbarte Plätze am selben Möbel, deren Zugänge beide erreichbar sind. Scheitert die zweite Belegung, wird die erste zurückgenommen. Jeder Gast hat einen eigenen Anmarsch, eine eigene Sitzbewegung und eine eigene Rückkehr. Der zweite beginnt 0,43 Sekunden später. Die Pause dauert im Regelfall 11–17 Sekunden mit einem Versatz von 1,07 Sekunden und den Grenzen des jeweiligen Platzes. An einer einzelnen Mauerkante kann die zweite Person mit genügend Abstand danebenstehen. Weitere freie Plätze bleiben für andere verfügbar.

Ein Paar, das an einer Haltestelle auf einer Bank ausruht, darf bei einer Busankunft sitzen bleiben. Für Pendler gilt weiterhin die Anschlussregel. Die Prüfung auf ein gefährlich nahes Fahrzeug läuft in beiden Fällen. NPCs steigen in dieser Phase noch in keinen Bus ein.

**Unterbrechung.** Gefahr, Sturz, Kampf, Flucht, Verkehrsbeobachtung, Fahrzeugwechsel, verbindliche Arbeit und Gegenstandsbenutzung haben Vorrang. Bei einem Ausweichschritt oder Schlag endet eine freiwillige Unterhaltung sofort. Nach einer Hupe, verlorenem Sichtkontakt, einem neuen Kunden an der Kasse, einem blockierten Weg oder beim Entladen des Abschnitts werden die Beteiligten freigegeben. Bei einer kurzen Trennung auf dem Spaziergang gilt die oben beschriebene Wartefrist. Ein Gast kann eine Dreiergruppe einzeln verlassen. Beim Ausfall eines Hauptpartners endet die ganze Begegnung. Die Tagesroutine verwaltet das Aufstehen, den Rückweg, die Weiterfahrt oder die Wahl der nächsten Beschäftigung.

## Gesten und individuelle Reaktionen

Die vorhandenen Körpermodelle erhalten pro Bild ein zeitlich begrenztes Ziel mit Blickpunkt, Hand, Bewegungsphase, Stärke sowie Geh- und Sitzstatus. Die Kopfwendung nimmt beim Vorbeigehen ab. Hals, Schultergürtel und Rumpf teilen sich die Drehung. Die Armbewegung verwendet ein Ziel relativ zur Schulter, eine Richtung der Finger und eine Handflächennormale. Die Nahmodelle richten Oberarm, Unterarm und Hand über die Gelenke aus. Ein enger Sitzabstand verkürzt die Bewegung. Die Füsse, das Hinsetzen, Aufstehen und Tragen eines Gegenstands bleiben bei der ursprünglichen Animation. Die einfacheren Modelle nutzen dieselben Zeitphasen.

| Interner Name | Sichtbare Bewegung |
| --- | --- |
| `look`, `away` | Hinschauen, nach oben oder über die Schulter blicken, Blick abwenden |
| `nod`, `shake` | Kurzes zustimmendes Nicken oder Kopfschütteln |
| `raise`, `wave`, `bye` | Eine Hand heben, zweimal winken, kleineres Abschiedswinken mit Kopfnicken |
| `thanks` | Hand zum Dank anheben, Kopf und Oberkörper leicht neigen |
| `open`, `palms` | Mit offener Hand erklären oder die Handflächen nach oben drehen |
| `shrug`, `both` | Schultern zucken oder kurz beide Hände heben |
| `point` | Auf ein Ziel zeigen, bei weniger als 1,18 m mit offener Hand andeuten |
| `fold`, `hip` | Arme verschränken oder eine Hand an die Hüfte legen |
| `shift`, `lean` | Gewicht verlagern oder sich interessiert vorbeugen |
| `warn`, `refuse`, `angry` | Warnen, mit der Hand abwehren oder verärgert die Arme heben |

Wände und andere Körper begrenzen den Armraum. Ein getragener Gegenstand lässt den anderen Arm frei. Bei besetzten Händen kann ein Nicken oder Kopfschütteln die Armbewegung ersetzen. Auf den Gesichtern gibt es keine neue Mimik. Haltung, Blick und Bewegungsumfang vermitteln die Reaktion.

* **Dame #30** behält Rollator, Zigarette links, Rauch und Schild. Sie kann im Sitzen grüssen, zuhören oder mit der rechten Hand winken. Bei Gefahr übernimmt weiterhin die Flucht mit anschliessender Rückkehr.
* **Mitarbeiter #31** kann auf seinem Rundgang grüssen, während einer Bedienung kurz nicken und nach dem Bezahlen einen sichtbaren Kunden verabschieden. Ein wartender Kunde oder eine angeforderte Rückkehr an die Kasse beendet den freiwilligen Halt.
* **Motorradfahrer #32** behält Einkauf, Rückweg und Motorrad. Ein ansprechbarer Fahrer mit Helm benutzt den Kopf. Auf- und Absteigen sowie die Fahrt sperren freie Grussbewegungen.
* **Verkehrslenker** behalten dieselbe Identität beim Parkhalt und zu Fuss. Im stehenden Wagen sind ein Blick und ein kurzes Nicken zu einer bekannten Person möglich. Lenken, Anfahren und Aussteigen haben Vorrang.

### Verkehr und besondere Ereignisse

Das bestätigte Vortrittsereignis aus Phase 3 kann eine Dankesgeste auslösen, sobald die Querung sicher beendet ist. Die Geste erzeugt keinen zweiten Bonus. Auch wer einen engen Durchgang freigibt, kann einen Dank erhalten. Die Feststellung berücksichtigt, ob die wartende Person tatsächlich vorbeikommt. Einmaliges Hupen, wiederholtes Hupen, Beinaheunfall, Unfall, beobachteter Angriff, Sturz, Anstarren und Bedrängen können unterschiedliche Blicke, Warnungen, Abwehr oder Ärger auslösen. Die bestehende Ausweich-, Zeugen- und Kampfsteuerung entscheidet über die Bewegung.

Bei Sicht auf Mustang Foxbody, Huracán Performante, Sportmotorrad und V-Rod können neugierige Passanten hinschauen oder auf ein langsames beziehungsweise parkiertes Fahrzeug zeigen. Die Prüfung gilt bis 15 m und 21 m/s. Für den fliegenden MH-6M gilt ein eigener Sichttest mit höchstens 30 m Abstand, 23 m Höhe und 35 m/s Geschwindigkeit. Beim gemeinsamen Gehen kann die zweite Person mit kleiner Verzögerung ebenfalls schauen. Jede Person muss das Ziel selbst sehen können. Der Hinweis überträgt weder eine Fahreridentität noch eine Gefahrenerinnerung. Fristen verhindern ständige Wiederholung.

## Herkunft und Erweiterung

Im lokalen Ordner `reVC/src/peds` wurden die Abläufe in `Ped.cpp`, `Ped.h`, `PedAI.cpp`, `PedChat.cpp`, `PedIK.cpp`, `PedType.cpp/.h`, `CivilianPed.cpp`, `PlayerPed.cpp`, `Population.cpp` und `PedAttractor.cpp` als funktionale Orientierung gelesen. Die Zuordnung zur Arbeit in Kreuzlingen ist folgende.

| Funktionale Referenz | Eigenständige Umsetzung |
| --- | --- |
| `WillChat`, `SetChat`, `Chat`, `ClearChat` und zeitlich begrenzte Reaktionen | Eigene Zustimmungsregeln, ein gemeinsamer Zustand, wechselnde Rollen und persönliches Gedächtnis |
| Sichtprüfungen, Blickflags, Timer, Kopfwendung und Körperdrehung | Bestehende Sichtstrahlen der Stadt, angepasste Augenhöhe, freie Hand und zeitlich versetzte Körperposen |
| `PlaceCouple`, Anführer, Formation und Folgeaufgabe | Zwei bereits vorhandene Personen passen Tempo und Abstand an, mit eigenständigen Verkehrsentscheidungen |
| Zielwechsel, Warten und Rückkehr zur vorherigen Aufgabe | Eigene Fristen und bestehende Tagesabläufe mit sicheren Abzweigungen, Laden und Sitzreservierung |
| Nahbereich des Spielers, Zivilpersonen, Bedrohung, Attractors | Stabile Auswahl für G und Touch, individuelle Risiken und gemeinsam benutzbare Orte |

Der Referenzordner blieb unverändert. Für Phase 4 wurden die JavaScript-Logik und die Bewegungen im Projekt entwickelt. Es wurden keine fremden Spielassets oder C++-Dateien eingebunden. Die in [Kampf-KI](Kampf-KI.md#herkunft-und-offene-lizenzfrage) beschriebene Frage der Rechte und der Bedingungen der lokalen MIT-PoU-Lizenz bleibt vor einer Veröffentlichung zu klären. Es gab keinen Upload oder Push.

**Phase 5.** Die Eintritts- und Abbruchprüfung `canGreet(session)` kann einen künftigen Sprung zur Seite, eine Rolle oder Ducken sperren. Der nächste Aktualisierungsschritt löst die gemeinsame Begegnung über `unavailable` und `finish`. Die Körpersteuerung kann `player.socialPose` bereits im ersten Bewegungsbild auslassen. Die Handbelegung und die Eingabe für G bleiben getrennt. Solche Bewegungen, NPC-Busfahrten, weitere allgemeine Leerlaufvarianten und Fitness gehören zu späteren Phasen.

## Prüfungen und Messungen

### Automatisierte Prüfungen

* `npm test` bestand mit **957 von 957** Tests. Die neuen Prüfungen umfassen einseitige Bekanntheit, Abschwächung, begrenzte positive Wirkung, Hände, Blick, Sichtschutz durch Wände und Fahrzeuge, Etagen, Tagesarbeit, gleichzeitige Bewerber, Gesten, Detailwechsel, Gefahr, Pause, Reset und das Entladen von Abschnitten.
* Bei 30, 60 und 120 Hz wurden unter anderem Spielergruss und Antwort, ein ignorierter Gruss, Rollenwechsel, Ein- und Austritt des dritten Gasts, gemeinsames Gehen, zwei Sitzplätze und die Rückkehr geprüft. Die Sitzpause beginnt im entsprechenden Versuch bei 22,2 ± 0,4 Sekunden.
* `node scripts/drivingCheck.mjs` bestand mit den Fahr-, Gegenlenk-, Rückwärts-, Drift- und Kameraprüfungen.
* Die seltenen Fälle lassen sich mit `node --test test/npcSocial.test.js test/npcCompanions.test.js test/npcRelationships.test.js test/npcSocialEvents.test.js test/npcGesturePose.test.js` wiederholen. Die Tests verwenden lokale Anfangszustände. Sie verändern keine Spielstände und aktivieren keine besonderen Funktionen in der normalen Ausgabe.

### Zwölf Stadtrundgänge

Die folgende Befehlsfolge simuliert pro Variante drei Mal 1’800 Sekunden. Bei 30 Hz sind das je 54’000 Schritte und insgesamt sechs simulierte Stunden.

```sh
node --expose-gc scripts/trafficCheck.mjs 1800 7 923 2006
node --expose-gc scripts/trafficCheck.mjs 1800 7 923 2006 --routines
node --expose-gc scripts/trafficCheck.mjs 1800 7 923 2006 --encounters
node --expose-gc scripts/trafficCheck.mjs 1800 7 923 2006 --social
```

| Ergebnis je Variante | 7 | 923 | 2006 |
| --- | ---: | ---: | ---: |
| Verkehr, längster gemessener Halt in s | 53 | 22 | 22 |
| Tagesabläufe, bediente Kunden | 13 | 10 | 10 |
| Gezielte Ereignisse, bediente Kunden | 12 | 11 | 10 |
| Gezielte Ereignisse, wiederaufgenommene Aufgaben nach Störung | 1 | 1 | 1 |
| Sozialverhalten, bediente Kunden | 9 | 11 | 8 |
| Sozialverhalten, längster gemessener Stillstand einer Person in s | 33 | 33 | 31 |

Der Verkehrsvergleich ergab keine Fahrzeugversetzungen. Die Tagesabläufe bestanden die Prüfungen auf blockierte Personen, Positionssprünge und verwaiste Reservierungen. Die Ereignisprüfung meldete keine falsche Fahrerzuordnung. Während der Entwicklung wurden ein bereits passierter Wegpunkt bei Gegenverkehr und die uneinheitlichen Durchgangsabstände zwischen Kasse und Motorradfahrer korrigiert. Beide Fälle sind durch eigene Tests abgedeckt.

Im Modus `--social` wechseln die Beobachtungsorte. [socialMonitor.mjs](../scripts/socialMonitor.mjs) setzt dabei keine Paare zusammen. Die Zahlen enthalten nur Entscheidungen im jeweiligen aktiven Umkreis.

| Beobachtung nach 30 Minuten | 7 | 923 | 2006 |
| --- | ---: | ---: | ---: |
| Begonnene Begrüssungen | 13 | 14 | 15 |
| Wahrgenommene freundliche Antworten | 8 | 11 | 9 |
| Gespräche nach einem Gruss | 0 | 4 | 0 |
| Gemeinsame Spaziergänge einschliesslich des Startpaars | 1 | 2 | 2 |
| Davon nach einer Begrüssung | 0 | 1 | 1 |
| Gemeinsame Sitzpausen | 1 | 1 | 1 |
| Davon mit mindestens drei Sekunden Gespräch im Sitzen | 1 | 1 | 1 |
| Neue Bekanntschaften aus Sicht des ersten Partners | 6 | 7 | 7 |
| Spontane Dreiergruppen | 0 | 0 | 0 |
| Regulär beendet | 9 | 13 | 13 |
| Unterbrochen | 5 | 2 | 3 |
| Bestätigte Rückkehr einzelner Personen | 27 | 29 | 30 |
| Am Messende noch zu bestätigende Rückkehr | 0 | 1 | 0 |
| Aktive Begegnungen am Ende | 0 | 0 | 0 |
| Verwaiste Begegnungen, falsche Gruppen, blockierte Personen, verwaiste Plätze | 0 | 0 | 0 |
| Heap nach Speicherbereinigung in MiB | 105,03–106,29 | 145,92–146,43 | 146,94–147,20 |
| Zeit im Koordinator je Simulationsschritt in ms | 0,041 | 0,026 | 0,012 |

Gespräch, Spaziergang und Sitzpause können zur selben Begegnung gehören. Gezählt werden Übergänge. Ein neuer Kontakt liegt vor, wenn die erste Person das Gegenüber nach der Begegnung als bekannt einstuft. Eine Rückkehr zählt erst, wenn dieselbe Tagesroutine wieder sichtbar arbeitet oder die Person wieder vorankommt. Bei 923 hatte #1 die Begegnung erst 0,5 Sekunden vor Messende verlassen. Ein Kontrolllauf mit `1830 923 --social` bestätigte die 30. Rückkehr, ohne eine weitere Begegnung zu starten.

### Aufwand und Bildfolge

Die Partnersuche nutzt das vorhandene Personenraster. Sie läuft gestaffelt etwa alle 0,36 Sekunden pro Person innerhalb von 38 m um das aktive Objekt. Das Spielerziel wird alle 0,105 Sekunden und bei einer Eingabe geprüft, die Sicht aktiver Teilnehmer alle 0,115 Sekunden. Entfernte Personen suchen seltener und beginnen dort keine neuen Begegnungen. Sind beide weiter entfernt, endet die Koordination nach zwei Sekunden. Die normale Fernsimulation bleibt zuständig. Gesten nutzen die bestehenden Detailstufen, gemeinsame Arbeitspuffer und zeitabhängige Gelenkziele. Sichtbare Bewegungen laufen auch bei ruhender Kamera weiter.

Der zeitliche Anteil in der Tabelle misst nur `social.update` im Node-Prozess. Wahrnehmung, Tagesabläufe, Wegsuche ausserhalb des Koordinators und Zeichnen kommen hinzu. Der Heap umfasst die Simulation mit Kartendaten. Sinnvoll ist der Verlauf innerhalb desselben Laufs, da der Prozess Daten zwischen den Startwerten behält.

Vergleich im lokalen Chrome mit Intel Arc, 852 × 393 CSS-Pixeln und Pixeldichte 1. Für den Ausgangsstand lieferte der lokale Entwicklungsserver die bisherigen Quellen aus Git. Pro Stand wurden drei Starts mit je 15 Aufwärmbildern und zwei Messreihen zu je 45 Bildern an der Station verglichen. Die Simulationszeit stieg pro Bild um 1/30 Sekunde. Die Messung erfolgte vor der letzten Anpassung der Gesprächsdauer und Sitzpause.

| Mittel der sechs Messreihen | Ausgangsstand | Phase 4 |
| --- | ---: | ---: |
| Bilder pro Sekunde | 50,25 | 51,63 |
| Hauptthread pro Spielschritt in ms | 8,40 | 8,78 |
| JavaScript-Heap nach Speicherbereinigung in MiB, rund | 185,2 | 186,0 |
| Zeichenaufrufe im Vergleichsbild | 135 | 135 |

Die Bildraten schwankten vorab zwischen 33 und 62 und danach zwischen 34 und 57 Bildern pro Sekunde. Die kleine Differenz der Mittelwerte lässt keine belastbare Aussage zu einem Geschwindigkeitsgewinn zu. Die gemessene Zeit auf dem Hauptthread schliesst Wartezeit ein und ist keine isolierte CPU-Messung. Ein Nachweis für dauerhafte 60 FPS auf einem iPhone steht aus.

### Visuelle Kontrolle im Browser

Die Bildserien und Messprotokolle liegen lokal unter `.tools/phase4/`. Für seltene Abläufe wurden in einem lokalen Testlauf Startpunkte, Beziehungen, Sichtbedingungen oder Fahrzeuge gezielt vorbereitet. Die Kamera konnte dabei denselben Ablauf von vorn, hinten und seitlich zeigen. Der Produktionsbuild enthält diese Teststeuerung nicht. Der normale Spaziergang zur Weiherstrasse wurde ohne Versetzen der Beteiligten aufgenommen.

| Szene | Beobachtung und lokale Bildserie |
| --- | --- |
| 1 · Dame | G führte beim ersten Besuch zu einem Nicken, bei Vertrautheit zum Winken rechts und nach einer schlechten Erfahrung zur Abwehr. Die Zigarette blieb links. `lady.jpg`, `friend.jpg`, `wary.jpg` |
| 2 · Mitarbeiter | Auf dem Rundgang war eine Armbewegung möglich. An der Kasse blieb die Arbeit vorrangig. `staff.jpg`, `desk.jpg` |
| 3 · Gespräch und Gast | Mit vorbereiteter Bekanntheit von #6, #8 und #9 waren Blickwechsel, Begrüssung, Zuhören, spätere Teilnahme, Abschied und freigegebene Aufgaben zu sehen. `talk.jpg`, `group.jpg` |
| 4 · Spaziergang | Das Startpaar ging mit eigenen Schritten. Im Engpass wechselte der Abstand von etwa 0,82 über 1,35 zurück auf 0,82 m. `walk/normal.jpg`, `walk/walk.jpg` |
| 5 · Querung | Die erste Person wartete auf dem Trottoir und die zweite schloss nach der Querung auf. Bei anhaltender Trennung endete die Begleitung. `walk/cross.jpg`, `walk/apart.jpg` |
| 6 · Sitzpause | An der Weiherstrasse sassen beide noch bei 32,8 s. Bei 36,7 s stand eine Person auf, die andere sass noch. Am Bahnhof blieben zwei NPC-Reservierungen und der freie dritte Platz für die Spielfigur getrennt. `walk/normal.jpg`, `walk/bench.jpg` |
| 7 · Vortritt | #0 erhielt einmal Vortritt beim Mustang. Die Dankesgeste folgte nach der sicheren Querung. `events/cross.jpg` |
| 8 · Besondere Fahrzeuge | #4 zeigte auf den parkierten Huracán, #5 schaute nach eigener Sichtprüfung hin. Der tiefe MH-6M löste einen Blick nach oben aus. `events/car.jpg`, `events/heli.jpg` |
| 9 · Unterbrechung | Ein gezielter Treffer beendete das laufende Gespräch. Die Personen reagierten einzeln. Die Rückkehr nach Störungen wurde zusätzlich in der Simulation geprüft. `attack.jpg` |
| 10 · Touch | Gehen, Schwenken und Handtaste mit drei Fingern, Abbruch, Grüssen im Sitzen, Aufstehen, Rennen, Sprung, Schlag und Pause wurden in vier emulierten Formaten geprüft. `touch/` |

Weitere Modellreihen unter `touch/pose-*` zeigen Schulter, Ellenbogen, Handflächen, Beinstellung und Blick im Verlauf der Gesten. Bei sehr enger Nachbarschaft wird die Zeigebewegung verkürzt. Im Hochformat kann die Spielfigur aus einzelnen Kamerawinkeln einen Sitznachbarn verdecken. Für schmale Displays wurde die Anordnung der Touchflächen angepasst.

### Ausgaben und Grenzen

1. `npm run build` erzeugte die statische Ausgabe. Der lokal unter `/kreuzlingen-openworld/` geöffnete Build lud Modelle und Decoder unter dem Unterpfad. Vite meldet weiterhin grosse JavaScript-Pakete.
2. Anschliessend erzeugte `npm run standalone` die direkt spielbare `dist/Kreuzlingen.html`. Das Netzwerk wurde vor dem Öffnen der lokalen Datei abgeschaltet. Jeder Start lud nur das HTML-Dokument. Die Aufrufe der Debugansichten öffneten dieselbe Datei mit den entsprechenden Parametern.
3. Edge und Chrome 159 unter Windows zeigten in der Freigabeprüfung keine Seiten- oder WebGL-Fehler. Geprüft wurden Start, Pause, Reset, Bewegung, Kampf, Drehung und die Gedächtnis- und Sozialansichten in 1280 × 720, 852 × 393 und 393 × 852. Weitere Touchversuche liefen in 568 × 320 und 320 × 568. Es handelt sich um Browseremulation. Ein echtes iPhone und Safari wurden nicht geprüft.

Die Bevölkerung bleibt dünn verteilt. Gespräche nach dem Gruss traten in einem der drei langen Sozialläufe auf. In allen drei kam es am Start zur Unterhaltung auf der Bank. Dreiergruppen waren nur in vorbereiteten Situationen zu sehen. Das Spiel plant dafür keine künstlichen Zusammentreffen. Gemeinsame Wege bleiben an passende Fusswegrouten gebunden. Die Spielfigur kann grüssen, antworten, vorbeigehen und freie Plätze benutzen. Die Wahl eines Spazierpartners und einer längeren Unterhaltung erfolgt durch die NPCs. Die Erinnerungen gelten für die laufende Partie.
