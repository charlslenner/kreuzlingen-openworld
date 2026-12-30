# Selbstständige Tagesabläufe der NPCs

## In den ersten zwei Minuten

Nach dem Intro seitlich vom Eingang der Tamoil stehen bleiben. Das Trottoir, der Durchgang zwischen den Zapfsäulen und die Schiebetür sollten frei sein. Bei einem frischen Spiel kommt Passant **#0** im roten Oberteil vom Trottoir. In den drei Messläufen überschritt der erste Kunde nach **27 bis 28 Sekunden laufender Spielzeit** die Türschwelle. Der Mitarbeiter kommt von seinem Rundgang zurück. Wer seitlich bei der Fensterfront zuschaut, sieht die Bezahlgeste und den Rückweg, ohne den Kassengang zu verstellen.

Im aufgezeichneten Browserlauf erreichte #0 die Backwaren nach 34 s, die Kühlwand nach 41 s und bezahlte nach rund 50 s. Er trank draussen, entsorgte die Verpackung an der mittleren Säule und war nach 91 s wieder auf seiner Route. Der Motorradfahrer stieg nach rund einer Minute ab und ging anschliessend zum Kaffee. Bei weiteren Besuchen ändern sich Weg, Auswahl, Wartezeit und Aufenthaltsdauer. Verkehr, andere Personen, eine versperrte Tür oder ein Ortswechsel können einen Besuch verzögern oder ganz verhindern.

Am Bärenplatz lohnt sich der Blick auf den Fahrplan und die Bänke unter dem Dach. Für einen weiteren Ausschnitt eignen sich das Busdach am Bahnhof, die Terrasse an der Hauptstrasse und die Parkwege am Dreispitz. Neue Ziele werden in der Nähe des Spielgeschehens geplant. Ein voller Planungstag dauert 30 Minuten.

### Debugansicht

- `?npcDebug=1` am Ende der Adresse verfolgt die nächste Person. `?npcDebug=1&npcId=0` hält die Auswahl bei #0. Bei der Einzeldatei die Parameter im Browser direkt hinter `Kreuzlingen.html` anfügen und neu laden.
- #15 eignet sich für den Bärenplatz, #30 für die Dame, #31 für den Dienst im Shop und #32 für den Motorradfahrer. Die ID wählt die Anzeige. Kamera und Personen bleiben an ihrem Ort.
- Grün zeigt den vorgesehenen Fussweg bzw. den aktuellen Teilweg. Gelb markiert das Ziel und die drei Wartepositionen. Die Anzeige nennt Identität, Rolle, Persönlichkeit, beide Vorlieben, Zeitabschnitt, Beschäftigung, nächstes Ziel, verbleibende Sekunden, Bedürfnisse von 0 bis 100, Platz, Rang, Wegpunkte, Störung und Entscheidungsgrund.
- Ohne Parameter erzeugt das Spiel weder das Feld noch die Linien und Punkte. Mit aktivierter Ansicht aktualisiert `src/npcDebug.js` die Daten etwa alle 0,15 Spielsekunden.

## Personen, Profile und Orte

Die aktuelle Spielversion enthält **35 NPCs**. Die 20 Passanten, 12 Verkehrslenker und drei individuellen Figuren bleiben dieselben Instanzen. Die zwei zuletzt ergänzten Lenker haben die Indizes 33 und 34. Massgebend ist `health.personality.index`, nicht die laufende Nummer des Verkehrsautos. Die Spielfigur gehört nicht zu dieser Zählung.

Die erste Stelle eines Kürzels gibt das Hauptprofil an, die zweite eine zusätzliche Vorliebe. Das Gangtempo mischt beide Werte mit einer kleinen individuellen Abweichung. Die bestehende Persönlichkeit beeinflusst unter anderem den Abstand zu anderen Personen und die Reaktion auf Gefahr. Die Alltagsprofile ändern keine Kampfwerte.

| Kürzel | Profil | Grundtempo | Typische Wahl |
| --- | --- | ---: | --- |
| S | Spaziergang | 1,21 m/s | Park, Bank, Schaufenster, gelegentlich umkehren |
| E | Einkauf | 1,45 m/s | Shop, Auslagen, Getränke, Terrasse |
| P | Pendeln | 1,54 m/s | Fahrplan, Handgelenk, Bank, Bus beobachten |
| G | Gemütlich | 1,02 m/s | Kurze Wege, längere Ruhepausen, anlehnen |
| H | Eilig | 1,74 m/s | Kurzer Halt, Zeitdruck, ungeduldige Gesten |
| N | Neugierig | 1,30 m/s | Fassaden, Fahrzeuge und Schaufenster beobachten |
| K | Stammgast | 1,19 m/s | Erfolgreich besuchten Shop oder Sitzort erneut bevorzugen |

Die folgende Zuordnung beschreibt die **möglichen** Ziele der ursprünglichen Routen. Ein Besuch hängt von Laufrichtung, Zeit und Erreichbarkeit ab. Der Abschnitt zu den Langläufen unterscheidet gemessene Besuche von der Auswahl im Wegenetz.

| Personen-ID und Kürzel | Ausgangsbereich und mögliche Tätigkeiten |
| --- | --- |
| 0 EK, 1 PN | Konstanzerstrasse, östlicher Zugang zum Tamoil-Shop, Weiherstrasse, Fachwerkgiebel |
| 2 NE, 3 EG, 4 SG, 5 SN | Zweites Trottoir, westlicher Zugang zum Shop, Bank Weiherstrasse, Fachwerkgiebel |
| 6 GS, 7 KN | Glasvordächer, Giebelfassade und Konstanzerstrasse 38 betrachten |
| 8 NP, 9 PE | Bär + Sohn, vor dem Thai Express warten, Bank am Rebstockplatz |
| 10 HS | Blick zur Konstanzerstrasse, zur Villa und zum Rebstockplatz |
| 11 PK, 12 GS | Bahnhof, Zugang, Blick vom Hausperron Richtung Gleise und drei Bänke unter dem Busdach |
| 13 HN | Park31, Hotel, über den Streifen zum Bahnhofplatz |
| 14 NS | Brunnen am Löwenplatz, Bärenplatz, Baumreihe, Bronzefigur und Parkweg am Dreispitz |
| 15 PG | Zwei Fahrplanpositionen und drei Bankgruppen am Bärenplatz, Parkbänke und Mauerkante am Dreispitz |
| 16 KE | Schaufenster von zubi und Oeler + Beringer, zwei Terrassenbereiche an der Hauptstrasse |
| 17 NH | seitz und Strassenbild an der Löwenstrasse |
| 18 GN, 19 SK | Wintergarten, Hof und Linde an der Unterseestrasse |
| 20 KN, 21 HP, 22 GS, 23 NH, 24 EK, 25 SN, 26 PH, 27 GK, 28 EN, 29 KH, 33 NG, 34 PS | Verkehrslenker, Parkhalt mit Blick zur Geschäftsfront, kurzer Ruhepause und gegebenenfalls Anlehnen oder Sitzen |
| 30 GN | Dame am Preispylon, rauchen, ausruhen und die Umgebung beobachten |
| 31 KE | Mitarbeiter, Kasse, Regalpflege, Vorplatz und Arbeitspause |
| 32 EH | Motorradfahrer zwischen Thai Express und Tamoil, parkieren, einkaufen, trinken und zurückfahren |

Die bisherigen Einschränkungen für Sitzposen bleiben erhalten. Insbesondere meiden die Rucksackvarianten 2 und 7 Sitzen und Anlehnen mit dem Rücken. Persönliche Pflichten gehen vor freien Zielwünschen.

## Architektur und Entscheidungen

`src/interactionNpc.js` koordiniert die Abläufe pro Spielinstanz. `InteractionNpc.state` verknüpft jede vorhandene Gesundheitsinstanz mit genau einem `health.routine`. Dieser Zustand hält Ausgangsort, Route, Tempo, Zufallsfolge, Bedürfnisse, Fristen, Lieblingsort und eine Historie mit maximal sechs Einträgen. Standort und Fahrzeug werden aus der bestehenden Person gelesen. `plan` hält das verbindliche Ziel, `trip` den laufenden Hinweg, Aufenthalt oder Rückweg. Eine kurze Blickpause oder eine Interaktion am Wegrand überschreibt den Plan nicht.

`src/npcRoutineConfig.js` bündelt Profile, Intervalle, Gangarten, Tageszeiten, Shop- und Rollatorwerte. Die bestehenden Grenzen für Plätze und lokale Suchen stehen in `src/interactionConfig.js`. `src/npcRoutine.js` mischt den Startwert mit dem Personenindex. Die einzelnen Folgen für den Alltag verbrauchen keine Zufallszahlen der Verkehrs-KI.

### Zeit und Bedürfnisse

`InteractionNpc.update(dt)` erhält die verstrichene Spielzeit. Die Planungsuhr durchläuft in 1’800 s die Zeit von 6 bis 22 Uhr. Pause und Hintergrundwechsel halten sie an. Die Sonne, das Tageslicht und die reale Uhr am Bärenplatz laufen nach den bisherigen Regeln.

| Ab | Bevorzugte Ziele |
| --- | --- |
| 6 Uhr | Haltestellen, früher Einkauf |
| 9 Uhr | Läden, Schaufenster, Aussicht |
| 12 Uhr | Terrasse, Bank, Shop |
| 14 Uhr | Grünanlage, Auslagen, Einkauf, Gebäude |
| 18 Uhr | Park, Bank und Aussicht näher am Ausgangsbereich |

Alle 0,5 s verändert die Simulation sieben Werte zwischen 0 und 1. Gehen erhöht Erholungsbedarf, Durst und Pausenwunsch. Sitzen baut Müdigkeit ab. Nach längerem Stillstand wächst der Bewegungsdrang. Trinken löscht den Durst. Erfolgreiche Besuche senken Einkaufsinteresse oder Neugier. Zeitdruck wächst zum Ende des Budgets. Das Spiel zeigt diese Werte nur in der Debugansicht. Lebenspunkte und Eigenschaften des Spielers bleiben unabhängig.

### Von der Absicht zur Rückkehr

1. Die erste Entscheidung erfolgt nach 0,18 bis 1,85 s, weitere Versuche im Abstand von 5 bis 11 s. Die Person braucht einen geladenen Ausgangsbereich nahe dem aktiven Spielobjekt. Sie bewertet die Ziele vor sich auf ihrem Weg bis 110 m. Sie rechnet Hinweg, Mindestaufenthalt und Rückweg zum Abzweig gegen ein Zeitbudget von 138 bis 213 s, bei Eiligen 62 bis 112 s.
2. Haupt- und Nebenprofil, Bedürfnisse, Zeitabschnitt, ein bevorzugter Ort und ein kleiner Zufallsanteil erhöhen die Bewertung. Umweg, Andrang, Zeitdruck und Vorsicht senken sie. Es dürfen höchstens zwei gewöhnliche Passanten gleichzeitig den Shop anstreben. Der Motorradfahrer hat zusätzlich seinen festen Ablauf.
3. Am Abzweig prüft die Person beide Wegrichtungen. Der Hauptweg behält seinen Knoten. `src/npcExcursion.js` führt die Person zum Ziel, lässt sie schauen, sitzen oder einkaufen und geht die Verbindung in umgekehrter Reihenfolge zurück. Eine spätere Richtungsänderung eines Spaziergängers erfolgt erst wieder auf dem Trottoir.
4. Vor einer neuen Wahl vergehen 16 bis 35 s. Dasselbe Ziel bleibt 80 bis 145 s gesperrt, der Shop 156 bis 246 s. Auch ein aufgegebener Versuch erhält eine Sperre. Das vermeidet sofortiges Wiederanstellen und wiederholtes Aufstehen und Hinsetzen.

### Phase 1 und Navigation

Der Test zählt **343 feste Objekte oder Gruppen mit 850 Plätzen**. Fahrzeuge, dynamische Wandstellen, die kurze Arbeitspause und die Kassenreihe kommen nur bei Bedarf hinzu. `offer`, `walker`, `pause`, `advance` und `rejoin` nutzen die bisherige räumliche Suche, die Bewegungsphasen und den Rückweg. Ein Sitzwunsch belegt aus der Ferne keinen Platz. Erst am Möbel prüft `Interactions.start` den freien Zugang und startet die Bewegung. `Attractors` verwaltet Reservierung, Ankunft, Frist und Freigabe.

`src/npcNavigation.js` verbindet die zwölf bestehenden Fusswege über 46 Abzweige mit öffentlichen Zielen. Die Distanzen zwischen den Knoten werden einmal berechnet. Die neuen Verbindungen sind lokale Spielwege. Ihre Positionen sind keine amtlichen Vermessungspunkte.

- Zur Tamoil führen Weg 0 ab Knoten 17 und Weg 1 ab Knoten 23 beidseits des parkierten Sportwagens an den Inseln vorbei. Bei x = 0 und z = 4,9 übernimmt die Navigation für die vorhandene Tür. Die Station behält ihre Geometrie.
- Der Bahnhofplatz und der Dreispitz sind über bestehende gelbe Streifen angeschlossen. Am Bärenplatz führen die Wege an den Enden der Haltestelle um die überstrichene Fläche der Bushecks herum. Vor der langen Querung wird auch die kommende Kurve des Linienbusses bis zum nächsten Halt abgetastet.
- Die Vorprüfung untersucht beide Richtungen in höchstens 16 cm grossen Abständen, einschliesslich Höhenwechseln bis 32 cm, Weltgrenze und Kollisionsabdeckung. Unterwegs prüft die Figur die nächsten Schritte, Fahrzeuge und andere Personen. Sie wartet, weicht innerhalb des Weges seitlich aus oder gibt den Hinweg auf. Auf dem Rückweg darf sie nur eine kurze, erneut geprüfte Verbindung im selben Gang verwenden.
- Der Shop hat 68 Wegpunkte. `src/shopAisles.js` probiert zuerst den direkten Weg und verwendet bei Bedarf A*. Feste Verbindungen werden mit höchstens 8,5 cm Abstand geprüft und zwischengespeichert. Bewegliche Hindernisse werden pro Schritt geprüft. Nach 0,58 s Stillstand wird ein Umweg gesucht. Nach 5,6 s kann der Besuch eine Alternative wählen oder abbrechen. Eine von aussen dauerhaft verstellte einzige Tür kann die Rückkehr verzögern. Niemand wird durch die Wand versetzt.

## Einkauf, Dienst und persönliche Abläufe

### Im Shop

`src/npcShopping.js` verwendet die Abmessungen aus `src/shopLayout.js`. Eine Person schaut sich um, nimmt ein Getränk oder lässt sich an der Kasse eine Tasche geben. Die Auswahl umfasst je nach Variante eine oder zwei Stationen an Früchten, Backwaren, Presse, Regalinseln, Kühlwand oder Kaffeemaschine. Durch die seitlichen Ausweichpunkte bei der Kaffeezeile können sich Personen auf dem Weg zur Kühlwand und zur Kasse begegnen.

`src/npcQueue.js` bildet die Reihenfolge ausschliesslich aus den Belegungen im Attractor-System. Die drei befristeten Plätze liegen 96 bis 97 cm auseinander. Ankommende melden sich innerhalb von 43 cm vom Zugang an. Sie reihen sich hinter der letzten reservierten Position ein. Wer nachrückt, reagiert nach 0,4 s und muss die neue Stelle zu Fuss erreichen. Eine Lücke darf niemand überspringen. Handgelenk, Standwechsel und Ungeduld wechseln sich ab. Nach 17 bis 24 s ohne Bedienung kann der Kunde gehen. Wer die Warteschlange verlässt, gibt seinen Platz frei. Mit dem letzten Teilnehmer verschwindet die temporäre Gruppe.

Am ersten Platz müssen Kunde und Mitarbeiter tatsächlich an der Kasse stehen. Während 2,5 s bewegen sich die Hände zu Terminal und Kassendisplay. Eine Zahlung ist eine Geste ohne Geld oder Inventar. Danach geht der Kunde durch den Fenstergang. Wer ein Getränk hat, kann am freien Stehtisch oder draussen trinken. Das vorhandene Abfallfach an der mittleren Säule ist vom 13 cm hohen Inselende zugänglich. Der nächste Besucher wartet, bis der vorige den engen Zugang verlassen hat.

### Individuelle Aufgaben

- **Mitarbeiter.** Er kontrolliert die Auslagen, räumt ein, beobachtet den Vorplatz oder lehnt sich kurz an die Wand. Bei angekündigtem Kundenbedarf merkt er sich die Station des Rundgangs und kehrt zur Kasse zurück. Solange Kunden warten, bleibt er dort. Anschliessend berechnet er den Weg zur gemerkten Station neu.
- **Motorradfahrer.** `src/scooterNpc.js` behält Fahrzeug, Route und Besitzprüfung. Nach dem Parkieren betrachtet er die Maschine und geht durch die Tür. Der erste Aufenthalt im Shop hat 27 bis 30 s Zeitbudget, weitere 15 bis 30 s. Unter 18 s schaut er sich nur um. Bei wenig Zeit trinkt er erst draussen oder bricht den Kauf ab. Die optionale Wandpause entfällt, wenn der Mitarbeiter dort ist oder die Stelle ansteuert. Wurde das Motorrad übernommen, prüft er den Parkplatz und verwendet die bisherigen Such- und Fusswege.
- **Dame.** `src/npc.js` variiert Rauch- und Ruhephasen, Hände, Gewicht und Kopfhaltung. Im Sichtfeld beobachtet sie unter anderem Passanten, Fahrzeuge, Shop, Mitarbeiter und Fahrer. Im Alltag bleibt sie auf dem Rollator am Preispylon. Die bisherigen Flucht- und Rückkehrwege bleiben aktiv.
- **Verkehrslenker.** Bei den vorgesehenen Parkhalten an der Löwenstrasse variieren Umschauen, Blick zur Fassade, kurze Pause und Gang zum Fahrzeug. Die lokale Suche prüft erreichbare Plätze bis 4,75 m und zum Anlehnen nur den eigenen Wagen. Die verbleibende Parkzeit muss Hinweg, Aufenthalt und Rückweg erlauben. Bei einer Übernahme entfällt das Wiedereinsteigen. Die bestehende Logik sucht einen Anschluss als Fussgänger.

### Bewegung und Unterbrechungen

`src/npcActivityPose.js` ergänzt die bestehenden Skelette um Greifen, Tragen, Trinken, Entsorgen, Bedienen, Regalpflege und Wartegesten. Normales, gemütliches, zielgerichtetes, eiliges und vorsichtiges Gehen sowie die ersten Schritte nach einer Pause und das Gehen mit Getränk oder Tasche variieren Pendelbewegung, Schrittlänge und Haltung. Die Schrittphase folgt dem zurückgelegten Weg. `src/npcProps.js` verwendet für Dose, Flasche, Becher und Tasche vier geteilte Geometrien und ein gemeinsames Material. Die Position folgt der tatsächlich berechneten Hand. Beim Abbruch oder Ablegen bleibt kein Gegenstand in der Welt liegen.

Unmittelbare Gefahr, Treffer, Flucht und Bewusstlosigkeit haben Vorrang. Danach folgen Verkehr und Fahrzeugzuordnung, Dienst oder Motorradroute, der gewählte Ausflug und freiwillige Pausen. Ein Hupen lässt das Ziel bestehen. Bei drohendem Kontakt kann die Person einen Platz sofort freigeben und ausweichen. Bei einem direkten Angriff werden Kassenplatz, Handobjekt und laufende Interaktion gelöst. Nach der körperlichen Rückkehr prüft die Person Weg und Verfügbarkeit erneut. Nach mehr als 32 s wird ein Abstecher gewöhnlich abgebrochen oder im Shop auf einen kurzen Besuch verkürzt. Bei 0 HP endet der Plan. Die bisherige Erholung und Rückkehr bleiben zuständig.

Logische Personen und Fortschritt überleben einen Abschnittswechsel. Entfernte Figuren arbeiten mit grösseren Zeitschritten und vereinfachter Darstellung. Eine neue Platzbelegung benötigt geladene Kollisionsdaten. Beim Spielreset werden Besuche und Reservierungen gelöst und die Tageszustände an dieselben Personen gebunden.

## Technische Orientierung und spätere Erweiterungen

Die lokale Referenz `C:\GitHub\reVC\src\peds` wurde nur gelesen. Diese funktionalen Prinzipien waren für die Umsetzung relevant.

| Referenz | Prinzip und Anwendung in Kreuzlingen |
| --- | --- |
| `PedAI.cpp`, `Ped.h` | `SetObjective`, `ProcessObjective`, `RestorePreviousObjective` trennen Ziel, laufende Ausführung und Rückkehr. Hier bleiben Plan und kurzer Arbeitsschritt getrennt. |
| `Ped.cpp`, `PedRoutes.cpp` | `SetWaitState`, `Wait`, `SetWanderPath`, `Seek`, `SeekFollowingPath` und indizierte Punkte dienten als Orientierung für Wartephasen, Annäherung und Wiederanschluss. |
| `PedAttractor.cpp`, `PedAttractor.h` | `CPedAttractor`, `CPedAttractorManager`, `BroadcastArrival` und `BroadcastDeparture` unterscheiden Vormerkung, tatsächliches Eintreffen und Freigabe. Die vorhandenen Verträge aus Phase 1 übernehmen diese Aufgabe. |
| `CivilianPed.cpp`, `Population.cpp`, `PedType.cpp` | Ereignisse unterbrechen Routinen, Eigenschaften bleiben an Personen gebunden. Kreuzlingen hält die Bevölkerung fest und stuft nur die Simulation ab. |
| `Ped.cpp`, `PedIK.cpp` | `SetLookFlag`, `ScanForInterestingStuff`, `LookForInterestingNodes` und begrenzte Blickwinkel dienten als Orientierung für Aufmerksamkeit und Kopfbewegung. |

Die Zeitplanung, Gewichtung der Bedürfnisse, Kartenzugänge, Busvorausschau, Kassenkoordination, Gegenstände und Posen sind eigenständige JavaScript- und Three.js-Arbeit. Es gibt keine Laufzeitabhängigkeit von reVC. Es wurden keine fremden Spielassets übernommen. Die in [Kampf-KI](Kampf-KI.md) beschriebene offene Frage zu MIT-PoU, Namensnennung und allfälligem Nutzungsnachweis bleibt vor einer Veröffentlichung zu klären. Es erfolgte keine Übermittlung an Dritte.

**Seit Phase 3** behält jede Person unter ihrer dauerhaften ID `health.personality.index` ein [persönliches Gedächtnis](NPC-Gedaechtnis.md). `health.memory` beeinflusst unter anderem freiwillige Ziele, Sitzplätze und Aufenthaltsdauer. Für die Zielhistorie, Unterbrechungen und den aktuellen Entscheidungsgrund bleiben `routine.history`, `routine.interrupted` und `routine.reason` zuständig. `record` kennt den Abschlusszeitpunkt und den Erfolg eines Ziels. Die parametrierbare Warteschlange kann später weitere Orte bedienen. Begrüssungen, selbstständiges Busfahren und Ausdauer sind weiterhin spätere Phasen.

## Prüfung und Ergebnisse

### Reproduzieren

```sh
npm test
node scripts/drivingCheck.mjs
node --expose-gc scripts/trafficCheck.mjs 1800 7 923 2006
node --expose-gc scripts/trafficCheck.mjs 1800 7 923 2006 --routines
npm run build
```

Vor `npm run standalone` den Inhalt von `dist/` unter `/kreuzlingen-openworld/` ausliefern und öffnen. Anschliessend die erzeugte Einzeldatei `dist/Kreuzlingen.html` ohne Netzwerk über `file://` prüfen.

**820 von 820 Tests bestanden.** Die vier neuen Testdateien `test/npcRoutine.test.js`, `test/npcNavigation.test.js`, `test/npcShopping.test.js` und `test/npcActivityPose.test.js` enthalten zusammen 35 Prüfungen. Darunter sind ein selbst gewählter Einkauf samt Rückweg sowie zwei versetzt eintreffende Kunden bei 30, 60 und 120 Hz. Weitere Prüfungen betreffen beide Richtungen der Abzweige, Buskurven, Gegenverkehr beim Kaffee, Kasse ohne Mitarbeiter, versperrte Tür, Handkontakte, Fahrzeugübernahme, Angriffe, Bewusstlosigkeit, Entladen von Abschnitten und Reset. Die Fahrprüfung lief ebenfalls bei 30, 60 und 120 Hz durch.

### Langlauf mit zehn Beobachtungsorten

`--routines` wechselt alle 180 s den Standort der Beobachtung. Drei Startwerte mit je 54’000 Schritten bei 30 Hz ergeben 90 Minuten simulierten Alltag. Der Verkehrscheck hält die Kollisionskarte geladen. Echte Abschnittswechsel sind separat im Test und im Browser enthalten.

| Kennzahl für jeweils 1’800 s | 7 | 923 | 2006 | Gesamt |
| --- | ---: | ---: | ---: | ---: |
| Gewählte Hauptziele | 76 | 79 | 75 | 230 |
| Mit Rückkehr abgeschlossen | 58 | 60 | 49 | 167 |
| Aufgegeben | 16 | 15 | 24 | 55 |
| Am Messende noch unterwegs | 2 | 4 | 2 | 8 |
| Shopbesuche einschliesslich Motorradfahrer | 13 | 12 | 10 | 35 |
| Davon beendet / abgebrochen / offen | 13 / 0 / 0 | 10 / 1 / 1 | 10 / 0 / 0 | 33 / 1 / 1 |
| Tatsächliche Bedienungen | 12 | 9 | 8 | 29 |
| Getränke / Entsorgungen | 11 / 11 | 8 / 8 | 6 / 6 | 25 / 25 |
| Erreichte Sitzpausen | 24 | 22 | 17 | 63 |
| Fehlgeschlagene Zugänge draussen / im Shop | 0 / 0 | 0 / 0 | 1 / 0 | 1 / 0 |
| Dauerhafte Blockierungen | 0 | 0 | 0 | 0 |
| Verwaiste Reservierungen | 0 | 0 | 0 | 0 |
| Auffällige Positionssprünge | 0 | 0 | 0 | 0 |
| Personenkontakte / Fahrzeugimpakte | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| Erhaltene NPCs | 35 | 35 | 35 | 35 je Lauf |
| Erste Türquerung in s | 26,8 | 27,4 | 27,0 | |
| Heap am Ende in MiB | 104,24 | 144,05 | 144,86 | |

Ein Hauptziel zählt von der Entscheidung bis zum Wiederanschluss. Der Zähler schliesst Ziele ein, die vor dem Abbiegen wegen Frist, geänderter Richtung oder fehlendem Zugang verfallen. Eine abgebrochene Planung ist daher kein Beleg für einen Fehler der Wegsuche. Die Shopstatistik erfasst die eigenen Besuche ab dem Zugang beim Vorplatz, auch reine Besichtigungen und den Motorradfahrer. Sitzpausen zählen beim Erreichen der Sitzphase. Die Kategorien überschneiden sich.

**Selbstständig erreicht** wurden 21 unterschiedliche Zielbezeichnungen. Dazu gehörten Tamoil, Weiherstrasse, Fachwerkgiebel, Glasvordächer, Rebstockplatz, Villa, Wintergarten, Fahrplan und Haltebereich Bärenplatz, der Brunnen am Löwenplatz, Baumreihe, Parkweg und Mauerkante am Dreispitz, Bahnhof, Bahnhofzugang, Bahnhofplatz, Busdach, Hotel, Terrasse an der Hauptstrasse, Löwenstrasse und seitz. Die übrigen angebotenen Abzweige wurden gesondert auf Begehbarkeit geprüft.

`scripts/routineMonitor.mjs` vergleicht alle 0,1 s die erfassten Fusspositionen und laufenden Reservierungen. Ein Sprung über 1,26 m, mehr als 48 s ohne Fortschritt in derselben Phase, mehr als acht Rückwegversuche oder ein Shopbesuch über 145 s fallen auf. Fahren, der Fahrzeugausstieg, aktive Kampfzustände und der ruhende Dienst ausser Sicht haben eigene Regeln. Eine abgeschlossene Zahlung zählt auch bei unveränderter Position als Fortschritt des Mitarbeiters. Die längste gemessene Phase ohne Fortschritt betrug 33 s.

Bei Startwert 2006 gab #4 den vorübergehend blockierten Zugang zum Fachwerkgiebel auf. Im Langlauf mit Ortswechsel warteten einzelne Verkehrsautos bis 34 s und fuhren selbstständig weiter. In beiden Prüfreihen wurde kein Auto versetzt. Die getrennte reguläre Verkehrsprüfung mit festem Beobachtungsort lief ebenfalls dreimal 1’800 s. Sie ergab 65 Shopbesuche, 48 Bedienungen, 72 Sitzpausen, höchstens 29 s Fahrzeugstillstand und keine registrierten Impakte oder Personenkontakte. Die Stichproben ersetzen keine lückenlose Prüfung jedes Körperteils auf Überschneidungen.

### Bewegungsprüfung im Browser

Die lokale Prüffassung in Edge verwendete das Spiel mit geladenen Modellen, kontrollierten Zeitschritten und mehreren Kamerastandorten. Die Bildserien und Ereignisprotokolle liegen in `.tools/tagesablauf/`, zusätzliche Posen in `.tools/dayPose/`. Für seltene Situationen wurden bestehende Figuren gezielt an der betreffenden Stelle gestartet oder ein Ereignis ausgelöst. Diese Szenen werden getrennt von den freien Langläufen ausgewertet.

| Szene | Beobachtung |
| --- | --- |
| Einkauf ab Spielstart | #0 kam selbstständig vom Trottoir, durchquerte die Tür in beide Richtungen, bezahlte, trank, entsorgte und setzte seinen Weg fort. |
| Zwei Kunden | #0 und #1 kamen versetzt an. Nach der ersten Zahlung rückte die zweite Person vor. Beide bezahlten und entsorgten ihre Getränke. |
| Mitarbeiter | Rundgang an Kühlwand, Regal, Früchten und Vorplatz, Rückweg zur Kasse und Bedienung. |
| Motorradfahrer | Absteigen bei 60,8 s, Kaffee bei 75,9 s, Zahlung bei 86,5 s, Trinken bei 96,6 s, Entsorgung bei 115,2 s und Heimfahrt bei 138,5 s. |
| Bärenplatz | #15 erreichte die gewählte Bank, verfolgte den Linienbus, stand auf und ging weiter. |
| Störung | Eine Hupe unterbrach den Einkauf kurz. Der Kunde setzte den Besuch anschliessend fort. |
| Ortswechsel | Wechsel von der Station zum Bärenplatz und zurück, weiterhin derselbe Besucher und plausibler Fortschritt. |

Die Prüfungen führten unter anderem zu seitlichen Ausweichpunkten an der Kaffeezeile, einer genaueren Lage der Hand am Terminal, einer Vorschau der Buskurve und dem Verzicht auf eine besetzte Wandpause. Acht zusätzliche Kampfszenen umfassten unter anderem zwei Gegner, Rückzug, Zapfsäule, Shop, Aufstehen und die individuellen Figuren. Der Wiedereinstieg des Motorradfahrers nach einer Störung verwendet wieder seine persönliche Zufallsfunktion.

Der Produktionsbuild startete in Chrome 159 mit WebGL 2 unter dem lokalen Pages-Unterpfad. Alle 32 HTTP-Anfragen der beiden Starts blieben unter diesem Pfad. Die anschliessend erzeugte Einzeldatei mit 60’144’446 Bytes startete mit blockiertem Netzwerk und null HTTP-Anfragen. Geprüft wurden jeweils die normale Ansicht, Vorwärtsbewegung, Pause, Fortsetzen und die Debugansicht für #0. Vite meldete die Grössenwarnung für grosse JavaScript-Dateien. Es wurde nichts veröffentlicht.

### Leistung und Grenzen

Die Simulation verteilt Zielentscheidungen, nutzt die vorhandenen räumlichen Zellen sowie vorberechnete Weglängen und behält nur feste Gangverbindungen im Cache. Kassenreihe, Historie und Handobjekte sind begrenzt. Detaillierte Posen verwenden die vorhandenen Sichtbarkeits- und Detailstufen.

Verglichen wurde `node --expose-gc scripts/trafficCheck.mjs 300 7 923 2006` unter Windows mit Node.js 26.15.0. Pro Durchgang liefen drei Startwerte mit je 9’000 Schritten ohne Rendering. Ausgangspunkt war der lokale Projektstand mit Phase 1. Wegen schwankender Laufzeiten wurde der Endstand dreimal gemessen.

| Messung | Startwert 7 | 923 | 2006 | Zeit pro Schritt über alle drei |
| --- | ---: | ---: | ---: | ---: |
| Vorher | 2’450 ms | 2’342 ms | 2’327 ms | 0,264 ms |
| Nachher, Lauf 1 | 3’395 ms | 3’323 ms | 3’104 ms | 0,364 ms |
| Nachher, Lauf 2 | 2’865 ms | 2’839 ms | 2’818 ms | 0,316 ms |
| Nachher, Lauf 3 | 2’861 ms | 2’929 ms | 2’953 ms | 0,324 ms |

Der mittlere der drei Endwerte lag rund **0,060 ms oder 23 %** über dem einmal gemessenen Ausgangswert. Die Messung enthält die komplette Prüfschleife mit Kollisions-, Verkehrs- und Speicherprüfungen. Der Heap nach erzwungener Speicherbereinigung am Messende lag beim gleichen Startwert rund 1,0 bis 1,1 MiB höher. Beim dritten langen Lauf mit Ortswechsel fiel der erste Messpunkt von 183,10 MiB bereits beim nächsten auf 144,77 MiB und endete bei 144,86 MiB. Die Startwerte laufen nacheinander im selben Prozess. Die Werte messen weder Grafikspeicher noch Bildrate.

- Touch, gleichzeitige Eingaben, Abbruch sowie Hinsetzen und Aufstehen wurden im mobilen Browserformat 852 × 393 und 393 × 852 emuliert. Ein echtes iPhone und Safari auf Gerät wurden nicht geprüft. Aus dem Node-Test lässt sich keine Zusage von 60 FPS ableiten.
- Die Wege führen zu geprüften öffentlichen Anschlüssen. Die Personen bewegen sich in ihrem jeweiligen Gebiet. Der Tamoil-Shop ist der durchgehend begehbare Einkaufsinnenraum. Thai Express und andere Geschäftsfronten dienen Passanten als Aussenziele. Private Räume, ungesicherte Gleisquerungen, das Inselperron und ein durchgehender Foyerbesuch am Dreispitz sind von der selbstständigen Zielwahl ausgenommen.
- Die beiden Parkhalte haben keinen angeschlossenen öffentlichen Einkaufsinnenraum. Bei Lenkern hängen Sitzen und Anlehnen von einem freien Platz in Reichweite und der Parkdauer ab. Ein Sitzplatz ist dort nicht garantiert.
- Eine aktiv blockierte einzige Tür oder eine belegte Querung kann die Rückkehr verlängern. Sicherheit geht hier vor der Zeitplanung. Die Kurzzeithistorie gilt innerhalb der laufenden Spielinstanz und wird beim vollständigen Reset gelöscht.
