# Fahrzeugsteuerung und Kamera

Für eine kleine Spurkorrektur kurz antippen oder den Daumen wenig aus der Mitte bewegen. In einer engen Kurve halten, bis die Vorderräder weiter einschlagen. Beim Parkieren steht der volle Lenkwinkel schon bei niedriger Geschwindigkeit zur Verfügung. Kurz bremsen korrigiert das Tempo, länger bremsen bringt das Fahrzeug zum Stillstand. Bleibt die Bremse gedrückt, setzt das Auto nach einer kurzen Pause zurück. Auf dem Motorrad schiebt die Figur mit den Füssen.

Im Auto zum Driften einlenken und die Handbremse kurz halten. Beim Loslassen gewinnen die Hinterräder wieder Haftung. Wer das Heck rascher abfangen will, lenkt kurz gegen. Das Motorrad hat keine Handbremse.

## Aktuelle Fahrphysik für alle spielbaren Autos und das Sportmotorrad

### Ausprobieren im Spiel

Bei 60 km/h erreicht der Mustang mit einem kurzen Tastendruck nach einer Zehntelsekunde rund 29 % des verfügbaren Radwinkels, nach zwei Zehntelsekunden 53 %. Hältst du die Taste, steht der volle Winkel für dieses Tempo zur Verfügung. Beim Loslassen stellen sich die Räder kontinuierlich zurück. Die Touchfläche behält ihre Totzone und ihren analogen Bereich. Beim Rangieren bleibt die Lenkung direkt.

- **Mustang** – Beim Herausbeschleunigen aus einer Kurve kann die Hinterachse nach aussen rutschen. Gas wegnehmen und kurz gegenlenken fängt sie ab.
- **Drift** – Einlenken und die Handbremse ziehen. Die Hinterräder blockieren, die Vorderräder rollen weiter. Nach dem Loslassen kommt die Haftung schrittweise zurück. Auf der freien Prüffläche ergeben 0,35 s Lenken und anschliessend 1,4 s mit Handbremse bei anfangs 65 km/h ungefähr eine Viertelwendung. Mit 150 km/h und 2,5 s Handbremse gelingt eine halbe Drehung. Belag und Stösse verändern die Bahn.
- **Motorrad** – Die Schräglage folgt der Querbeschleunigung. Die Maschine lenkt beim Aufrichten aus einer Kurve schneller um. Keine Handbremse, rückwärts höchstens 5 km/h mit den Füssen. Die NPC-Route bleibt auf 34 km/h ausgelegt.
- **Kamera** – Die automatische Nachführung lässt die Front beim Einlenken vorausdrehen und berücksichtigt die tatsächliche Bewegung beim Driften. Der Blickpunkt liegt höchstens 1,85 m vor dem Fahrzeug. Freies Umschauen, Rückfahrblick, Unterführungen und die Fahrgastkamera bleiben verfügbar.

### Messfahrten

Alle Werte sind Spielwerte. Simulation in [drivingCheck.mjs](../scripts/drivingCheck.mjs) bei 60 Hz, ohne Verkehr. Die Beschleunigungsfahrt wiederholt einen freien 24-m-Abschnitt mit laufendem Motor und unverändertem Getriebe. Die Spalte «Endtempo» zeigt das Tempo nach 35 s Vollgas. Die Bremsung beginnt separat bei genau 100 km/h und läuft über die vorhandenen Geländehöhen. Auf der Stadtkarte sind viele freie Geraden wesentlich kürzer als der benötigte Anlauf.

| Fahrzeug | Antrieb | Endtempo in km/h | 0–100 in s | Bremsweg in m |
| --- | --- | ---: | ---: | ---: |
| Mustang Foxbody | Heck | 220 | 3,30 | 26,23 |
| AMG GT Black Series | Heck | 320 | 2,77 | 25,52 |
| S6 Avant | Allrad | 270 | 3,35 | 26,41 |
| Sportmotorrad | Heck | 290 | 2,78 | 28,62 |
| Kleinwagen | Front | 150 / 165 | 6,25 / 5,58 | 28,84 |
| Schrägheck | Front | 190 / 175 | 4,62 / 5,07 | 27,37 |
| Limousinen | Heck | 200 / 220 | 4,20 / 4,00 | 26,78 |
| Kombis | Front | 185 / 205 | 5,20 / 4,88 | 27,77 |
| Kompakt-SUV | Allrad | 185 | 5,48 | 29,06 |
| Lieferwagen | Front | 145 | 8,57 | 31,77 |

Der Mustang erreicht 98 % seines Nenntempos nach rund 443 m, die Maschine nach 660 m, der Audi nach 672 m und der AMG nach 764 m. Aus vollem Nenntempo stiegen die Bremswege im gleichen Geländetest auf 125,68 m, 239,94 m, 196,45 m und 267,25 m. Beim Bremsen vor dem Kreisel an der Konstanzerstrasse bestimmt der Test den Bremspunkt deshalb aus der momentanen Geschwindigkeit.

| Mustang bei 60 Hz | Vor Version 1.0.0 (0fd3f35) | Version 1.0.0 |
| --- | ---: | ---: |
| 0–100 km/h | 3,30 s | 3,30 s |
| Bremsweg ab 100 km/h | 26,23 m | 26,23 m |
| Seitenversatz nach 1 s, ab 60 km/h 0,1 s rechts ohne Gas | 32,54 cm | 21,49 cm |
| Seitenversatz nach 1 s, ab 60 km/h 0,2 s rechts ohne Gas | 104,81 cm | 69,48 cm |
| Seitenversatz nach 1 s, ab 60 km/h 0,2 s rechts mit durchgehendem Gas | 125,98 cm | 83,01 cm |
| Weitere Drehung während 0,2 s Gegenlenken nach 0,6 s rechts ab 60 km/h | 1,21° | 0,10° |
| Wartezeit nach Abbremsen aus 60 km/h bis rückwärts | 0,12 s | 0,12 s |
| Drehung nach 0,3 s Handbremse und Lenken, dann 1,3 s frei | 12,80° | 12,80° |
| Gleiches Manöver mit 0,2 s Gegenlenken | 8,05° | 6,22° |
| Rückstand der Kamera nach 1,25 s Gas und 0,65 s Lenken | 13,31° | 9,17° |

Bei 30, 60 und 120 Hz betrug der Bremsweg des Mustang aus 100 km/h jeweils 26,23 m. Der Kreis des Fahrzeugmittelpunkts bei 6 km/h misst weiterhin 9,48 m im Durchmesser. Nach dem Handbremsimpuls aus 60 km/h dreht der Wagen von 6,52° beim Loslassen auf 12,80° weiter. Dies misst die Änderung der Fahrzeugrichtung. Der Winkel zwischen Fahrtrichtung und Karosserie ist eine andere Grösse.

### Kurven unter Last

Der Schwimmwinkel ist der Winkel zwischen der Fahrzeugnase und der tatsächlichen Bewegung. Die Drehung gibt an, wie weit das Auto insgesamt eingelenkt hat. Für den Vergleich beginnt die Fahrt mit 50 km/h. Dann folgen eine Sekunde Vollgas und maximaler Lenkeinschlag nach rechts bei 60 Hz auf freiem Asphalt. Die Endgeschwindigkeiten können sich durch die Regelung unterscheiden. Die Messung steht unter `checks[50].poweredTurn` im Fahrbericht des Skripts.

| Auto | Maximaler Schwimmwinkel vorher | Version 1.0.0 | Drehung vorher | Version 1.0.0 |
| --- | ---: | ---: | ---: | ---: |
| Mustang, Heckantrieb | 13,9° | 1,7° | 42,6° | 33,1° |
| AMG GT, Heckantrieb | 18,6° | 4,4° | 41,6° | 33,8° |
| Erste Limousine, Heckantrieb | 19,6° | 3,0° | 44,3° | 35,2° |
| Erstes Schrägheck, Frontantrieb | 0,6° | 1,3° | 16,8° | 32,4° |
| S6 Avant, Allrad | 1,7° | 1,3° | 32,9° | 29,5° |

Das Schrägheck kommt unter Gas enger um die Kurve. Beim Mustang und beim GT rutscht das Heck deutlich weniger nach aussen. [Die Reifenprüfung](../test/wheelHandling.test.js) erfasst alle 13 Autos bei 50 und 90 km/h mit 30, 60 und 120 Hz. Sie prüft auch, ob nach dem Geradeziehen wieder Leistung zur Verfügung steht.

### Aufprall, Schäden und Überschlag

Die [Kontaktprüfung](../src/collision.js) ermittelt, wie viel der Front tatsächlich auf ein Hindernis trifft. Im Wandversuch fährt der Mustang mit 200 km/h los und prallt mit rund 197 km/h auf eine 13 m entfernte Testwand. Früher konnte der Wagen nach zwei Sekunden Gas wieder 22,1 km/h bei 0,05° Abweichung und 60,4 km/h bei 0,06° erreichen. In Version 1.0.0 stehen beide Versuche nach zwei Sekunden bei **0 km/h**. Auch die blockierende 49 cm hohe Mauer verursacht jetzt Schaden. Ein überfahrbarer Randstein bleibt Teil der Federung.

Für den [Motorausfall](../src/vehicleDamage.js) zählt der auf die Front wirkende Geschwindigkeitsverlust des getroffenen Wagens, gewichtet nach Trefferlage und Überdeckung. Die Schwelle von 43 m/s ist ein Spielwert. Beim Streifen bleibt die Bewegung entlang der Wand erhalten. Ein einseitig beschädigtes Vorderrad kann die Lenkung verziehen. Verformung, Scheiben, abgelöste Teile, Rauch und Aufprallton folgen der Art und Stärke des Kontakts. Die sichtbare Stufe 4 allein bedeutet keinen Motorausfall.

Bei einem starken Seitenstoss oder wenn ein seitlich rutschendes Rad an einer Kante hängen bleibt, kann das Auto [kippen](../src/rollover.js). Spurweite und Schwerpunkthöhe beeinflussen die Kippgrenze. Ein vereinfachter gedrehter Kasten liefert Auflagepunkte und Kollisionsmasse. Die Simulation berücksichtigt Schwerkraft, Drehimpuls bei der Landung und Reibung. Die Nickbewegung ist begrenzt. Ein gerader Frontstoss auf ebener Strasse löst für sich allein keinen Überschlag aus. Die Kamera hält den Horizont und prüft die Sicht bis zu den Fahrzeugecken.

Erst nach Stillstand prüft das Spiel bei Dach- oder Seitenlage den Ausstieg beidseits, am Heck und an der Front. Ist alles blockiert, bleibt **Zurück zur Tankstelle** im Menü verfügbar. Die vorhandenen Insassen behalten ihren Schutz. Die [Schadenstests](../test/damage.test.js) und [Überschlagtests](../test/rollover.test.js) decken auch den blockierten Ausstieg, niedrige Decken und den Reset ab.

### Verkehr und Personen

Die [Lenker](../src/traffic.js) vergleichen die vorausberechneten Fahrzeugflächen bei Querverkehr und beim Einscheren bis zu 2,3 s im Voraus. Im Test mit zwei Autos bei je 36 km/h und 15 m bis zum Schnittpunkt beginnt die KI innerhalb von 0,1 s zu bremsen. Bei einer zeitlich versetzten, freien Querung fährt sie weiter. Abstand, Geduld beim Hupen und Anfahrpause hängen von der Person ab. Die Autos folgen weiterhin ihren Routen. Für das Vorbeifahren an einem in die Spur ragenden parkierten Fahrzeug sind bis zu 48 cm Korrektur bei freiem Weg vorgesehen.

[Passanten](../src/pedestrianSafety.js) berücksichtigen die tatsächliche Bewegungsrichtung einschliesslich Rutschen und Rückstoss. Sie schauen hin, warten oder weichen auf eine geprüfte freie Fläche aus und schauen dem Wagen nach. Wer die Strasse bereits überquert, beschleunigt in derselben Richtung. Sichtlinie und Persönlichkeit beeinflussen die Reaktion auf Unfälle. Nach Stillstand suchen Lenker eines ausgefallenen oder gekippten Autos einen freien Ausstieg. Das Wrack bleibt vor Ort. Weder ein Unfall noch eine Übernahme startet einen Kampf.

### Technische Umsetzung und Referenz

Als Referenz dient der lokale reVC-Stand `a26fff4a`. Die Regelung wurde für das vorhandene JavaScript-Spiel eigenständig umgesetzt. Fahrzeugdaten, Kennlinien und Antriebseinteilung sind für Kreuzlingen abgestimmt. Die externen reVC-Fahrzeugdaten aus `HANDLING.CFG` lagen nicht vor. Die Referenz blieb unverändert. Die Umsetzung enthält keine C++-Dateien oder Assets von reVC. Die Hinweise zur lokalen Referenz und zu offenen Rechtefragen vor einer Veröffentlichung stehen auch in [Kampf-KI.md](Kampf-KI.md).

- **Eingabe** – Wie in `CAutomobile::ProcessControlInputs` folgt eine normierte Achse der Eingabe, danach bestimmt eine quadratische Kennlinie den Winkel. [driving.js](../src/driving.js) dämpft kurze grosse Ausschläge bei Fahrt und erleichtert das Gegenlenken. [scooter.js](../src/scooter.js) berücksichtigt wie die Motorradsteuerung von reVC zusätzlich Tempo und Neigung.
- **Antrieb** – Nach den Grundideen von `HandlingMgr.cpp` und `Transmission.cpp` bestimmen Gang, Drehmoment, Luftwiderstand, Stirnfläche, Masse, Belag und Motorschaden das Endtempo. In [powertrain.js](../src/powertrain.js) dient `topSpeed` zur Auslegung der Übersetzungen. Oberhalb des Nenntempos kann der Wagen ausrollen. Der Mustang schaltet bei rund 54, 91, 132 und 176 km/h hoch. Motorgeräusch und Physik verwenden dieselben Schaltschwellen. Bei den Autos dauert der Gasaufbau beim Anfahren 0,25 s, der Bremsdruckaufbau 0,09 s, die Pause vor dem Rückwärtsgang 0,10 s.
- **Kontakt** – [tyres.js](../src/tyres.js) berechnet wie `CVehicle::ProcessWheel` den Kontakt jedes Rads getrennt. Radlast, Untergrund, Längskraft, Seitenführung, Blockieren und Erholung wirken auf Kraft und Drehmoment. Bei hoher Querlast nimmt die Traktionsregelung Schub zurück. Die Betriebsbremse reduziert auf der Gegenseite eines abgehobenen Rads den Druck. Der Handbremshebel greift ausschliesslich hinten.
- **Weitere Vergleichsstellen** – In der lokalen reVC-Referenz beschreiben `Physical.cpp` die Wirkung versetzter Stösse, `DamageManager.cpp` und `Automobile.cpp` den Bauteilschaden sowie `CarCtrl.cpp`, `CarAI.cpp`, `Ped.cpp` und `PedAI.cpp` die Entscheidungen im Verkehr. Alle Zahlen in diesem Bericht stammen aus Kreuzlingen.
- **Welt und Darstellung** – Pro 120-Hz-Takt wird die Strecke weiter unterteilt. Kollisionen berücksichtigen auch bei langen Bildern die zurückgelegte Strecke. Die [Kamera](../src/camera.js) kombiniert den Nachlauf der klassischen reVC-Fahrzeugkamera mit der freien Sicht. [chunks.js](../src/chunks.js) lädt bei 320 km/h bis zu 128 m zusätzlich in Fahrtrichtung vor. Die Spielgrenze bleibt gleich.
- **Fahrzeugwahl** – Die Antriebsanteile und Übersetzungen sind in [config.js](../src/config.js) hinterlegt. Die neuen Geschwindigkeiten gelten bei Spielerfahrt. Verkehrsplanung, Linienbusse und E-Scooter behalten ihre eigenen Vorgaben.

### Prüfungen wiederholen

```sh
npm test
node scripts/drivingCheck.mjs
node --expose-gc scripts/trafficCheck.mjs 1800 7 923 2006
npm run build
npm run standalone
```

Der Verkehrstest mit den drei Startwerten umfasste 162’000 Schritte. Die Spielfigur blieb bei der Station. Es gab keine Fahrzeug- oder Personenkontakte und keine Umplatzierungen. Die längsten Halte dauerten je Lauf 51, 27 und 27 s. Unfälle und Schäden wurden separat geprüft. Die Browserprüfungen auf Windows mit Edge und Touch-Emulation decken keine echte iPhone-Hardware und kein Safari ab.

## Früherer Stand mit Mustang und 100-km/h-Limit

Der offene Mustang ersetzt das Keilcoupé. Wer in einer engen Kurve kräftig Gas gibt, lässt das Heck etwas nach aussen rutschen. Beim Gaswegnehmen gewinnen die Hinterreifen wieder Seitenhaftung. Die Handbremse bleibt für stärkere Drifts verfügbar. Beim Rangieren mit 6 km/h beschreibt der Fahrzeugmittelpunkt bei vollem Lenkeinschlag einen Kreis mit 9,48 m Durchmesser (Messung bei 60 Hz).

Das Drehmoment erreicht sein Maximum bei 3’200 U/min, angelehnt an den [Ford-Prospekt von 1989](https://xr793.com/wp-content/uploads/2020/06/1989-Ford-Mustang-CN.pdf#page=6). Für Masse, Hinterradantrieb und fünf Gänge diente das [LX 5.0 Sport Convertible](https://www.automobile-catalog.com/make/ford_usa/mustang_3gen/mustang_3gen_lx_convertible/1989.html) als Vorlage. Die Simulation verwendet 1’477 kg, 2,554 m Radstand und einen Kollisionsumriss von 4,67 × 2,00 m einschliesslich der Spiegel.

Die Beschleunigung, die Vorderachslast von 56,1 %, die Federung und die Übersetzungen sind Spielwerte. Die Automatik des Spiels schaltet bei rund 31, 51, 72 und 91 km/h hoch. Damit sind alle fünf Gänge bis zum Tempolimit von 100 km/h nutzbar. Die Drehzahl reicht von 740 bis 6’000 U/min. In [config.js](../src/config.js) steuert `CAR.rearDrive` die Zugkraft pro Gang und die Aufteilung der Hinterradhaftung zwischen Antrieb und Seitenführung. Die zehn Verkehrsautos behalten ihre bisherigen Werte.

Die folgenden Messungen stammen aus [drivingCheck.mjs](../scripts/drivingCheck.mjs) mit dem Mustang auf freiem Asphalt. Ablauf und Vergleichswerte des früheren Coupés stehen weiter unten.

| Versuch | 30 Hz | 60 Hz | 120 Hz |
| --- | ---: | ---: | ---: |
| Beschleunigung von 0 auf 100 km/h | 3,93 s | 3,92 s | 3,91 s |
| Bremsweg ab 100 km/h | 27,09 m | 27,09 m | 27,09 m |
| Seitlicher Versatz nach 0,1 s Lenken ab 60 km/h, gemessen nach 1 s | 25,36 cm | 25,32 cm | 25,25 cm |
| Zusätzliche Drehung in 0,2 s Gegenlenken nach 0,6 s rechts ab 60 km/h | −0,12° | −0,12° | −0,11° |
| Drift ab 60 km/h nach 1,6 s | 13,63° | 13,59° | 13,52° |
| Derselbe Drift mit 0,2 s Gegenlenken | 8,50° | 8,50° | 8,44° |
| Drift ab 90 km/h nach 1,6 s | 9,90° | 9,88° | 9,84° |
| Standzeit vor Rückwärtsfahrt nach Bremsung aus 60 km/h | 0,37 s | 0,35 s | 0,35 s |
| Rückwärtstempo nach 1 s | 14,50 km/h | 14,23 km/h | 14,23 km/h |
| Kamerarückstand beim Einlenken | 6,24° | 6,62° | 6,79° |
| Kamerarückstand nach einer weiteren Sekunde | 0,03° | 0,03° | 0,03° |

### Verkehrstest mit dem Mustang an der Station

Bei `node --expose-gc scripts/trafficCheck.mjs 1800 7 923 2006` blieb der Mustang an der Tamoil parkiert. In den drei Läufen zu je 30 simulierten Minuten gab es keine registrierten Kontakte und keine Umplatzierungen. Der längste Halt je Lauf dauerte 19, 33 und 18 Sekunden.

Der [Prüflauf](../scripts/trafficCheck.mjs) zieht die Wartezeiten des Mitarbeiters und des Motorradfahrers aus einer eigenen Zufallsfolge. Zuvor beeinflussten die von Three.js erzeugten Objekt-IDs diese Zeiten. Damit hing der Ablauf eines Tests auch davon ab, welcher andere Test zuvor gelaufen war. Mit der früheren Folge kam es bei Startwert 923 nach dem Lauf mit Startwert 7 sowohl mit dem Coupé als auch mit dem Mustang zu einem Stau. Die Verkehrslogik im Spiel blieb unverändert. Staus bei anderen zeitlichen Abläufen bleiben möglich.

## Vergleich auf freiem Asphalt vor dem Fahrzeugwechsel

[drivingCheck.mjs](../scripts/drivingCheck.mjs) wurde zuerst mit den unveränderten Fahrmodulen aus 0.8.0 und anschliessend mit 0.9.0 ausgeführt. Für einen erneuten Vergleich dasselbe Skript in beiden Arbeitsständen unter `scripts/` ablegen. Der Dateiname für die Ausgabe ist optional. Das Zielverzeichnis muss existieren.

```powershell
node scripts/drivingCheck.mjs .tools/fahrwerte.json
node --test test/drivingControl.test.js test/drivingDynamics.test.js test/roadHandling.test.js test/vehiclePhysics.test.js
```

Jeder Versuch startet mit einem unbeschädigten Fahrzeug bei x = z = 0 in Richtung −Z. Die leere Kollisionswelt verwendet den Reibwert von Asphalt und das lokale Höhenmodell. Die Messung läuft mit festen Zeitschritten ohne Grafik, Verkehr und Audio. Alle elf Autos und das Motorrad werden mit 30, 60 und 120 Schritten pro Sekunde geprüft, jeweils bis zur eigenen Höchstgeschwindigkeit. Die Tabellen zeigen 60 Hz. Positive Drehwinkel bezeichnen Rechtskurven.

### Seitlicher Versatz in Zentimetern nach einer Sekunde

Lenkung voll nach rechts während der angegebenen Zeit, dann loslassen. Während der ganzen Sekunde kein Gas. Links vom Pfeil steht 0.8.0, rechts davon 0.9.0.

| Starttempo | Sportwagen 0,1 s | Sportwagen 0,2 s | Motorrad 0,1 s | Motorrad 0,2 s |
| ---: | ---: | ---: | ---: | ---: |
| 12 km/h | 11 → 12 | 22 → 24 | 27 → 27 | 52 → 53 |
| 30 km/h | 55 → 19 | 111 → 46 | 85 → 23 | 164 → 52 |
| 50 km/h | 75 → 25 | 152 → 62 | 105 → 30 | 205 → 69 |
| 60 km/h | 74 → 25 | 153 → 65 | 105 → 32 | 208 → 73 |
| 90 km/h | 66 → 24 | 140 → 64 | 104 → 34 | 209 → 78 |
| 100 km/h | 65 → 24 | 136 → 63 | – | – |

Bei 60 km/h und 0,2 s Lenken mit **durchgehendem Gas während der ganzen Sekunde** sank der Versatz von 188 auf 79 cm. Die frühere Schätzung im Auftrag lag bei 181 cm. Beim Rangieren bleiben enge Kurven möglich. Bei 6 km/h ergeben sich im eingeschwungenen Zustand für die Bahn des Fahrzeugmittelpunkts weiterhin 9,07 m Wendekreisdurchmesser beim Sportwagen und 3,80 m beim Motorrad. Die äusseren Fahrzeugecken brauchen mehr Platz.

### Drehung und Lastwechsel

| Versuch bei 60 km/h, soweit nicht anders vermerkt | 0.8.0 | 0.9.0 |
| --- | ---: | ---: |
| Sportwagen nach 0,1 s Lenken | 0,56° | 0,52° |
| Derselbe Lenktipp nach insgesamt 1 s | 3,37° | 0,99° |
| Anteil der Drehung nach dem Loslassen | 83 % | 48 % |
| Durchgehend 0,6 s rechts lenken | 19,50° | 17,43° |
| Weitere Drehung in den ersten 0,2 s Gegenlenken | +1,94° | −0,23° |
| Restwinkel nach 0,6 s rechts und 0,6 s links | 4,40° | 0,96° |
| Handbremse und Lenken 0,3 s, Winkel bei Freigabe | 10,55° | 10,76° |
| Derselbe Drift nach insgesamt 1,6 s | 37,33° | 15,46° |
| Derselbe Drift mit 0,2 s Gegenlenken nach Freigabe | 19,29° | 10,06° |
| Drift ab 30 km/h nach 1,6 s | 15,44° | 12,33° |
| Drift ab 90 km/h bei Freigabe | 6,38° | 7,17° |
| Drift ab 90 km/h nach 1,6 s | 35,14° | 11,30° |
| Motorradschräglage nach 0,6 s rechts | 26,15° | 26,40° |
| Restneigung nach weiteren 0,6 s links und 0,6 s geradeaus | −0,10° | −0,03° |

Ohne Lenkeingabe blieb die seitliche Abweichung in der Geradeausfahrt bei null. Beim Sportwagen und beim Motorrad lagen die Wendekreise und die maximale Geschwindigkeit weiterhin innerhalb der bisherigen Vorgaben.

### Anfahren und Bremsen mit dem Sportwagen

| Messung | 0.8.0 | 0.9.0 |
| --- | ---: | ---: |
| Tempo nach 0,5 s Gas | 17,07 km/h | 10,30 km/h |
| 0 bis 30 km/h | 0,97 s | 1,17 s |
| 0 bis 50 km/h | 1,68 s | 1,87 s |
| 0 bis 60 km/h | 2,02 s | 2,20 s |
| 0 bis 100 km/h | 3,72 s | 3,88 s |
| Temporeduktion bei 0,1 s Bremse ab 60 km/h | 5,22 km/h | 2,81 km/h |
| Bremsweg ab 30 km/h | 2,36 m | 2,65 m |
| Bremsweg ab 50 km/h | 6,60 m | 6,91 m |
| Bremsweg ab 60 km/h | 9,52 m | 9,78 m |
| Bremsweg ab 90 km/h | 21,49 m | 21,36 m |
| Bremsweg ab 100 km/h | 26,54 m | 26,21 m |
| Standzeit bis zur Rückwärtsbewegung nach Bremsung aus 60 km/h | 0,20 s | 0,35 s |
| Rückwärtstempo eine Sekunde nach Bewegungsbeginn | 18,30 km/h | 14,36 km/h |

Die Standzeit und das Erreichen der Zielgeschwindigkeit werden am Ende des jeweiligen Simulationsbilds gemessen. Die anfangs geringere Bremskraft verlängert den Bremsweg im Stadtverkehr geringfügig. Bei dauerhaftem Bremsen kompensiert der höhere Enddruck diesen Effekt zunehmend. Die Werte sind Spielparameter ohne Aussage über reale Fahrzeuge.

### Fahrzeugklassen

| Modell in 0.9.0 | 0 bis 50 km/h | Bremsweg ab 60 km/h | Wendekreis bei 6 km/h |
| --- | ---: | ---: | ---: |
| Sportwagen | 1,87 s | 9,78 m | 9,07 m |
| Kleinwagen | 3,13 / 2,85 s | 11,04 m | 6,80 m |
| Schrägheck | 2,47 / 2,67 s | 10,51 m | 8,00 m |
| Limousine | 2,27 / 2,18 s | 10,30 m | 9,66 m |
| Kombi | 2,75 / 2,62 s | 10,66 m | 9,80 m |
| Kompakt-SUV | 2,90 s | 11,12 m | 8,69 m |
| Lieferwagen | 4,27 s | 12,10 m | 11,00 m |
| Motorrad | 1,93 s | 10,96 m | 3,80 m |

### Kamera und Zeitschritte

Beim Anfahren aus dem Stand für 1,25 s Gas geben, danach für 0,65 s ausschliesslich rechts lenken. In 0.8.0 drehten Fahrzeug und Kamera um 28,14° und 29,03°. In 0.9.0 sind es 24,20° und 15,92°. Der Rückstand von 8,28° lässt beim Einlenken einen Teil der Seite sichtbar. Eine Sekunde nach der Kurve beträgt er noch 0,04°.

| Messung in 0.9.0 | 30 Hz | 60 Hz | 120 Hz |
| --- | ---: | ---: | ---: |
| Sportwagen, 0,1 s Lenken ab 60 km/h | 25,25 cm | 25,21 cm | 25,14 cm |
| Motorrad, 0,1 s Lenken ab 60 km/h | 31,52 cm | 31,51 cm | 31,49 cm |
| Drift ab 90 km/h nach 1,6 s | 11,33° | 11,30° | 11,26° |
| Bremsweg ab 100 km/h | 26,205 m | 26,207 m | 26,213 m |
| Kamerarückstand beim Einlenken | 7,90° | 8,28° | 8,45° |

## Fahrten über eine Abschnittsgrenze

Chrome unter Windows mit Intel Arc und Direct3D 11, emuliertes Querformat mit 852 × 393 CSS-Pixeln und DPR 1. Beide Versionen liefen im lokalen Vite-Server. Für jeden Durchgang startete die Figur, das Motorrad oder der Sportwagen auf der Konstanzerstrasse westlich von x = −64 m mit vorgegebenem Tempo. Die weitere Bewegung erfolgte per W bzw. Umschalt + W. Je Fahrt wurden 48 Bilder mit 1/30 s Spielzeit erzeugt. Nach acht Anlaufbildern wurden 40 Bilder gemessen. Die Zeit umfasst den Spielschritt, Zeichnen und eine synchronisierende Pixelabfrage. Die automatische Auflösungsanpassung blieb aktiv.

| Fahrt | Median 0.8.0 | Median 0.9.0 | 95. Perzentil 0.9.0 | Zeichenaufrufe im Median 0.8.0 → 0.9.0 |
| --- | ---: | ---: | ---: | ---: |
| Gehen mit 12 km/h | 16,3 ms | 10,4 ms | 12,7 ms | 218 → 218 |
| Rennen mit 30 km/h | 13,5 ms | 11,0 ms | 12,8 ms | 217 → 217 |
| Motorrad mit 90 km/h | 13,7 ms | 18,3 ms | 27,2 ms | 244 → 244 |
| Sportwagen mit 100 km/h | 15,9 ms | 17,8 ms | 30,8 ms | 220 → 221 |

Die kurzen Stichproben schwanken mit der Rechnerauslastung. Der höchste Einzelwert bei 100 km/h lag bei 154,6 ms in 0.8.0 und 209,2 ms in 0.9.0. Die schnelleren Fahrten überschritten teils deutlich die 16,7 ms für 60 Bilder pro Sekunde. Eine konstante Bildrate ist damit nicht belegt. Es gab weder WebGL-Fehler noch Lücken in der Kollisionsabdeckung. Die drei statischen Schattenkarten blieben auf ihrem weltfesten Texelraster. Der Audiokontext lief, gemessen wurden höchstens drei aktive Motoren. Die Bildfolgen zeigten bei hohem Tempo in 0.8.0 ein abgeschnittenes Heck bzw. Hinterrad. Die Nachführung in 0.9.0 berücksichtigt die Zeitverzögerung der Blickpunktdämpfung und lässt in beiden Fällen wieder Abstand zum unteren Bildrand.

Bei einer separaten Speicherprüfung wechselte die Position fünfmal von der Konstanzerstrasse bei x = −210 m über x = −64 m zurück zur Station. Nach vollständigem Kachelaufbau und expliziter Speicherbereinigung meldete Chrome bei der fünften Rückkehr 127,7 MiB JavaScript-Heap in 0.8.0 und 131,6 MiB in 0.9.0. Von der vierten zur fünften Rückkehr wuchs der Heap der neuen Version noch um rund 54 KiB. In beiden Versionen blieben ab der zweiten Rückkehr jeweils 233 WebGL-Geometrien, 112 Texturen, 58 aktive und 158 entfernte Abschnitte sowie zwei hörbare Motorquellen erhalten. Der kurze Versuch erfasst keinen GPU-Speicher und schliesst langsames Speicherwachstum nicht aus.

Die lokalen Prüfprotokolle und Aufnahmen liegen unter `.tools/v090/physik/`. Ein echtes iPhone und Safari wurden hier nicht geprüft.

## Frühere Abstimmung vor der Umstellung

Alle Steuerparameter stehen in [config.js](../src/config.js). Winkel sind intern in Radiant, Zeiten in Sekunden und Geschwindigkeiten in m/s angegeben.

- **Lenkung**. [driving.js](../src/driving.js) begrenzt den Radwinkel mit `lock` und `cornerSpeed`. Die Zeit der aktuellen Lenkrichtung steuert den Übergang von `initialLock` zum vollen Ausschlag zwischen `steeringStart` und `progression`. Die Begrenzung nimmt zwischen `steeringLow` und `steeringHigh` zu. Die beiden Raten `steering` und `returnRate` steuern den zeitlichen Verlauf des Vorderradwinkels. `steeringRatio` gilt für Innenraum und Hände.
- **Reifen**. [car.js](../src/car.js) berechnet die Seitenkräfte an beiden Achsen, das Drehmoment und den seitlichen Geschwindigkeitsanteil getrennt. `turnAssist`, `centreAssist` und `counterAssist` unterstützen Einlenken, Loslassen und Gegenlenken. `assistDuration` begrenzt die Nachwirkung. Bei Aufprallen haben Kontaktimpulse Vorrang. Die Handbremse lässt hinten je Klasse den Anteil `driftGrip` übrig. `handbrakeRelease` bestimmt den Wiederaufbau der Haftung.
- **Pedale und Drehzahl**. `throttleRise`, `brakeRise` und `reverseRise` bestimmen, wie rasch die Pedale Kraft aufbauen. `DYNAMICS.reverseDelay` und `SCOOTER.pushDelay` halten nach einer Bremsung den Stillstand. Beim bereits parkierten Fahrzeug beginnt das Rangieren direkt. Das Getriebe verwendet weiter die neun Übersetzungsprofile aus `GEARS`. Die Motorlast folgt dem Gaspedal und fällt beim Schalten kurz ab.
- **Federung**. `pitchGain` und `rollGain` steuern Nick- und Wankbewegung. `suspensionRate` und `bodyDamping` bestimmen je Modell die Rückkehr zur Ruhelage. Die Federung über den einzelnen Rädern folgt weiterhin [roadSurface.js](../src/roadSurface.js). `SURFACES.unevenness` ergänzt auf Pflaster, Kies und Gras ein ortsfestes Höhenprofil von höchstens 3, 7 und 12 mm. Die Raddrehung berücksichtigt Weg, Kurveninnenseite, Radwinkel und blockierende Hinterräder. Die dynamischen Kräfte verändern keine gemeinsamen Modellgeometrien.
- **Motorrad**. [scooter.js](../src/scooter.js) begrenzt die Querbeschleunigung über `lateralGrip` und den Reibwert. Die Schräglage folgt Geschwindigkeit und Drehgeschwindigkeit mit getrennten Raten für Einlenken und Aufrichten. `maxLean` begrenzt die Bewegung. Beim Schieben bleibt die Maschine aufrecht.
- **Kamera**. [camera.js](../src/camera.js) mischt die Nachführraten `followVehicle` und `followStraight` je nach aktueller Kurve. `driftFollow` gewichtet die tatsächliche Bewegungsrichtung. `bikeLean` führt den Blick beim Neigen der Maschine seitlich mit. `speedDistance`, `brakeDistance`, `driveFov` und `driveAhead` begrenzen Abstand, Bremsbewegung, Sichtfeld und Vorhalt. `CAMERA.reverseThreshold` und `CAMERA.reverseDelay` lassen kurze Richtungswechsel beim Parkieren aus. Die Feder mit `impactSpring` klingt nach kurzen Stössen ab. Die Wandprüfung berücksichtigt auch diese Bewegung. Die Fahrgastkamera der Busse bleibt getrennt.
