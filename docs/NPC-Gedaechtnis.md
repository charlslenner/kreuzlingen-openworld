# Persönliches NPC-Gedächtnis · Phase 3

## Im Spiel ausprobieren

Starte eine neue Partie. Hänge in der Adresszeile `?npcDebug=1&npcId=30&memory=1` an die Spieladresse oder direkt an `Kreuzlingen.html` an. Ohne feste ID folgt die Ansicht der nächsten Person. `?npcDebug=1` allein zeigt weiterhin den [Tagesablauf](NPC-Tagesablaeufe.md). Im normalen Spiel gibt es keine Beziehungsanzeige.

1. **Am Pylon** geh langsam im Blickfeld der Dame vorbei. Halte etwas Abstand, gehe mehrere Meter weiter und bleibe für mindestens sechs Spielsekunden ausser Sicht. Erst wenn der Besuch abgeschlossen ist, kann Vertrauen entstehen.
2. **Beim Wiederkommen** gehe von vorn mehrmals für etwa eine Sekunde gegen sie. Tritt dazwischen für etwa eine Sekunde zurück. Entferne dich erneut. Beim nächsten Besuch beobachtet sie dich länger und hält kurz mit dem Rauchen inne. Wiederhole anschliessend den ruhigen Besuch mit jeweils mindestens 20 Sekunden Abstand.
3. **Beim Shop** wähle `npcId=31`. Vergleiche einen ruhigen Besuch und wiederholtes Bedrängen. Wer an der Reihe ist, wird weiterhin bedient. Der erste Kunde trägt die ID 0, die Person an der Bank am Bärenplatz die 15 und der Motorradfahrer die 32.
4. **Am Fussgängerstreifen** lass eine wartende Person deinen Wagen bei der Annäherung sehen. Halte einige Meter vor dem Streifen an und warte, bis sie deine Spur verlassen hat. Vergleiche ihre Einträge mit einer knappen Vorbeifahrt. Der Wagen kann ihr bekannt sein, obwohl sie deinen Charakter zu Fuss noch nie erkannt hat.

Die Ansicht zeigt Rolle, Charakter, Alltagsprofil, laufende Tätigkeit, acht Werte, Einschätzung, Sicht und Erkennungssicherheit, den letzten erkannten Punkt der Spielfigur in Szenenmetern, Fahrzeuge mit Risiko, Reaktionsgrund und Zahl der Einträge. Die neuesten vier Ereignisse zeigen Alter, Art, Quelle und Reststärke, gegebenenfalls Fahrzeug und Lenker. Ein Fragezeichen steht für einen unbekannten Lenker. Bei weniger als 510 Pixeln Höhe bleiben drei Alltagszeilen und zwei Ereignisse sichtbar. Sichtlinien sind intern geprüft. Die eingeblendeten Linien und Punkte zeigen weiterhin Wege und Wartepositionen.

## Identität und Zuständigkeiten

Die 35 vorhandenen Personen behalten ihre ID aus `health.personality.index`. Die Nummern 0–19 gehören den Passanten, 20–29 sowie 33 und 34 den Verkehrslenkern. Dazu kommen die Dame mit Rollator (30), der Tamoil-Mitarbeiter (31) und der Motorradfahrer (32). Das aktuelle Spiel enthält damit zwei zusätzliche Lenker gegenüber der älteren Beschreibung mit 33 Personen.

| Modul | Aufgabe |
| --- | --- |
| `combat.js`, `personality.js` | Jede Instanz von `NpcHealth` besitzt genau ein `memory`. Die dauerhafte Person bestimmt auch die Eigenschaften. |
| `main.js`, `session.js` | `NpcEncounters` bindet die 35 vorhandenen Personen aus dem Alltag ein. Die Spielzeit läuft auch im ruhigen Stand, während der Pause steht sie still. |
| `npcPerception.js`, `attention.js`, `collision.js` | Blickrichtung, Reichweite, Höhe, freie Sicht und Sicherheit der Wahrnehmung prüfen. |
| `npcEncounters.js` | Tatsächliche Treffer, Zeugen, Besuchsdauer, Gedränge, Durchlassen, gemeinsame Pause und Kontakte zwischen NPCs auswerten. |
| `vehicleIdentity.js`, `vehicleRecognition.js` | Konkretes Fahrzeug bestimmen, mögliche Lenker prüfen und Beobachtungen mit Verkehr, Kontakten und Fahrerwechseln zusammenführen. |
| `npcMemoryConfig.js`, `npcMemory.js` | Grenzen und Zeiten festlegen. Ereignisse bewerten, zusammenfassen und abschwächen. Beziehung, Kontakte, Fahrzeugkenntnis und Ortsrisiko daraus ableiten. |
| `npcMemoryReaction.js` | Einen befristeten Blick, Anspannung, Entspannung, zusätzlichen Abstand oder eine Präferenz für einen anderen Ort vorschlagen. |
| Alltag, Verkehr und Modelle | Die vorhandenen Systeme prüfen Wege, Plätze, Vortritt, Belegung und Körperbewegungen. Sie führen die passende Reaktion aus. |

`NpcHealth.reset()` stellt den Körper wieder her. Auch nach Bewusstlosigkeit, einem Fahrzeugwechsel, dem Entladen eines Kartenabschnitts oder einem Wechsel des Detailgrads bleibt die Erinnerung bei dieser Person. «Zurück zur Tankstelle» setzt über `Session.reset()` alle Ereignisse, Bewertungen, Sichtkontakte, Wiederholungssperren, Reaktionen und Fahrzeugbeobachtungen zurück. Beim Neuladen startet eine neue Sitzung. Es gibt keine externe oder lokale Speicherung über die Partie hinaus.

## Was eine Person mitbekommt

Die Wahrnehmung verwendet die Augenhöhe im Stand, im Sitz oder im Fahrzeug, die Richtung des Körpers und einen begrenzten Anteil der Kopfwendung. Am Rand des Blickfeldes, bei grösserer Entfernung, hoher Geschwindigkeit und während einer Beschäftigung sinkt die Sicherheit. Geschossunterschiede, massive Wände und Fahrzeughüllen verdecken Ziele. Für den gesteuerten Wagen gibt es eine zusätzliche Prüfung an seiner gedrehten Hülle, da er beim Fahren aus dem Hindernisraster fällt. Die als durchsichtig markierten Scheiben der Shopfront erlauben Sicht. Ihre Sperre für Körper und Schläge bleibt bestehen. Bewusstlose und abwesende Personen sammeln keine Beobachtungen.

**Zu Fuss** reicht der Blick bis 14 m. Erst ab einer Sicherheit von 0,45 sammelt eine Person genug Blickzeit für die Identifikation. Aufmerksamkeit und Bekanntheit verkürzen die nötige Zeit. Bei einem normalen Blick dauert das einige Zehntelsekunden. `sight.last` enthält eine Kopie der zuletzt tatsächlich erkannten Position. Nach Sichtverlust bleibt sie stehen. Nach mehr als fünf Sekunden ohne Erkennung endet der Besuch. Ein kurzer Blick zur Seite erzeugt keinen zweiten Besuch.

**Beim Treffer** meldet `NpcHealth.hit` den erfolgreichen Kontakt vor dem möglichen Bewusstseinsverlust. Ein Fehlschlag erzeugt keinen Treffer. Wer von hinten getroffen wird, kann sich an den Angriff ohne den Täter erinnern. Augenzeugen im Umkreis von 13 m brauchen Sicht auf beide Beteiligten. Entfernung und eine indirekte Beteiligung mindern das Gewicht. Ohne ausreichende Identifikation bleibt der Täter unbekannt. Aus weniger als 5 m kann bei verdecktem Geschehen ein kurzes Geräusch am eigenen Standort verbleiben. Später Hinzukommende bekommen keinen rückwirkenden Eintrag. Das Abspielen einer Stimme ist für alle Meldungen unerheblich.

**Zwischen NPCs** entsteht eine Bekanntschaft, wenn ein sichtbares Gegenüber im Umkreis von 3,8 m bei zwei aufeinanderfolgenden Prüfungen im Abstand von rund 0,65 s erkennbar bleibt. Jede Person bewertet ihre eigene Sicht. Es gibt weder eine Weitergabe von Erinnerungen noch eine stadtweite Bekanntheit.

## Ereignisse und Zeitspannen

Die Tabelle nennt die Ausgangsdauer in laufenden Spielsekunden aus `src/npcMemoryConfig.js`. Wiederholung, Intensität, persönliche Betroffenheit, Erinnerungsvermögen, Empfindlichkeit, Nachtragen und Verzeihen ändern die tatsächliche Dauer. Kurzzeitereignisse wirken **5–30 Sekunden**, mittelfristige Erlebnisse **1–5 Minuten** und langfristige **5–30 Minuten**. Bewusstlosigkeit und besonders schwere wiederholte Erlebnisse können die Dauer bis auf **45 Minuten** erhöhen. Eine Erinnerung kann bei Platzmangel früher verdrängt werden.

| Eintrag | Ausgangsdauer | Wann er entsteht |
| --- | ---: | --- |
| `noise` | 9 s | Geräusch eines nahen Treffers oder eines schnell vorbeifahrenden Motorrads. Das Geräusch allein identifiziert niemanden. |
| `close` | 13 s | Kurze enge Begegnung ohne negative Wertung. |
| `horn` | 17 / 110 s | Beginn eines Hupsignals. Erneute nahe Signale desselben Wagens bei gleicher Fahrerkenntnis können ärgern. |
| `block` | 24 / 150 s | Der Weg einer tatsächlich aufgehaltenen Person bleibt nach vorne versperrt. Dazu gehören Tür- und Beschäftigungszugänge. |
| `pressure` | 28 / 205 s | Anhaltendes Drücken in Richtung der Person. Ein zweiter Versuch braucht eine erkennbare Entlastung. |
| `near` | 214 s | Gefährlich knappe Passage, notwendiges Ausweichen, Abdrängen oder scharfes Bremsen unmittelbar vor einer Person. |
| `collision` | 1’080 s / Zeuge 194 s | Kontakt am Körper oder eigenen Fahrzeug. Geschwindigkeit, Schaden an der Person und Bewusstlosigkeit beeinflussen die Stärke. Bei deutlichem Personenkontakt können andere den Unfall sehen. |
| `attack` | 1’190 s / Zeuge 216 s | Tatsächlich erlittener oder gesehener Nahkampftreffer. |
| `takeover` | 1’250 s / Zeuge 178 s | Abgeschlossene Übernahme des eigenen Fahrzeugs oder beobachteter erzwungener Wechsel. |
| `ownVehicle` | 705 s | Eigenes Fahrzeug an anderer Stelle erkannt, auch wenn die Übernahme unbeobachtet blieb. |
| `exit` | 480 s | Die Person hat einen Ausstieg deutlich und bis zum Abschluss mitbekommen. |
| `encounter` | 940 s | Eine neue Begegnung nach ausreichender Erkennung der Spielfigur. |
| `contact` | 516 s | Ein anderer NPC ist über mehrere Blickproben erkennbar. |
| `peace` | 735 s | Ruhiger, abgeschlossener Besuch mit mindestens 1,2 s Nähe, 1,6 m beobachtetem Weg und weniger als 4,8 m kleinstem Abstand. |
| `neighbour` | 795 s | Beide sitzen mindestens fünf Sekunden sichtbar in höchstens 2,1 m Abstand nebeneinander. |
| `space` | 583 s | Die Spielfigur gibt einen belegten Weg frei und die aufgehaltene Person kommt tatsächlich vorbei. |
| `yield` | 615 s | Sichtbare Annäherung, rechtzeitiger Stillstand und abgeschlossene Querung der betreffenden Fahrspur. |

Ein Eintrag enthält eine Ereignis-ID, Art, Spielzeit, Ort, letzte Beobachtungszeit, gegebenenfalls Personen-, Opfer-, Fahrzeug-, Lenker- und Besitzer-ID, direkte oder beobachtete Beteiligung, Intensität, Verlässlichkeit, emotionale Wertung, Wiederholungen, Reststärke, Beginn des Abklingens und Ende. Es werden keine Modell- oder Abschnittsreferenzen gespeichert.

**Ein Vorfall zählt einmal.** Die letzten 48 Kennungen, aktive Kontakte und Sperrzeiten ergänzen sich. Bei einem zusammenhängenden Verkehrsereignis ersetzt die Kollision den Beinaheunfall unter derselben ID. Meldungen im Abstand von weniger als 1,55 s gehören dabei zusammen. Hupen zählt beim Einsetzen. Beim Drücken zählen Richtung, Absicht, Nähe und Dauer. Erst nach rund einer halben Sekunde Entlastung ist ein neuer Versuch möglich. Hupen, Blockieren und Bedrängen können innerhalb von 18 s stärker wirken. Pro Besuch gibt es höchstens eine positive Fussbegegnung. Mindestens 14 s liegen zwischen positiven persönlichen Wertungen, bei einzelnen Arten mehr. Wer bloss stehen bleibt, sammelt kein Vertrauen.

## Wie sich eine Beziehung verändert

`relation` wird aus den noch lebendigen Episoden abgeleitet. Alle Werte liegen zwischen 0 und 100. Bekanntheit steigt schon beim Erkennen. Vertrautheit wächst besonders durch wiederkehrende Begegnungen. Vertrauen braucht positive Erfahrungen und fällt bei gleichzeitigem Misstrauen geringer aus. Angst, Ärger, Misstrauen und wahrgenommene Gefahr reagieren unterschiedlich auf einen persönlichen Angriff und auf eine Störung. Aufmerksamkeit beschreibt die Bedeutung der Erfahrung. Ein hoher Wert bedeutet keinen dauernden Blickkontakt.

Die Einschätzung reicht von «Unbekannt» über «Bereits gesehen», «Bekannt», «Vertraut» und «Wohlgesinnt» bis zu «Vorsichtig», «Misstrauisch», «Verärgert», «Verängstigt» und «Stark eingeschüchtert». Für die Bewegung zählen die abgestuften Werte. Das verhindert Sprünge in der Haltung beim Wechsel der Bezeichnung.

Die vorhandenen Kampfwerte, Stimmen und Zuordnungen bleiben erhalten. Eine eigene reproduzierbare Berechnung aus der Personen-ID und den bisherigen Grundwerten ergänzt zehn Eigenschaften. Sie verbraucht keine Zufallszahlen der Routen oder Tagesabläufe.

| Eigenschaften | Wirkung |
| --- | --- |
| Neugier, Aufmerksamkeit | Blickdauer, Blickfeld und Zeit bis zur Wiedererkennung |
| Geselligkeit, Hilfsbereitschaft | Gewicht friedlicher und rücksichtsvoller Erlebnisse |
| Geduld, Empfindlichkeit | Schwelle für Bedrängen und Stärke von Ärger und Angst |
| Risikobereitschaft | Zusätzlicher Abstand und Gewicht örtlicher Gefahr |
| Erinnerungsvermögen, Nachtragen, Bereitschaft zu verzeihen | Dauer und Nachwirkung, Misstrauen und Erholung nach positiven Begegnungen |

Spätestens nach vier Sekunden beginnt die Stärke zu sinken. Bekanntheit verwendet die verbleibende Stärke einfach, die emotionale Wirkung berücksichtigt sie zweimal. Angst und Ärger können dadurch früher abklingen. Eine spätere, abgeschlossene positive Erfahrung mildert ältere negative Gefühle gegenüber der Spielfigur anteilig. Weder löscht sie einen Angriff sofort noch schreibt sie die Vorgeschichte eines Autos um. Das blosse Wiedererkennen verlängert keine frühere negative Episode.

## Fahrzeug, Eigentum und Verantwortung

Die Strassenbeobachtung kennt **25 konkrete Fahrzeuge**. Mustang, Huracán, rotes Sportmotorrad und V-Rod erhalten je eine eigene ID. Hinzu kommen zwölf TG-Kontrollschilder, sechs einzeln zugeordnete E-Scooter, das Postauto 923 und beide lokalen Linienbusse. Die ID bleibt am Objekt. Die Helikopter-ID ist reserviert, die Luftfahrt nimmt an diesen Strassenbeobachtungen nicht teil.

- **Wagen erkennen.** Die Person muss das Fahrzeug in höchstens 18 m Entfernung deutlich sehen. Nach mehr als vier Sekunden ausser Sicht ist ein neuer Blick möglich. Mindestens eine Viertelsekunde Sicht verhindert eine Reaktion auf ein einzelnes Bild. Ein riskanter Mustang verändert die Bewertung des Huracán oder eines anderen Autos derselben Klasse nicht.
- **Gesicht erkennen.** Der Blick zum Sitz muss von vorne oder von der Seite gelingen. Höchstens 7 m Abstand, mindestens 0,28 s stabiler Sichtkontakt und maximal 6,2 m/s Eigen- und Relativgeschwindigkeit des beobachteten Fahrzeugs begrenzen die Zuordnung. Das Gesicht unter einem Integralhelm bleibt unbekannt. Sichtbarer Auf- oder Abstieg kann eine Verbindung herstellen.
- **Verantwortung festhalten.** `driverId` prüft den tatsächlichen Fahrzustand beim Ereignis. `session.driving` gilt bereits beim Einstieg und auch im Bus. Ein Busfahrgast, eine Person auf dem Weg zur Tür und ein späterer Lenker erhalten keine rückwirkende Verantwortung. Bei Fahrzeugimpulsen zählt die Bewegung vor dem Kontakt. Wer nur weggeschoben wird, gilt dadurch nicht als Verursacher.
- **Übernahme und Ausstieg.** Die Beobachtung an der Tür braucht mindestens 0,15 s. Erst ein abgeschlossener Vorgang zählt. Wer zum Aussteigen gezwungen wurde, erlebt den Verlust direkt, auch wenn das Gesicht verborgen blieb. Wer sein Motorrad erst später wiederfindet, kann es wiedererkennen, ohne die verantwortliche Person zu kennen. Ein beobachteter Ausstieg bleibt ein eigener Eintrag.
- **Gefahr und Vortritt.** Neben der bestehenden Ausweichlogik prüft `PersonContacts` den überstrichenen Weg ab 12 km/h bis zu einem seitlichen Abstand von 0,95 m zur Fahrzeugkante. Der Vortritt erfordert dagegen eine beobachtete Annäherung auf der betreffenden Spur, einen Halt mit freiem Abstand und eine vollendete Passage über die Wagenbreite hinaus. Ein parkiertes Auto, ein Halt auf der Gegenspur oder eine unmittelbar vorausgehende Gefahr genügen nicht.

## Wie der Alltag sichtbar darauf reagiert

Ängstliche Personen versuchen früher seitlich auszuweichen. Vorsichtige halten Abstand und prüfen die Lage nochmals. Selbstbewusste bleiben eher stehen und schauen gezielt hin. Aggressive können länger angespannt bleiben. Ein Gedächtniseintrag setzt **kein Kampfziel**. Die Regeln für Gegenwehr, Treffer und Flucht bleiben in der [Kampf-KI](Kampf-KI.md).

Der Kopf dreht sich weich zum erkannten Ziel. Bei Anspannung kann nach dem ersten Blick ein zweiter folgen. Der Oberkörper dreht sich leicht mit. Beim Gehen ist der zusätzliche Blickwinkel auf 1,14 rad begrenzt, am Steuer auf 0,37 rad. Der Blick löst sich zeitlich begrenzt oder wenn die Person hinter den Betrachter gelangt. Bei einer akuten Gefahr, beim Queren, Bedienen und Greifen haben die bestehenden Bewegungen Vorrang.

- **Dame am Pylon.** Sie unterbricht bei Anspannung kurz die Rauchbewegung, richtet sich auf und schaut hin. Nach einem vertrauten Besuch entspannt sie sich. Der Rollator bleibt am Pylon. Für Flucht und Rückkehr bleiben die bestehenden Wege zuständig.
- **Mitarbeiter.** Er beobachtet auffällige Besucher und kann den freiwilligen Halt an der Wand oder auf dem Vorplatz abkürzen. Kasse, Kunden, Regale und weitere Kontrollpunkte bleiben erreichbar.
- **Motorradfahrer.** Er kann seiner Maschine nachschauen und zu Fuss die Arme anspannen. Seine Suche und der Rückweg zum Thai Express behalten ihre Regeln. Die Erkennung löst keine Verfolgung oder Rückeroberung aus.
- **Verkehrslenker.** Ein wiedererkannter riskanter Wagen direkt voraus kann die Folgezeit vorübergehend um bis zu 0,62 s erhöhen. Standabstand, Vortritt und Kollisionsphysik bleiben bestehen. Auch zu Fuss bleibt der frühere Lenker dieselbe Person.
- **Sitzplätze und Wege.** Eigene Gefahrenstellen wirken höchstens 135 s bis 4,8 m Entfernung und nur innerhalb von 1,6 m Höhenunterschied. Nähe zum gerade erkannten Spieler kann das Risiko ebenfalls erhöhen. Das wirkt auf freiwillige Ziele, Warteorte, Sitzplätze, zusätzliche Regale und Pausen. Über 0,43 Risiko entfällt ein freiwilliger Sitzplatz. Wer bereits sitzt, kann sich aufrichten und regulär aufstehen. Platzvergabe und Freigabe bleiben bei den [Interaktionen](Interaktive-Orte.md).
- **Pflichtwege.** Im Shop wird pro Reaktion höchstens einmal ein Weg mit grösserem Abstand versucht. Bleibt er versperrt, gilt weiter die normale Suche. Es entstehen keine dauerhaften Hindernisse. Arbeitsplatz, Warteschlange, notwendige Querungen, Fahrzeuge und Rückwege bleiben erreichbar. `routine.history` protokolliert weiterhin besuchte Ziele. `routine.interrupted` und `routine.reason` beschreiben die Unterbrechung und die Rückkehr.

## Herkunft und spätere Schnittstellen

Die lokale Referenz `C:\GitHub\reVC\src\peds` wurde nur gelesen. Die Entscheidungsabläufe dienten als funktionale Orientierung.

| Referenz | Verwendetes Prinzip |
| --- | --- |
| `Ped.cpp`, `Ped.h`, `PedType.cpp`, `PedType.h` | `SetPedStats` und Typen binden Eigenschaften an eine Person. `OurPedCanSeeThisOne` und `ScanForThreats` begrenzen die Suche räumlich und prüfen Sicht. |
| `PedAI.cpp`, `CivilianPed.cpp` | `CanSeeEntity`, `ReactToAttack`, zeitversetzte Gefahrensuche und die Trennung von Angreifer, Betroffenen und Beobachtern. |
| `Ped.cpp`, `PedAI.cpp`, `PedIK.cpp` | `SetLookFlag`, `SetLookTimer`, `ClearLookFlag`, begrenzte Kopf- und Rumpfdrehung, `SetWaitState`, `SetFindPathAndFlee`, `SetObjective` und `RestorePreviousObjective` für befristete Reaktionen und Rückkehr. |
| `PlayerPed.cpp`, `Population.cpp` | Eigene Spielerrolle und Unterscheidung zwischen Fahrern, Mitfahrenden und Personen zu Fuss. |

Eigenständig für Kreuzlingen entwickelt wurden die Episoden, acht Beziehungswerte, zehn ergänzenden Merkmale, Erkennung über mehrere Blickproben, Trennung von Fahrzeug und Verantwortung im Ereigniszeitpunkt, Ortsrisiken, Verzeihen und die Integration in die hiesigen Abläufe. Es wurden keine fremden C++-Dateien, Modelle, Texturen, Töne oder Animationen eingebunden. Die in [Kampf-KI · Herkunft und offene Lizenzfrage](Kampf-KI.md#herkunft-und-offene-lizenzfrage) dokumentierten Fragen zur MIT-PoU der lokalen Referenz, Namensnennung und einem allfälligen Nutzungsnachweis bleiben vor einer Veröffentlichung zu klären. Es erfolgten keine Veröffentlichung und keine Übermittlung von Nutzungsdaten.

Für **Phase 4** stehen `health.memory.contact(id)`, `sight`, `relation`, `vehicle(id)`, `riskAt(point)` und `record(event)` bereit. Eine spätere Begrüssung kann nach gegenseitiger Sicht und freier Hand ansetzen und erst nach ihrem Abschluss eine eigene Episode erhalten. Der Kontaktindex hält bereits erkannte Personen fest. Ausgearbeitete soziale Beziehungen, Winken und gemeinsame Spaziergänge bleiben offen. Bewegungen aus Phase 5 können die beobachtete Höhe und Geschwindigkeit liefern. Sitz und Rolle stehen für Fahrgäste aus Phase 6 getrennt zur Verfügung. Phase 7 kann `memoryGaze` und `memoryPose` verwenden. Ausdauer aus Phase 8 kann später bei der Bewegungsentscheidung berücksichtigt werden. Diese Folgephasen sind nicht vorweggenommen.

## Automatisierte Prüfung

```sh
npm test
node scripts/drivingCheck.mjs
node --expose-gc scripts/trafficCheck.mjs 1800 7 923 2006
node --expose-gc scripts/trafficCheck.mjs 1800 7 923 2006 --routines
node --expose-gc scripts/trafficCheck.mjs 1800 7 923 2006 --encounters
npm run build
# Den Produktionsbuild unter /kreuzlingen-openworld/ öffnen und prüfen.
npm run standalone
# dist/Kreuzlingen.html direkt bei abgeschaltetem Netzwerk öffnen.
```

**888 von 888 Tests bestanden.** Die 68 neuen Prüfungen verteilen sich auf `test/npcMemory.test.js` (14), `test/npcEncounters.test.js` (16), `test/npcMemoryReaction.test.js` (13) und `test/vehicleRecognition.test.js` (25). Dazu gehören die Identität aller 35 Personen, Überfüllung, Verdrängung, Verzeihen, Sichtunterbruch, Glas, Geschossdecken, Bewusstlosigkeit, körperliche Rückkehr, Pause, Reset, Abschnitts- und Detailwechsel sowie Hand- und Blickreaktionen an den zwölf Grundfiguren.

Bei **30, 60 und 120 Hz** wurden unter anderem Sichtzeit, Besuche, Bedrängen, Treffer, Zeugen, Ausweichen, Vortritt, schnelle Passage und Aufwertung zum Kontakt verglichen. Der kleinste Abstand zwischen den Körpermitten beim Vorbeigehen von Person 1 betrug neutral 0,58–0,59 m und nach einem erkannten Angriff rund 0,81 m. Im Folgetest mit Lenker 20 und 18 m Abstand lag die Zielgeschwindigkeit hinter dem wiedererkannten Risiko bei 7,75 m/s, beim Vergleich mit der Vorgeschichte eines anderen Wagens bei 10,03 m/s. Die reguläre Fahrprüfung über alle drei Frequenzen bestand ebenfalls.

### Langläufe

Jede Tabellenzeile umfasst 30 Minuten mit 54’000 Schritten bei 30 Hz. `--routines` versetzt die Beobachtung alle 180 s ohne gezielte Störung durch den Spieler. Auch dabei kann es im normalen Strassenverkehr zu einem Beinaheunfall kommen. `--encounters` verwendet dieselben Orte und Startwerte, zusätzlich einen tatsächlichen Treffer beim ersten Einkauf, Bedrängen, ruhige Besuche und Hupen. Der Prüfstand gibt Positionen und Eingaben vor. Den Treffer, die Beobachtung und die Bewertung führen die Spielsysteme aus.

| Verlauf | Startwert | Gespeichert | Doppelt abgewiesen | Abgelaufen | Erneut erkannt | Noch vorhanden / Spitze | Lenker erkannt / falsch | Plan unterbrochen / fortgesetzt | Heap am Ende in MiB | Gedächtnis in ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Friedlich | 7 | 101 | 52 | 49 | 52 | 52 / 53 | 0 / 0 | 0 / 0 | 105,27 | 945 |
| Friedlich | 923 | 83 | 31 | 49 | 27 | 34 / 39 | 0 / 0 | 0 / 0 | 145,36 | 884 |
| Friedlich | 2006 | 77 | 20 | 46 | 25 | 31 / 39 | 0 / 0 | 0 / 0 | 146,24 | 1’034 |
| Gemischt | 7 | 170 | 50 | 91 | 80 | 79 / 84 | 8 / 0 | 1 / 1 | 105,59 | 1’557 |
| Gemischt | 923 | 190 | 54 | 105 | 91 | 85 / 85 | 9 / 0 | 1 / 1 | 145,72 | 2’170 |
| Gemischt | 2006 | 138 | 15 | 87 | 51 | 51 / 52 | 8 / 0 | 1 / 1 | 146,53 | 1’397 |

Alle Läufe behielten 35 getrennte Gedächtnisse. Es gab keine dauerhafte Blockierung, verwaiste Reservierung, bleibende Planunterbrechung oder Versetzung eines Verkehrswagens. Die Kasse bediente friedlich 11, 9 und 7 Kunden, gemischt 11, 10 und 10. Einzelne freiwillige Wege und Einkaufsversuche wurden abgebrochen. Keiner dieser Abbrüche blockierte die Kasse dauerhaft. Im zusätzlichen Standardverkehrslauf entstanden 247, 223 und 231 Einträge bei null Fahrzeugimpulsen, null Personenkollisionen und höchstens 29 s Stillstand. Die Verkehrsversuche ergänzen gezielte Kollisions- und Wechseltests.

`scripts/memoryMonitor.mjs` zählt angenommene Einträge pro Beobachter. Ein Treffer kann daher mehrere Einträge bei verschiedenen Personen erzeugen. Die Doppelzählung umfasst am Speicher abgewiesene Ereignisse, keine bereits bei der Wahrnehmung zusammengefassten Einzelbilder. Wiedererkennungen umfassen Spielfigur, bekannte NPCs und Fahrzeuge. Die Spitze wird alle sechs Schritte geprüft. Die Kontrolle der Fahrer vergleicht eingetragene IDs mit den realen Sitzen. Unbekannte Lenker bleiben aus dem Nenner. In den gemischten Läufen waren alle 25 überprüfbaren Zuordnungen korrekt. Die Wiederaufnahme zählt nur denselben erhaltenen Alltagsplan nach einer Unterbrechung.

### Leistung und Speicher

Pro Person gelten höchstens 32 Ereignisse, 48 kürzlich verarbeitete IDs, 10 bekannte Personen, 12 Fahrzeugbewertungen und 6 Gefahrenstellen. Verblassende, schwache Einträge weichen zuerst. Der Personenabgleich nutzt das vorhandene 8-m-Raster. Spielerbeobachtungen sind auf die Nähe beschränkt und je nach ID zeitlich versetzt. Die Abstände betragen 0,1 s bei nahen und 0,75 s bei entfernten oder nicht verfügbaren Personen. Die Fahrzeugsuche verwendet örtliche Kandidaten und versetzte 0,1-s-Proben. Nach sieben Sekunden Inaktivität verschwinden vorübergehende Fahrzeugspuren. Kontakt- und Treffermeldungen kommen direkt aus der Simulation.

Die Node-Messung unter Windows lief mit erzwungener Speicherbereinigung pro simulierter Minute. Sie enthält die Karte mit geladenen Kollisionsdaten. Der Heap bezieht sich auf den ganzen Prozess, inklusive vorheriger Durchläufe. Beim ersten Messpunkt des dritten Durchlaufs gab es vorübergehend bis zu 185,11 MiB. Ab Minute zwei blieb die Schwankung pro Lauf unter 1,1 MiB. Die Endwerte vor Phase 3 betrugen 104,25 / 144,06 / 144,87 MiB. Im friedlichen Vergleich lagen sie um 1,02 / 1,30 / 1,37 MiB höher. Die Langläufe zeigen keinen anhaltenden ungebremsten Anstieg. Die Füllgrenzen werden zusätzlich im Überfüllungstest geprüft.

| Vergleich | Ergebnis |
| --- | --- |
| Drei vollständige Alltagsläufe vor Phase 3 | Zusammen 49,576 s Rechnerzeit |
| Dieselben Startwerte mit Phase 3 und zusätzlichem Prüfprotokoll | Zusammen 63,342 s, rund 28 % mehr. Auch der Monitor, die Speicherbereinigung, geänderte Wege und die Rechnerlast wirken hier mit. |
| Direkt gemessene Aufrufe von `NpcEncounters.update` | 2’863 ms für 162’000 friedliche Schritte, rund 0,018 ms je Schritt. Gemischt 5’124 ms beziehungsweise 0,032 ms. Kontaktprüfungen an anderer Stelle, Darstellung und Testauswertung sind darin nicht enthalten. |
| Zusätzliche Vergleichsmessung im selben Prozess | Nach einem Aufwärmpaar sechs Paare zu je 450 s in wechselnder Reihenfolge, ohne den zusätzlichen Gedächtnismonitor. Ohne aktive Beobachtung im Mittel 8,093 s, mit Beobachtung 8,984 s. Differenz rund 11 % oder 0,066 ms pro Simulationsschritt. Die Einzelzeiten streuten deutlich. |

Die Vergleichsmessung schaltet die Begegnungsverarbeitung im aktuellen Code ein und aus. Sie isoliert damit einen anderen Anteil als der historische Vergleich. Beides sind Messungen der Simulation ohne WebGL. Daraus lässt sich keine Bildrate eines iPhones ableiten.

### Sichtprüfung im Browser

Die lokale Übersicht `.tools/phase3/index.html` verknüpft neun Bildserien mit je sechs Aufnahmen und den Messwerten. `.tools/` bleibt ausserhalb von Git und Produktionsbuild. Die Szenen liefen in Chrome 159 mit WebGL, kontrollierten Startpunkten, vorgegebenen Bewegungen, separater Beobachtungskamera und Schritten zu 1/30 s. Treffer, Sichtprüfung, Erinnerungen und Reaktionen kamen aus dem Spiel. Für den Vergleich wurden einzelne Positionen, Warteregeln und die Ausgangslage der Beteiligten gezielt gesetzt. Die Aufnahmen bilden einzelne Versuchssituationen ab, keine ungeschnittene Spielsitzung. Die folgenden Werte sind auf ganze Punkte gerundet.

| Serie | Beobachtung |
| --- | --- |
| 1 · `lady` | Person 30 erreicht nach dem ruhigen Vorbeigehen Vertrauen 12. Nach dreimaligem Bedrängen folgen Ärger 42 und Angst 25. Beim Wiedersehen mit Ärger 37 folgt ein Kontrollblick. Die Haltung löst sich wieder. |
| 2 · `work` | Person 31 blickt nach der Störung im Eingang aufmerksamer zum Besucher. Ärger 65, beim Wiedersehen 58. Der Mitarbeiter setzt seinen Dienst fort. Beim weiteren Rundgang beträgt das Vertrauen 8. |
| 3 · `car` | Person 0 merkt sich nach der knappen Vorbeifahrt den Mustang mit Risiko 41. Beim Huracán entsteht kein Kontrollblick für diesen Vorfall. Beim Mustang mit Risiko 39 folgt der Blick. Bekanntheit der Spielfigur bleibt 0. |
| 4 · `cross` | Person 0 quert die Spur des rechtzeitig angehaltenen Mustangs. Ein einziger Eintrag nach dem Passieren, Fahrzeugvertrauen 7 und Risiko 0. Der Lenker bleibt unbekannt. |
| 5 · `witness` | Person 0 verliert 20 HP und erreicht Angst 54. Zeugin 1 erkennt den Angreifer und hält später mit Angst 40 Abstand. Person 2 hinter der Wand hört nur ein Geräusch. Ihre Bekanntheit bleibt 0. |
| 6 · `bench` | Person 15 nimmt den freien Platz an der Bank `baeren-63` an. Nach einem Treffer am Vorplatz und körperlicher Wiederherstellung auf 100 HP lehnt sie ihn bei Angst 91 ab. Der Vorfall lag an einem anderen Ort, die Sitzpause war abgelaufen. |
| 7 · `takeover` | Person 20 erlebt die Übernahme von TG 315204 sichtbar. Risiko 70, Ärger 49. Bei der Rückkehr schaut sie dem Wagen nach und löst den Blick ohne Verfolgung. |
| 8 · `forgive` | Bei Person 30 sinkt der Ärger von 42 über 26, 14, 5 und 1 auf 0. Beim fünften ruhigen Wiedersehen nach 293 Spielsekunden beträgt das Vertrauen 33. |
| 9 · `travel` | Nach einer Störung am Pylon wechseln die geladenen Abschnitte an vier vorgegebenen Strassenpositionen bis rund 284 m in x-Richtung. Bei der Rückkehr behält Person 30 exakt dieselbe Instanz. Ärger 42 vor der Abfahrt, 36 beim Wiedersehen. |

Zusätzlich entstanden unter `.tools/phase3/combat/` 18 kontrollierte Serien bei 60 Hz. Sie decken unter anderem den Kampf mit zwei Personen, Rückzug, Verfolgung um die Zapfsäule, den Shop und die drei individuellen Rückwege ab. Bei der Kontrolle nach 22 s sass die Dame wieder am Pylon. Mitarbeiter und Motorradfahrer waren im Shop. Alle drei hatten den Zustand `NORMAL` und erinnerten sich an den direkten Treffer.

### Auslieferung und Grenzen

Der Produktionsbuild wurde zuerst lokal unter `/kreuzlingen-openworld/` geöffnet. Die sieben am Start angeforderten GLB-Modelle luden aus dem Unterpfad. Anschliessend entstand `dist/Kreuzlingen.html` mit 60’177’629 Bytes. Die Datei startete direkt über `file://` bei bereits deaktiviertem Netzwerk. Ausser den Aufrufen der lokalen HTML-Datei mit und ohne Debugparameter gab es keine weiteren Datei- oder Netzanforderungen ausserhalb eingebetteter Daten.

Beide Ausgaben bestanden in Chrome 159 unter Windows mit WebGL auf Intel Arc die Kontrolle bei 1280 × 720 sowie mit emulierter Touchbedienung bei 852 × 393 und 393 × 852. Geprüft wurden Start, Blick auf die Station, Mausfang, Schlag, Rennen, Sprung, gleichzeitige Touch-Eingaben, Drehung, Pause, Fortsetzung, Reset, verborgene Normalansicht und die Anzeige für Person 30. Es gab keine JavaScript-, Lade- oder WebGL-Fehler. Vite meldet weiterhin grosse Ausgabedateien. Für einen echten iPhone- oder Safari-Test und eine belastbare Aussage zu 60 FPS auf dem Gerät fehlen Hardwaremessungen.

Die Gesichtserkennung ist eine Annäherung über die spielinternen Blick- und Sitzdaten. Sie verwendet weder Bildanalyse noch ein lückenloses Verzeichnis aller vorbeifahrenden Lenker. Eine verdeckte, zu schnelle oder nur gehörte Begegnung kann ohne Personenzuordnung bleiben. Entfernte Begegnungen ausserhalb geladener Kollisionsbereiche werden nicht nachträglich rekonstruiert. Ältere schwache Einträge können aus dem begrenzten Gedächtnis verschwinden. Die hier angegebenen Rohmessungen und Bildserien gehören zum lokalen Prüflauf und werden nicht mit der spielbaren Datei ausgeliefert.
