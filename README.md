# Kreuzlingen Open World 1.0.0

Ein kleines 3D-Spiel zum Erkunden der Umgebung rund um die Tamoil-Tankstelle an der Konstanzerstrasse 35 in Kreuzlingen TG. Die Figur startet vor der Station. Geradeaus geht es zwischen den Zapfsäulen in den offenen avec-Shop. Du kannst dich im Schweizer Teil des 1’000-m-Kreises frei bewegen. Hinter den geschlossenen Zollschranken sind Strassen und Häuser von Konstanz sichtbar. Links vom Startpunkt steht der silbergraue Ford Mustang Foxbody 5.0 V8 von 1989 mit geöffnetem Verdeck. Gehe an die Fahrerseite und tippe auf **Einsteigen** oder drücke **E**.

**A7 bis Müllheim und zurück.** Fahr vom Autobahnzoll am Euregiokreisel Kreuzlingen Nord Richtung Girsbergtunnel. Folge den grünen Schildern nach Müllheim. Bei der Verzweigung Grüneck (Nr. 5) leiten dich die Bodenpfeile auf die Rampe. Die beiden engen Linkskurven führen unter den A7-Brücken hindurch zurück Richtung Kreuzlingen. Die Kartenachsen messen ab dem Zoll rund 15,77 km hin und 15,78 km zurück. Du kannst die ganze Strecke ohne Ladebildschirm fahren. Die übrigen Abzweigungen bleiben Kulisse.

![Start vor dem Tamoil-Shop im Querformat, Version 0.4](docs/querformat.png)

## Spielstart

Beim Öffnen der Seite läuft das 15-sekündige Intro einmal. Es startet stumm. Mit **Ton einschalten** hörst du die Tonspur des Videos. Falls der Browser den automatischen Start sperrt, tippe auf **Intro abspielen**. Mit **Überspringen** oder **Esc** kommst du direkt ins Spiel. Die Leertaste und die Eingabetaste funktionieren ebenfalls, solange keine Schaltfläche ausgewählt ist.

Während des Films lädt die Spielwelt im Hintergrund. Nach dem Intro startet die Figur an der Tamoil. **Zurück zur Tankstelle** wiederholt den Film nicht. Bei einem Videofehler startet das Spiel auch ohne Intro. Der Webbuild liefert [das Video](src/intro.mp4) separat aus, die lokale Einzeldatei enthält es bereits.

## Sitzen, Liegen und Anlehnen

Gehe zu Fuss vor einen freien Platz und schau ihn an. Drücke **E** oder tippe auf die eingeblendete Aktion. Zum Aufstehen oder Aufrichten drückst du nochmals **E**, tippst auf die Folgetaste oder bewegst die Figur mit **WASD** bzw. dem Joystick. Mit der Maus oder einem zweiten Finger kannst du dich dabei umschauen. Bei einem Tisch findest du den Zugang meist seitlich, am Beckenrand vom trockenen Boden aus.

- **Direkt am Start** kannst du dich am hinteren Kotflügel des parkierten Mustangs anlehnen und am Heck abstützen. An der Fahrertür steigst du weiterhin ein. Probiere im Tamoil-Shop auch den Stehtisch aus.
- **Am Bärenplatz** haben alle vier Bänke je drei Plätze. Schau zum linken, mittleren oder rechten Teil einer Bank. Auch Passanten können sich hier setzen und nach dem Bus schauen.
- **Am Dreispitz** gibt es Parkbänke, Mauern und Stufen. Im Saal erreichst du die Stühle an den Gängen und die Klavierbank auf der Bühne. Im Foyer kannst du dich an den Theken abstützen.
- **Auf Schloss Bernegg** kannst du im Salon sitzen, im Schlafzimmer auf der Bettkante Platz nehmen oder dich von der anderen Seite hinlegen. Weitere Ziele sind die Sauna, die Dachterrasse und die Liegen im Garten.
- **Im Bad Egelsee** kannst du auf der Tribüne sitzen oder am Rand der drei Becken die Beine ins Wasser halten.

Die Welt enthält **706 feste Sitzplätze, 104 Liegeplätze und 40 Stellen zum Anlehnen oder Abstützen**. Geeignete Hauswände und stillstehende Autos kommen situationsabhängig dazu. Die [Übersicht der interaktiven Orte](docs/Interaktive-Orte.md) enthält die Aufteilung, die Regeln für NPCs, die technischen Grenzen und den Prüfbericht.

## Schloss Bernegg an der Berneggstrasse 6

Das Schloss liegt rund **915 m Luftlinie südwestlich der Tamoil**. Die Kieszufahrt auf der Südseite führt zum beschrifteten Flügeltor. Es öffnet sich beim Näherkommen. Fahre langsam über den Vorplatz zur Garage links vom Haupteingang. Das Rolltor öffnet für Fahrzeuge automatisch und schliesst nach dem Aussteigen, wenn der Durchgang frei ist. Zu Fuss kannst du das Rolltor von beiden Seiten mit **E** oder der eingeblendeten Taste bedienen.

Vom Vorplatz aus steht links die **Harley-Davidson V-Rod Custom** und rechts der **Lamborghini Huracán Performante**. In der Mitte kannst du dein bisheriges Auto parkieren. Geh seitlich zum gewünschten Fahrzeug und drücke **E** oder tippe auf **V-Rod fahren** bzw. **Huracán fahren**. Fahre langsam geradeaus aus der Garage und lenke auf dem Vorplatz zum Flügeltor. Beide Fahrzeuge bleiben dort, wo du sie abstellst. **Zurück zur Tankstelle** stellt sie wieder in die Schlossgarage.

Die offene Halle verbindet Salon, Küche, Fitnessraum, Garage und Garten. Die Treppe führt zur Suite, zur Sauna und zum Billardtisch. Gehe oben seitlich zur Vorderseite der Halle zurück. Der zweite Treppenlauf beginnt über dem ersten und führt zur Dachterrasse mit Whirlpool. Im Gartenpool schwimmst du wie im Bad Egelsee. Mit **Shift** oder der Schwimmtaste wirst du schneller. An allen vier Seiten gelangst du wieder an Land. Der Helikopterlandeplatz ist zu Fuss erreichbar.

Das [Spielmodell](src/models/bernegg.glb) ist eine freie Interpretation des Schlosses. Der Inventarpunkt liegt im Mitteltrakt, vier Meter westlich des Modellursprungs. Der Westgarten ist schmaler als im Blender-Entwurf, damit das Ökonomiegebäude und die Strasse frei bleiben. Die Beckentiefe von 2 m ist ein Spielwert. Für einen erneuten Export aus der lokalen Arbeitsdatei dient `node scripts/berneggExport.mjs ".tools/Bernegg/Lieferung/Schloss Bernegg.blend" "Pfad/blender.exe"`. Die Geländeanschlüsse stehen in [berneggSite.js](src/berneggSite.js).

### MH-6M Little Bird und Fallschirm

Im Schlossgarten neben dem Pool steht der **MH-6M** auf dem weissen H. Geh an eine der beiden Cockpitseiten und drücke **E** oder tippe auf **MH-6M fliegen**.

| Aktion | Tastatur | Touchscreen |
| --- | --- | --- |
| Abheben und steigen | Leertaste halten, bis der Rotor hochgedreht hat | **Steigen** halten |
| Vorwärts, rückwärts und drehen | **W/S** und **A/D** | Joystick links |
| Sinken und auf einer freien, ebenen Fläche landen | **Shift** halten | **Sinken** halten |
| Am Boden aussteigen oder ab 10 m Höhe abspringen | **E** | **Aussteigen** oder **Abspringen** |
| Schirm früh öffnen | **E** im freien Fall | **Schirm öffnen** |
| Mit dem Schirm lenken, beschleunigen oder bremsen | **A/D**, **W** oder **S** | Joystick seitwärts, nach vorn oder nach hinten |

Lass die Steuerung los, um im Schwebeflug zu bleiben. Der Flugbereich endet an der Schweizer Grenze und am 1’000-m-Kreis. Für den Absprung brauchst du seitlich und unter dem Helikopter genug Platz. Der Fallschirm öffnet sich nach kurzem freien Fall automatisch, bei geringer Höhe früher. Nach dem Aufsetzen gehst du wieder zu Fuss.

Beim Absprung fliegt derselbe Helikopter selbstständig zum Schloss zurück. Ist der Landeplatz besetzt, wartet er darüber. Nach einer manuellen Landung bleibt er dort stehen, wo du aussteigst. **Zurück zur Tankstelle** stellt ihn wieder auf das H.

Die Flugwerte stehen in [config.js](src/config.js) unter `FLIGHT`. Für den erneuten Export aus der lokalen Datei `.tools/MH-6/MH-6M_Little_Bird.blend` dient `node scripts/littleBirdExport.mjs "Pfad/blender.exe"`. Zum Spielen genügt das mitgelieferte [Modell](src/models/littleBird.glb).

## Konzertsaal im Dreispitz

Geh an der **Pestalozzistrasse** die breite Freitreppe hinauf. Auf der Esplanade liegt rechts die lange Glasfront. Durch die beiden offenen Eingänge kommst du ohne Tastendruck ins Foyer und durch die gegenüberliegenden Doppeltüren in den Saal.

- **Bühne** – Geh im Mittelgang bis vor die Bühne. Rechts neben der Bühnenkante führen fünf Stufen zum Konzertflügel.
- **Galerie** – Geh zurück ins Foyer und mit der Glasfront zu deiner Linken bis ans Ende. Rechts hinter der Garderobe beginnt die Treppe. Oben geht es links zurück zu den drei Seitenlogen und weiter zur breiten Galerie gegenüber der Bühne.

Auf der Esplanade und im Saalbau kannst du die bisherige Kreisgrenze zu Fuss überschreiten. Das Gebäude bleibt durchgehend geladen, während du zwischen den Geschossen wechselst. Die Grenzen für Fahrzeuge und den Flugbereich bleiben unverändert.

## Bad Egelsee an der Hauptstrasse 88a

Vom Tamoil-Start sind es zu Fuss rund 1,4 km über Finkernweg, Schützenstrasse, Löwenkreisel und Bärenkreisel. Folge ab dem Bärenkreisel der Hauptstrasse nach Südosten. Biege beim Schild **Bad Egelsee 88a** rechts in den Hof ein. Die Glastür liegt rechts unter dem Vordach. Der Eingang liegt im Spiel rund 41 m ausserhalb des 1’000-m-Kreises. Nur zu Fuss kannst du hier der Hauptstrasse bis zum Zugang folgen und das ganze Bad betreten. Für Fahrzeuge gilt beim Egelsee die bisherige Grenze.

Schau zur Tür und drücke **E** oder tippe auf die angezeigte Aktion. Geh am Empfang vorbei, die Treppe zu den Garderoben hinunter und unten rechts durch den Durchgang. Hinter den Glastüren liegt das Sportbecken. Über die Galerie und die seitlichen Treppen der Tribüne kommst du ebenfalls ans Wasser. Am anderen Ende der Tribüne führt der verglaste Gang am Bistro vorbei ins Familienbad. Die Türen behalten ihre Stellung, bis du sie wieder schliesst oder zur Tankstelle zurücksetzt.

Geh oder spring ins Wasser. Im Planschbecken und im flachen Teil des Erlebnisbeckens watest du. Im tiefen Wasser beginnt die Figur von selbst zu schwimmen. Ohne Eingabe tritt sie Wasser und hält den Kopf über der Oberfläche. Mit **Shift** oder dem Schwimmsymbol schwimmst du schneller. Zum Aussteigen steuerst du auf einen freien Beckenrand zu und hältst die Richtung. Im Familienbad kannst du von beiden Podesten springen. Die Röhrenrutsche gehört zur Kulisse.

## Selbstständige Tagesabläufe

**An der Tamoil zuschauen.** Bleib nach dem Intro seitlich neben dem Weg zum Eingang. Der Passant im roten Oberteil kommt vom Trottoir und erreicht die Tür bei freiem Weg nach ungefähr einer halben Minute Spielzeit. Er geht zu den Auslagen, stellt sich an der Kasse an und kann draussen trinken. Der Mitarbeiter unterbricht dafür seinen Rundgang. Auch der Motorradfahrer und weitere Kunden benutzen dieselbe Kasse. Manche Besucher schauen sich nur um.

**In der Stadt.** Beobachte die Bänke am Bärenplatz, das Busdach beim Bahnhof, den Parkweg am Dreispitz oder die Terrassen an der Hauptstrasse. Alle 35 vorhandenen Personen haben eigene Vorlieben. Ein kurzer Halt lässt ihr längerfristiges Ziel bestehen. Ein interner Tag dauert 30 Minuten laufende Spielzeit. Sonnenlicht und Uhr am Bärenplatz bleiben unverändert.

**Entwicklungsansicht.** Hänge `?npcDebug=1` an die Adresse an. Mit `?npcDebug=1&npcId=0` verfolgst du gezielt den ersten Kunden, mit `npcId=31` den Mitarbeiter. Die [Dokumentation der Tagesabläufe](docs/NPC-Tagesablaeufe.md) enthält alle Profile, die überprüften Wege, Testergebnisse und Grenzen.

## Persönliche Erinnerungen

Alle 35 Personen erinnern sich während der laufenden Partie an eigene Erlebnisse und beobachtete Vorfälle. Wer dich häufig sieht, erkennt dich schneller. Wie jemand reagiert, hängt von den Begegnungen und vom eigenen Charakter ab. Manche schauen kurz her und entspannen sich, andere beobachten dich länger, weichen früher aus oder lassen einen Sitzplatz frei. Eine alte Erinnerung löst keinen Angriff aus.

**Am Preispylon ausprobieren.** Geh im Blickfeld der Dame langsam und mit etwas Abstand vorbei. Verlasse ihr Blickfeld für mindestens sechs Spielsekunden. Komm wieder, drücke mehrmals für etwa eine Sekunde in ihre Richtung und tritt dazwischen jeweils einen Schritt zurück. Entferne dich nochmals und achte bei deiner Rückkehr auf ihren Kopf, die Schultern und die Hand mit der Zigarette. Mehrere spätere ruhige Besuche können ihr Misstrauen mindern.

**Am Fussgängerstreifen.** Halte früh vor dem Streifen an, wenn jemand queren möchte, und warte, bis die Person deine Spur ganz überquert hat. Sie kann sich den gewährten Vortritt beim konkreten Auto merken. Für eine persönliche Zuordnung muss sie auch den Lenker erkennen können. Eine Hupe oder der Blick auf das Heck reicht dafür nicht.

**Gedächtnis prüfen.** Hänge `?npcDebug=1&npcId=30&memory=1` direkt an die Adresse oder an `Kreuzlingen.html` an. Die Nummern 0, 15, 31 und 32 zeigen den ersten Kunden, die Person vom Bärenplatz, den Mitarbeiter und den Motorradfahrer. Im normalen Spiel bleibt die Anzeige verborgen. Eine Pause hält die Zeit an. «Zurück zur Tankstelle» und das Neuladen des Spiels löschen die Erinnerungen. [Ereignisse, Zeitspannen und Prüfergebnisse](docs/NPC-Gedaechtnis.md) sind separat dokumentiert.

## Grüssen und gemeinsame Wege

Schau eine freie Person im Stehen, beim Gehen oder von einem Sitzplatz aus an. Drücke **G** oder tippe auf die Handtaste **Grüssen**. Die Taste erscheint auf dem Touchscreen bei einem geeigneten Gegenüber in höchstens 6,2 m Entfernung. Winkt dir jemand zuerst zu, kannst du innerhalb von gut drei Sekunden antworten. Du kannst auch einfach weitergehen. Die Maus, der Joystick, **E** und die Fausttaste behalten ihre Funktionen.

**Am Start** sitzt die Dame am Preispylon rechts von der Blickrichtung zum Shop. Stell dich auf die Seite vor ihrem Rollator und schau zu ihr. Bei einem ersten friedlichen Besuch nickt sie, bei Vertrautheit winkt sie mit der freien rechten Hand. Ein früherer Angriff kann sie noch lange auf Abstand halten. Wiederholtes Drücken bringt keine weiteren Vertrauenspunkte.

**An der Weiherstrasse** gehen die beiden Bekannten #4 und #5 auf dem Trottoir gegenüber der Tankstelle zur Bank. Beim geprüften Spielstart sassen sie nach rund 22 Spielsekunden nebeneinander. Nach rund 37 Sekunden stand die erste Person wieder auf. Auf den Trottoirs, am Bahnhof und im Umfeld der Haltestellen können sich auch andere Bekannte treffen. Wer Zeit und Platz hat, bleibt für ein Gespräch mit Gesten stehen oder geht gemeinsam weiter.

Mit `?npcDebug=1&npcId=4&social=1` am Ende der Spieladresse siehst du Partner, Geste, Beziehung und gemeinsames Ziel. Für die Dame nimm `npcId=30`. Die [Dokumentation zu Phase 4](docs/NPC-Sozialverhalten.md) beschreibt die Regeln, Testorte, Messergebnisse und Grenzen.

## Alltag, Hupe und Gegenwehr

**Unterwegs.** Einzelne Passanten schauen sich um. Wer wartet, blickt gelegentlich aufs Handgelenk. Beim Paar wechseln sich Gesten und Nicken ab. Vor dem Queren hat der Blick auf den Verkehr Vorrang. Leichter Wind bewegt die Baumkronen und Sträucher. Beim Pausieren bleiben auch die Blätter stehen.

**Hupen.** Drücke im Auto oder auf dem Motorrad **H** oder tippe auf die Huptaste über der Lenkung. Ein Druck löst einen kurzen Ton aus. Nahe Passanten schauen her, weichen zurück oder heben die Hand. Lenker können kurz vom Gas gehen, wenn du vor ihnen bist. Hupst du von hinten, schauen sie in den Spiegel. Busfahrgäste können nicht hupen.

**Zurufe.** Wer einen Schlag oder Tritt abbekommt, kann sich hörbar beschweren. Das gilt auch, wenn ein Auto zu knapp vorbeifährt, jemand in der Nähe hupt oder du länger gegen eine Person läufst. Zum Ausprobieren kannst du knapp eine Sekunde gegen den stehenden Mitarbeiter laufen. Blosses Danebenstehen reicht nicht. Insassen und Bewusstlose bleiben still. Der Zuruf allein löst keinen Kampf aus.

Die männlichen NPCs teilen sich sechs Aufnahmen. Das Spiel wählt bei jedem Zuruf zufällig einen noch ungespielten Spruch. Sobald alle sechs zu hören waren, beginnt eine neue Runde ohne direkte Wiederholung. Weibliche NPCs reagieren vorerst nur mit ihren gewohnten Bewegungen. Für ihre Aufnahmen ist in [npcVoices.js](src/npcVoices.js) die Gruppe `female` vorgesehen. Die [Stimmgruppe](src/personality.js) bleibt beim Ein- und Aussteigen erhalten.

Unter `NPC_VOICE` in [config.js](src/config.js) kannst du die vier Auslöser in `triggers` einzeln abschalten und über `silent` einzelne [Personen-IDs](src/personality.js) ausnehmen. Mit `silent: Object.freeze([31])` bleibt zum Beispiel der Tamoil-Mitarbeiter still.

| Auslöser | Voreinstellung |
| --- | --- |
| `hit` | Nur die tatsächlich im Nahkampf getroffene Person kann rufen. |
| `pass` | Ab 12 km/h und höchstens 95 cm von der Fahrzeugseite bis zur Körpermitte. Gilt auch für Verkehrsautos und Rückwärtsfahrt. |
| `horn` | Wahrgenommenes Hupen oder Klingeln aus höchstens 5 m Entfernung. |
| `crowd` | Mindestens 0,85 s auf dieselbe Person zudrängen, höchstens 72 cm zwischen den Körpermitten. |

Die [Auswahl](src/npcReactions.js) lässt jeweils eine Person sprechen. Zwischen zwei Zurufen liegen mindestens 5 s, für dieselbe Person mindestens 16 s. Die Stimme folgt der Person, wird mit dem Abstand leiser und verstummt bei 38 m. Zum Regeln der Lautstärke dient **Effekte** im Pausenmenü.

**Ausweichen.** Sobald jemand zum Schlag oder Tritt ausholt, bleibt die Richtung fest. Weiche zur Seite oder nach hinten aus. Wer die Hände wieder hebt, kann erneut angreifen. Auch mehrere direkt getroffene Personen können sich gleichzeitig wehren. Insassen bleiben geschützt. Eine Hupe, ein Unfall, das Beobachten eines Kampfes oder ein verfehlter Schlag lösen keine Gegenwehr aus.

**Lebenspunkte.** Du startest mit 100 HP. Jeder Gegentreffer kostet 20 HP. Die Anzeige erscheint unter dem Strassennamen. Bei 0 HP geht die Figur kurz in die Knie. Nach 2,5 Sekunden steht sie mit 100 HP am selben Ort wieder auf. Ein Fahrzeugwechsel erhält die HP. «Zurück zur Tankstelle» stellt sie vollständig wieder her.

## Neu in Version 1.0.0

**Entspannter fahren.** Tippe bei Stadttempo kurz auf **A** oder **D** oder bewege den Daumen leicht zur Seite. Wenn du länger lenkst, steht dir weiterhin der volle Lenkeinschlag für das jeweilige Tempo zur Verfügung. Unter Gas nehmen die Autos in engen Kurven etwas Leistung zurück, damit die Reifen die Spur besser halten. Zum Driften lenkst du ein und ziehst die Handbremse. Gegenlenken wirkt schneller. Die Kamera folgt früher in die Kurve.

**Unfälle.** Ein seitlicher Treffer am Rad kann den Wagen zur Seite ziehen lassen. Nach einem sehr schweren Frontaufprall kann der Motor ausfallen. Die Ganganzeige zeigt dann **Aus**. Wenn das Auto an einer Kante hängen bleibt oder seitlich gerammt wird, kann es sich überschlagen. Warte, bis es ruhig liegt, und drücke **E** oder tippe auf **Aussteigen**. Das Spiel sucht einen freien Weg neben dem Wagen. Sind alle Wege versperrt, kannst du im Pausenmenü **Zurück zur Tankstelle** wählen. Dabei werden die Fahrzeuge repariert.

**Verkehr und Passanten.** Die Lenker bremsen früher, wenn du ihre Spur kreuzt oder einscherst. Sie halten unterschiedlich viel Abstand und fahren nach einem Halt zeitversetzt an. Passanten können einem rutschenden Auto ausweichen und ihm nachschauen. Nach einem Unfall steigen Lenker bei freiem Ausweg aus dem liegen gebliebenen Wagen und gehen auf Abstand. An Haltestellen wenden sich wartende Personen dem Bus zu.

Der [Fahrbericht](docs/Fahrphysik.md) enthält die Vergleichsfahrten, die Grenzen der Simulation und die Prüfungen für Unfälle und Verkehr.

## Neu in Version 0.9.0

**Fahren.** Für eine kleine Spurkorrektur kurz lenken. Hältst du länger, schlagen die Vorderräder stärker ein. Der Mustang hat Hinterradantrieb und fünf automatisch geschaltete Gänge. Unter Last kann das Heck in der Kurve ausbrechen. Beim Bremsen baut sich der Druck auf. Für einen Drift lenkst du ein und hältst kurz die Handbremse. Beim Loslassen greift die Hinterachse wieder. Die Kamera lässt den Wagen in die Kurve eindrehen und folgt mit etwas Abstand. Der [Fahrbericht](docs/Fahrphysik.md) zeigt die neuen Messwerte für alle Autos und das Motorrad.

**Mit dem Daumen lenken.** Links unten zeigt der helle Knopf die Stärke deiner Eingabe an. Die Mitte ist neutral. Du kannst von einem Pfeil zum anderen und vom Gas zur Bremse gleiten, ohne abzusetzen. Mit weiteren Fingern kannst du die Handbremse halten und gleichzeitig die Kamera schwenken.

**Einsteigen.** Hände und Füsse folgen den Kontaktpunkten des jeweiligen Modells. Der [Ausstieg](docs/Einstieg.md) hat eine eigene Bewegung. Beim Übernehmen läuft der Motor weiter. Hältst du während des Einstiegs bereits Gas, fährt der Wagen nach dem Schliessen der Tür an.

**Zu Fuss.** Die Figur fängt Richtungswechsel und Landungen mit dem Körper ab. Bei einer Schlagfolge bleibt sie in Deckung. Die sechs Varianten hängen von Abstand, Bewegung und den letzten Schlägen ab. [Bewegungen und Reaktionen](docs/Animationen.md) erklären die Standfüsse, die Trefferfenster und das Verhalten der Umstehenden.

**Am Zoll.** Von Emmishofen und der Hauptstrasse aus siehst du über die geschlossenen Schranken nach Deutschland. Die [Geländedokumentation](GELAENDE.md) beschreibt die zusätzlichen Höhenpunkte und die Trennung von Kulisse und begehbarer Fläche.

**Unfälle.** Ein Streifkontakt lässt das Fahrzeug an der Wand entlanggleiten. Ein schräger Treffer kann es drehen. Bei einem schweren Motorradunfall mit freiem Platz rutschen Fahrer und Maschine getrennt weiter. Geh nach dem Aufstehen zur Maschine und verwende **E** oder die Fahrzeugtaste, um sie aufzurichten und wieder aufzusteigen. Ist der Platz zum Aufrichten blockiert, bleibt die Aktion gesperrt.

**Schäden.** Die 14 Autos haben getrennte Bereiche für Front, Heck, Seiten, Türen, Glas, Leuchten und Motor. Von Stufe 0 bis 4 entstehen zuerst Kratzer und Dellen, später lockere und abgerissene Teile. Ein beschädigter Motor verliert bis zu 42 Prozent Antriebskraft. Beide Motorräder können ihre Spiegel verlieren und Schäden an Licht und Verkleidung behalten. Der Zustand bleibt bei Wechseln von Fahrzeug und Kartenabschnitt erhalten. **Zurück zur Tankstelle** repariert alle Fahrzeuge und entfernt lose Teile und Spuren. Beim Schliessen der Seite endet die Sitzung.

**Personen.** 20 Passanten und zwölf Lenker verwenden zwölf selbst modellierte Grundfiguren mit unterschiedlichen Gesichtern, Kleidern und Körpergrössen. Beim Aussteigen bleibt der Lenker dieselbe Person. Personen in der Nähe reagieren unter anderem auf Aufpralle und Schläge. Beim Sturz folgen Kopf, Arme und Beine der Stossrichtung.

### Wie die Fahrphysik arbeitet

Die [Lenkung](src/driving.js) reagiert beim Rangieren direkt und in Fahrt progressiv. Die [Reifenphysik](src/tyres.js) berechnet die Kräfte an allen vier Rädern einzeln. Lastwechsel, Schlupf, Gang, Drehzahl und Lenkung entwickeln sich in kleinen Zeitschritten. [Bodenkontakte](src/roadSurface.js) steuern jedes Rad einzeln. Der Reibwert hängt vom Belag unter dem jeweiligen Rad ab. Die vorhandene Physik nutzt weiter die Höhenraster, Brücken, Fahrzeuge und Kollisionsflächen der Stadt. Bei einem [Überschlag](src/rollover.js) drehen sich Karosserie und Sitz zusammen. Ein vereinfachter Kollisionskörper erfasst Seiten, Dach und Unterboden.

[Kontaktpunkt und Impuls](src/vehicleContacts.js) bestimmen zusammen mit Masse und Relativbewegung den [lokalen Schaden](src/vehicleDamage.js). Die Darstellung verändert private Kopien der betroffenen Geometrien und projiziert Kratzer und Glassprünge auf deren Oberfläche. [Fahrspuren, Partikel und lose Teile](src/vehicleEffects.js) haben feste Obergrenzen. Die vereinfachten Fernmodelle zeigen die Dellen nicht. Beim Annähern erscheint wieder der gespeicherte Zustand.

## Fahrzeugwechsel und Stadtverkehr

**E-Scooter.** Drei stehen beim Bahnhof vor dem avec neben dem Fussgängerstreifen und drei am Bärenplatz gegenüber dem Busperron auf der Parkseite. Geh neben das Trittbrett und drücke **E** oder tippe auf **E-Scooter fahren**. Mit **W** beschleunigst du bis 20 km/h, mit **A/D** lenkst du. **S** bremst und schiebt den Roller anschliessend mit bis zu 3 km/h zurück. Auf dem Handy dienen die Lenkfläche und die beiden Pedale dazu. Die Huptaste oder **H** betätigt die Klingel. Halte zum Absteigen an und lass seitlich Platz. Der Roller bleibt dort, bis du ihn wieder nimmst oder das Spiel zurücksetzt.

**Audi und Mercedes.** Der kobaltblaue Audi S6 Avant (TG 670931) und der silberne Mercedes-AMG GT Black Series (TG 813752) starten mit je einem eigenen Lenker auf der Konstanzerstrasse in entgegengesetzter Richtung.

**Auto übernehmen.** Geh an die Fahrertür eines stehenden oder langsam rollenden Autos. Drücke **E** oder die Fahrzeugtaste. Bei höchstens 1,35 m/s (knapp 5 km/h) bremst der Wagen ab. Die Spielfigur geht zur Tür und öffnet sie. Der bisherige Lenker steigt aus und weicht zurück. Je nach Persönlichkeit eilt er weg oder gestikuliert aus sicherer Entfernung. Erst nach dem Ausstieg setzt sich die Spielfigur ans Steuer. Mit **W/S** gibst du Gas, bremst und fährst rückwärts, mit **A/D** lenkst du. Die Leertaste betätigt die Handbremse. Zum Aussteigen hältst du an und drückst nochmals **E**. Eine freie Seite und Platz für die Tür sind nötig. Bei leerem Wagen kannst du auch von rechts einsteigen. Ein verlassenes Verkehrsauto bleibt am Abstellort, auch wenn du zur Station zurückkehrst.

**Motorrad rangieren.** Halte nach dem Bremsen **S** oder das Bremspedal gedrückt. Die Figur schiebt die Maschine mit den Füssen bis 5 km/h rückwärts. Du kannst dabei lenken. Auf freier Strecke erreicht das Motorrad rund 290 km/h, der Mustang 220 km/h. Bei einer Übernahme kannst du den Audi bis etwa 270 km/h und den AMG bis etwa 320 km/h ausfahren. Die KI hält sich weiterhin an ihre Streckenvorgaben. Das Postauto 923 Altnau und die beiden lokalen Linienbusse kannst du als Fahrgast benutzen.

### Fahrzeugbestand

Zwölf Verkehrsautos, der Mustang, der Huracán, die beiden Motorräder, sechs E-Scooter und das Postauto sind dauerhaft vorhanden. Bei der ersten Annäherung an den Bärenplatz kommen die beiden bisherigen lokalen Busse hinzu. Dann verwaltet die Simulation insgesamt 25 Strassenfahrzeuge. Die folgenden Werte beschreiben die Spielerfahrt. Im Stadtverkehr fahren die Lenker langsamer.

| Modell | Anzahl | Länge | Masse in kg | Antrieb in m/s² | Spitze in km/h |
| --- | ---: | ---: | ---: | ---: | ---: |
| Kleinwagen | 2 | 3,58 m | 1’020 / 970 | 5,4 / 5,9 | 81 / 84 |
| Schrägheck | 2 | 4,08 m | 1’210 / 1’280 | 6,8 / 6,3 | 91 / 89 |
| Limousine | 2 | 4,67 m | 1’540 / 1’480 | 7,4 / 7,7 | 97 / 98 |
| Kombi | 2 | 4,76 m | 1’620 / 1’570 | 6,1 / 6,4 | 93 / 95 |
| Kompakt-SUV | 1 | 4,37 m | 1’710 | 5,8 | 90 |
| Lieferwagen | 1 | 4,84 m | 2’130 | 4,1 | 78 |
| Audi S6 Avant | 1 | 5,12 m | 2’050 | 8,8 | 100 |
| Mercedes-AMG GT Black Series | 1 | 4,84 m | 1’650 | 10,8 | 100 |

Die [Fahrwerte](src/config.js) sind Spielparameter. Die zwölf [Verkehrsautos](src/vehicleModels.js) haben bewegliche Türen, rotierende Räder, lenkende Vorderräder, Innenräume, Lichtsignale und fiktive TG-Kontrollschilder. Gemeinsame Geometrien und vereinfachte Fernmodelle begrenzen den Aufwand. Die [Motoren](src/engineSound.js) unterscheiden sich je Klasse. Bis zu fünf laufen gleichzeitig in Hörweite. Kurze Geräusche begleiten Schritte, Türen, Bremsen, Federung, Streifen, Stösse und echte Blockierungen.

### Verkehr, Personen und Kontakte

- Die [18 gerichteten Strecken](src/trafficRoutes.js) folgen den örtlichen Strassenachsen. Über sieben Kreisel und zwei weitere Anschlüsse führen sie unter anderem an der Tamoil und beim Thai Express vorbei, durch die Unterführung, zum Bahnhof, zur Unterseestrasse und über Löwenstrasse und Hauptstrasse zum Bärenplatz. Auf diesem Teilnetz wählen die Lenker verschiedene Ausfahrten. Zwei bevorzugen die Konstanzerstrasse. Fahrspuren und Vortrittsentscheidungen sind für das Spiel angenähert.
- Ein räumliches Raster liefert die nächsten Verkehrsteilnehmer. Die [Lenker](src/traffic.js) prüfen den Weg entlang der Kurve, berücksichtigen querende Personen und lassen Busse und den Motorradfahrer passieren. Nach einem Stoss prüfen sie [Rangierwege](src/trafficRecovery.js) und fädeln nacheinander ein. Nur nach mehreren Fehlversuchen darf ein autonomes Auto ausser Sicht an einen freien Punkt seiner Route wechseln.
- Insgesamt gibt es 35 NPCs. Zu den drei individuellen Figuren kommen 20 [Passanten](src/pedestrians.js) und zwölf Lenker. Auf zwölf Wegen gehen Personen einzeln und paarweise, warten, weichen aus und prüfen den Verkehr vor dem Queren. An zwei [Parkfeldern der Löwenstrasse](src/park.js) können Lenker aussteigen und nach einem kurzen Fussweg zurückkehren. Nur ein unveränderter, freier Wagen erlaubt den Wiedereinstieg. Dieselbe Person behält dabei ihre Identität und Lebenspunkte.
- Ein [Wandkontakt](src/driving.js) bremst vor allem die Bewegung in die Wand. Streifen kostet wenig Tempo. [Fahrzeugkontakte](src/vehicleContacts.js) übertragen Impulse und Drehung nach Masse, Relativgeschwindigkeit und Kontaktpunkt. Die Busse bleiben auf der Route. Die [Federung](src/roadSurface.js) tastet die Räder einzeln ab. Wo Strassenprofile vorliegen, ergänzen Randsteine, Inseln und abgesenkte Einfahrten das Gelände. Höhere Stufen können je nach Reifen, Winkel und Tempo blockieren.
- [Kontakte mit Personen](src/personContacts.js) berücksichtigen auch den Weg zwischen zwei Bildern. Je nach Aufprall weicht eine Person zurück, stolpert oder stürzt. Ein begrenzter Körperimpuls, Bodenreibung und animierte Gelenke bilden den Sturz nach. Die [bestehende Logik](src/combat.js) regelt Flucht, Bewusstlosigkeit und Rückkehr. Sitzende Lenker sind während der Fahrt geschützt.

## Steuerung und Kamera

Klicke einmal ins Spiel, um die Maus einzufangen. Bewege sie zum Umschauen. Mit **WASD** läufst du in Blickrichtung, seitwärts oder zurück, mit **Shift** sprintest du. **E** wechselt zwischen Figur und Fahrzeug. **Escape** pausiert das Spiel und gibt die Maus frei. Auf dem Touchscreen bleiben der linke Joystick, die freie Wischfläche und die kontextabhängigen Tasten aktiv.

Die Kamera folgt der Figur aus 3,95 m Entfernung, im Shop aus 2,95 m. Auf dem Motorrad sind es 4,85 m und im Sportwagen 6,35 m. Hindernisse verkürzen den Abstand. Wenn der Weg wieder frei wird, fährt die Kamera sanft zurück. Beim Sprint wächst der vertikale Blickwinkel um bis zu 4°, beim Fahren um bis zu 7°. Mit dem Tempo wächst der Abstand leicht. Bei einem Drift berücksichtigt die Kamera auch die Bewegungsrichtung. Die separate Fahrgastkamera bleibt erhalten.

## 3D-Modelle und Animationen

| Modell | Quelle und Lizenz | Aufbereitung |
| --- | --- | --- |
| Mustang Foxbody 5.0 V8 | Eigenes [Blender-Modell](scripts/foxbody/README.md) ohne Markenlogo | Offenes Cabriolet, 4,57 m Länge, 2,554 m Radstand, silbergrauer Lack, Fünfspeichenräder, bewegliche Türen und Spiegel, Innenraum mit Spielfigur am Lenkrad, vereinfachter Motorraum und TG 060606. |
| Verkehrsautos | Eigene [Blender-Modelle](scripts/vehicles.py) | Zwölf Profile mit einzelnen Türen, Innenraum, Beleuchtung, lenkenden Achsen, TG-Schildern und vereinfachten Fernmodellen. |
| Passanten und Lenker | Eigene [Blender-Modelle](scripts/passanten.py) | Zwölf Varianten mit je 15 Knochen. Bis 15 m rund 4’300–5’100 Dreiecke pro Person, bis 35 m rund 1’300–1’600. Danach vereinfachte Instanzen bis 70 m. Etwas Spielraum beim Wechsel verhindert häufiges Umschalten. |
| Rotes Sportmotorrad | Eigene [Verkleidung und Mechanik](src/motorcycle.js), in [Blender](scripts/vehicles.py) verfeinert, und [Fahrerpose](src/motorcyclePose.js) | 1,42 m Radstand, breites Hinterrad, bewegliche Gabel, Tank, Kette, Auspuff, Seitenständer und Bremslicht. Beide Fahrer lehnen sich mit dem Motorrad in die Kurve, halten den Lenker und tragen während der Fahrt einen Integralhelm. |
| Spielfigur | Eigenes Blender-Modell nach Bildvorlage. Skelett und Grundbewegungen aus dem [Ultimate Modular Men Pack von Quaternius](https://quaternius.com/packs/ultimatemodularcharacters.html), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), bezogen über [Ducz.CharacterCreator](https://github.com/LuanDucate/Ducz.CharacterCreator) | Kurze blonde Haare, dunkelblaues T-Shirt, helle Jeans und weisse Sneakers. 28’300 Dreiecke in einem Netz mit Farbwerten je Eckpunkt. Das bisherige Skelett mit 62 Gelenken behält Stand, Gehen, Rennen und den im Projekt ergänzten Sprung. |
| Zwei Ahorne und eine Kiefer | [Maple Trees Pack](https://sketchfab.com/3d-models/maple-trees-pack-lowpoly-game-ready-lods-b5d2833c258f4054a01ee2b4ef85adf0) und [Pine Trees Pack](https://sketchfab.com/3d-models/pine-trees-pack-lowpoly-game-ready-lods-e1e9c07b8e2e445c943fec660beefba2) von LOLIPOP, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), bezogen über [Vestige](https://github.com/milnet01/Vestige/blob/main/THIRD_PARTY_NOTICES.md#realistic-trees--assetsmodelsnaturegamereadypinefirmaple) | Geometrie und Texturen reduziert. Nach Entfernen deckungsgleicher Dreiecke werden pro Baum 1’455–4’788 Dreiecke instanziert. |

Die [vier lokalen GLB-Dateien](src/models) für Strassenfahrzeuge, Menschen und Bäume belegen zusammen 5,43 MB. Das Spiel lädt sie parallel und verwendet den lokalen Meshopt-Decoder. Der Thurbo (rund 825 kB) kommt bei der Annäherung an den Bahnhof hinzu. Die Einzeldatei enthält alle fünf Modelle. Das frühere Modell [Spectral GT RS von Jaron K. Bragg](https://github.com/JaronKBragg7337/spectral-gt-rs) ([CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)) aus Version 0.5.0 bleibt als Quelldatei im Projekt und wird seit 0.6.0 nicht mehr ausgeliefert. Siehe [Quellen und Bearbeitungen](ASSET_CREDITS.md).

### Fahrzeuge und Menschen mit Blender bearbeiten

Für normales Spielen und Bauen genügen die mitgelieferten Modelle. Für Änderungen nach `npm ci` im Projektverzeichnis die beiden Python-Skripte mit Blender im Hintergrund ausführen. Die Befehle verwenden den hier geprüften Installationspfad von Blender 5.3.1.

```powershell
$blender = 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe'
node scripts/vehicles.mjs $blender --preview
& $blender --background --factory-startup --threads 4 --python-exit-code 1 --python scripts/passanten.py -- --preview
```

Das Fahrzeugsystem liest die Masse, Abmessungen und Achsen aus [config.js](src/config.js) sowie die bisherige Motorradgeometrie. Der Export komprimiert die Einzelteile mit Meshoptimizer. Für die Heckansicht beim ersten Befehl `--rear` ergänzen. Die Vorschauen und Zwischenstände liegen in `.tools/v080/vehicles/` und `.tools/v080/humans/`. Vor der Übernahme die Ansichten, Sitzpositionen, Scharniere und Schäden im Spiel prüfen. Nur `fahrzeuge.glb` und `passanten.glb` aus diesem Export gehören in `src/models/`.

Die beiden [Schlossfahrzeuge](scripts/berneggVehicles/) lassen sich unabhängig mit Blender 5.3 neu erzeugen. `node scripts/berneggVehicles/build.mjs "Pfad/blender.exe" --preview` schreibt die bearbeitbaren Blender-Dateien und Ansichten nach `.tools/BerneggVehicles/` und die komprimierten Modelle nach `src/models/huracan.glb` und `src/models/vrod.glb`. Ohne `--preview` entfallen die Renderbilder. Die [Stellplätze](src/berneggParking.js) sind auf das Rolltor ausgerichtet. [Garagentests](test/berneggParking.test.js) und [Modelltests](test/berneggVehicles.test.js) prüfen das Einsteigen, die Ausfahrt, bewegliche Bauteile und den Reset.

Für einen erneuten Export der Spielfigur wird das lokale Standmodell `.tools/Figur/Spielfigur.blend` benötigt. `node scripts/player.mjs $blender` liest die Gelenke und Animationsspuren aus [spielfigur.glb](src/models/spielfigur.glb) und ersetzt die Geometrie in derselben Datei. [Blender](scripts/player.py) vereinfacht die Details. [Körper und Kleidung](scripts/playerSkin.mjs) sowie die [Finger](scripts/playerHands.mjs) erhalten ihre Gewichte im ersten Bild der Standanimation. Bei Änderungen am Netz der Arme die Reihenfolge der Querschnitte und der Finger prüfen. Die [Modelltests](test/playerModel.test.js) kontrollieren die Bewegung der sichtbaren Geometrie.

[characterModel.js](src/characterModel.js) mischt die bestehenden Bewegungen abhängig von Geschwindigkeit und Bodenkontakt. Die Schrittphase folgt der nach der Kollisionsprüfung zurückgelegten Strecke. [playerPose.js](src/playerPose.js) ergänzt Atmung, Gewichtsverlagerung, Hüft- und Schulterbewegung, Neigung, Absprung und Einfedern. Die Arme behalten ihre Nahkampfbewegung. Beim Aufsteigen können sich Kleidung und Sitz kurz überschneiden.

## Vegetation

[vegetation.js](src/vegetation.js) verwendet je Baumart zwei dreidimensionale Modelle der lokalen GLB-Datei mit gemeinsamer Blattmaske. Beim Annähern wechselt die Geometrie bei 68 m zum feineren Netz, beim Entfernen erst bei 80 m zurück. Standort, Ausrichtung, Grösse und Farbton bleiben gleich. Das Spiel wartet vor dem ersten Bild auf die Baumdatei. Bei einem Ladefehler übernimmt das Ersatzmodell mit texturierten Zweigen. Auch die Baumkronen an der Landesgrenze bleiben vollständig sichtbar.

Die Kamerasicht der Kartenbäume reicht bis 184 m zuzüglich Kronenradius. Pro Art und Detailstufe teilen sich die Bäume Instanzpuffer. Nur Änderungen der Belegung erfordern neue Matrix- und Farbdaten. Die Sonne berücksichtigt vereinfachte Baumkronen im verfügbaren Datenpuffer bis 234 m, auch hinter der Kamera. Die Abstände stehen in [config.js](src/config.js).

[foliage.js](src/foliage.js) filtert die Blatttexturen über benachbarte Mipmap-Stufen. Bei aktiver Mehrfachabtastung (MSAA) verteilt Alpha-to-Coverage die Blattränder auf die Abtastpunkte eines Pixels. Ohne MSAA gilt der Alpha-Test. Die Blattflächen schreiben in beiden Fällen in den Tiefenpuffer. Auch die handmodellierten Kronen behalten beim Wechsel der Gebäudedetails ihre Zweige und Beleuchtung.

Für neue Kartenbäume genügen die bisherigen Punkte in `cell.trees`. Höhe, Art und Wuchsform lassen sich mit `height`, `species`, `avenue` und `slender` vorgeben. Deren sonstige Variation ergibt sich aus dem Standort. Die Wurzeln folgen dem Höhenraster und den lokalen Böschungen. Baumarten und Pflanzungen sind gestalterische Annäherungen.

Für Beete und Gärten stehen `Batch.plant` und die lokale Funktion `foliage` zur Verfügung. Die Varianten `shrub`, `crown`, `pine`, `cover`, `flower`, `perennial` und `grass` teilen sich den lokal erzeugten [Texturatlas](src/plantTextures.js). Bei `perennial` bestimmt der Parameter `h` die Länge des Stiels. Geschnittene Hecken verwenden `hedge` oder `hedgeFrom`. Bei Gebäuden bleiben die Pflanzen am jeweiligen Geschoss verankert. Aussenanlagen mit `groundFrom` dem Gelände zuordnen. Für gerundete Gegenstände ohne Bewuchs dient `oval`.

Die [Vegetationstests](test/vegetation.test.js) und [Modelltests](test/models.test.js) prüfen Höhen, Instanzpuffer, Sichtfeld, grenznahe Baumkronen und Detailwechsel. Für Bildvergleiche eignen sich die Hecke am Finkernweg, die Baumreihen am Dreispitz, der Bärenkreisel, der Bahnhof und die Konstanzerstrasse Richtung Rebstockplatz.

## Rundgang durch das Testgebiet

Der Gebäudeimport umfasst den Schweizer Teil des 1’000-m-Kreises um den amtlichen Adresspunkt. Die Bodenmaske und die lokale Beschilderung rund um die Station reichen 200 m weit. Gleich rechts vor dem Preispylon sitzt eine Dame auf einem roten Rollator mit gelb-schwarzem «FAKE TAXI»-Schild. Sie bewegt den Kopf, atmet und hebt gelegentlich ihre Zigarette zum Mund.

Vom Start aus zur Strasse umdrehen. Auf beiden Seiten der Konstanzerstrasse liegen die Bushaltestellen Weiherstrasse. Den gelben Streifen und den blauen Schildern Richtung Finkernweg und Weiherstrasse folgen.

An Einmündungen berücksichtigt die [Strassenanzeige](src/orientation.js) neben dem Abstand zur Strassenachse auch die Bewegungsrichtung und den bisherigen Namen. Die Anzeige folgt den lokal gespeicherten OSM-Wegen auch ausserhalb des 200-m-Kreises. Hinzu kommen die im Spiel dokumentierten Abschnitte der Bahnhofstrasse, Hauptstrasse und Löwenstrasse entlang der swisstopo-Achsen. Auf dem Stationsgelände erscheinen Adresse oder Shop, abseits benannter Wege und Plätze «Umgebung».

### Bahnhofstrasse vom Bahnhofskreisel bis zur Apollo-Zufahrt

Von der Konstanzerstrasse her am Kreisel mit «CONSTANCIA» in die Bahnhofstrasse einbiegen. In dieser Richtung folgen zuerst die Velodächer und der Parkplatz, dann das gelbe Empfangsgebäude und der Busbahnhof. Am östlichen Kreisel steht die Skulptur «1947 STADT BAHNHOF». In Gegenrichtung entspricht die Strecke der markierten Fahrt auf der Referenzkarte.

Vom avec führt der Weg unter das Glasdach zur Treppe der **PU Alleestrasse**. Unten links Richtung Gleis 2/3 abbiegen. Die lange Rampe führt auf den Mittelperron. Auf beiden Seiten des Dachs gelangst du zum Sektor A. Geh dort die Treppe hinunter und in der **PU Konstanzerstrasse** Richtung Kreisel «CONSTANCIA». Beide Personenunterführungen führen auch auf die Nordseite der Bahn. Der schmalere Treppenzugang am Hausperron unter dem Holzdach mündet ebenfalls in die östliche Passage.

**Thurbo auf Gleis 3.** Oben an der Rampe der PU Alleestrasse dem Mittelperron in Richtung Sektor B folgen. Durch einen der drei offenen Einstiege mit blauen, gelben oder roten Türen kannst du direkt zu Fuss einsteigen, durch alle drei Wagen gehen und an jeder Tür zum Perron zurückkehren. Du brauchst dafür weder E noch die Fahrzeugtaste. Der Zug steht still. Die Führerstände und die Türen auf der Gleisseite bleiben geschlossen.

Die Karte, die 19 Aufnahmen und die Anleitung in `bahnhofstrasse_kreisel_bis_apollo_references/` bleiben lokal. Die Bilder 01–06 zeigen denselben Kreisel. Die [Dokumentation zum Bahnhof](docs/Bahnhof.md) unterscheidet die swisstopo-Geometrie, die zusätzlichen 38 Bahnhofsbilder und die angenäherten Treppen, Rampen und Weichen. Der dargestellte Bauzustand hat die Perrons 1 und 2/3 und eine vierte Gleisachse ohne Aussenperron. Der avec ist von aussen zu sehen. Baustelle, Container und parkierte Autos wurden nicht als feste Objekte übernommen. Das Postauto 923 behält seine bisherige Route und seine Haltestellen.

Nach einem Kartenimport die Zuordnung der Häuser, Tunnel und Gleise mit `node --test test/bahnhof.test.js test/bahnhofAccess.test.js test/bahnhofPerrons.test.js test/bahnhofRails.test.js test/emmishofen.test.js test/grading.test.js test/terrain.test.js test/underpass.test.js` prüfen. Die Oberleitung hat einen gemeinsamen Portalplan. Das bestehende Inselperrondach und die Zufahrt am Apollo-Kreisel behalten ihre eigenen Modelle.

### Postauto 923 Altnau

Dreh dich bei der Tamoil zur Konstanzerstrasse um. Bei freier Fahrt hält das gelbe Postauto nach rund elf Spielsekunden an der Weiherstrasse auf der Tankstellenseite. Es öffnet die Türen, wartet acht Sekunden und fährt zum Kreisel Richtung Bahnhof. Auf der Rückfahrt bedient es die gegenüberliegende Haltestelle und wendet beim Rebstockplatz. Eine Runde dauert ungefähr drei Minuten.

Die Anzeige «923 Altnau» bleibt auf beiden Seiten der Runde gleich. Die [Spielroute](src/postBus.js) folgt den Strassenachsen von swisstopo und den beiden Haltepositionen aus OpenStreetMap (ODbL). Strecke und Haltezeiten sind für das Spiel gewählt. Altnau liegt ausserhalb der Spielkarte.

**Als Fahrgast mitfahren** – Geh auf dem Trottoir zur offenen Vorder- oder Mitteltür. Tippe auf «923 · Einsteigen» oder drücke E. Die Kamera folgt dem Postauto von schräg oben. Mit Wischen oder Mausbewegungen kannst du dich umsehen. Nach dem Loslassen richtet sich die Kamera wieder in Fahrtrichtung aus.

Während der Fahrt kannst du mit «Ausstieg vormerken» oder E den Ausstieg am nächsten Halt wählen und mit derselben Taste stornieren. Bei offenen Türen steigst du mit «Aussteigen» oder E direkt aus. Bleibst du sitzen, fährt der Bus weiter. Bei einem Hindernis am Ausstieg prüft das Spiel zuerst die andere Tür. Sind beide Wege versperrt, bleibt die Figur im Bus.

Das lokale [3D-Modell](src/postBusModel.js) ist nach einer Fotovorlage gestaltet.

### Motorradfahrer beim Thai Express

Beim Thai Express startet ein fiktiver Bewohner auf einem roten Sportmotorrad mit drehenden Rädern und sichtbarer Kurvenneigung. Die erste Abfahrt beginnt rund sieben Sekunden nach dem Spielstart. Vom Startpunkt an der Tankstelle ist die Ankunft nach etwa einer Minute zu sehen. Der Fahrer parkiert rechts vom Shop-Eingang, geht durch die offene Tür in den avec-Shop und bleibt dort 15–30 Sekunden. Nach der Rückfahrt zum Thai Express wartet er am Hauseingang zwei bis fünf Minuten bis zur nächsten Abfahrt.

Die Hin- und Rückfahrt folgen getrennten Fahrspuren auf der Konstanzerstrasse. Der Fahrer fährt mit höchstens 34 km/h, bremst für Spielfigur und Sportwagen und fährt bei freier Strecke weiter. Auch beim Wechsel der Kartenabschnitte läuft der Tagesablauf weiter. Figur und Motorrad sind lokale Three.js-Modelle. Die [Wegpunkte](src/scooterRoute.js) beziehen sich auf die vorhandene Strassengeometrie. [Automatisierte Tests](test/scooterNpc.test.js) prüfen die Fahrspuren, die Kollisionen, den Shopbesuch und den wiederholten Rundlauf.

Ist das Motorrad bei seiner Rückkehr weg, schaut sich der Fahrer am Parkplatz um und wartet kurz. Vom Shop aus geht er danach auf dem Trottoir zum Thai Express zurück. Findet er das Motorrad wieder in seiner Nähe und ist der Zugang frei, kann er erneut aufsteigen. Der Fahrer und die Spielfigur benutzen dasselbe Motorrad.

### Tamoil an der Konstanzerstrasse 35

Die zwei Aufnahmen in `tamoil_konstanzerstrasse_35_bodenflackern_references/` dienen nur als lokale Vorlagen. Das Tor der SB-Waschanlage und das orange Servicegerät gehören zur Hofseite des Altbaus (EGID 665395). Die Garage mit Holzgiebel und dunklen Toren nutzt den bestehenden Baukörper mit EGID 400059335. Die Hofseiten von Nr. 37 und der Werkstatt bleiben Teil ihrer bisherigen Modelle. Masse der Ausstattung, Schachtdeckel, Schilder und Preise sind nach den Bildern angenähert oder Platzhalter. Die Waschanlage bleibt geschlossen.

**Ursache des Flackerns.** Die frühere 24 × 29 m grosse Betonplatte lag bei Y = 0 auf den ebenfalls ebenen Geländedreiecken. Beim Schwenken wechselte die sichtbare Fläche trotz Tiefenversatz. In Edge liess sich dieser Wechsel mit getrennten Prüffarben für Platte und Gelände auch ohne Schatten reproduzieren. Beim Ausblenden der Platte blieb der Boden vollständig geschlossen.

[ground.js](src/ground.js) zeichnet Belag, Rinne, Deckel, Fugen, Markierungen und Shopboden direkt in die [Geländetexturen](src/groundTiles.js). Die beiden Vorplatzkacheln verwenden dafür die doppelte Pixeldichte. Die gemeinsame Kante liegt bei X = 0. Das Höhenraster und die Berechnung der Radauflage bleiben unverändert.

Nach Kartenänderungen mit `node --test test/tamoil.test.js` die drei Detailstufen, die Radauflage bei Ein- und Ausfahrt, die freie Tür und die Hindernisse prüfen. Im Spiel von der Konstanzerstrasse zum Waschtor schwenken, zwischen den Inseln anhalten, zurück auf die Strasse fahren und vom Start durch den Shop-Eingang gehen. Auch bei flacher Kamera auf den Übergang am Trottoir und die Kachelkante achten.

### Tamoil-Mitarbeiter

Beim Betreten des **avec-Shops** siehst du vor dir die Bakery und links davon die Kaffeemaschine. Zur Kasse geht es nach links an den Fenstern oder an der Kühlwand entlang. Zwischen den beiden Regalinseln kannst du die Seite wechseln. Die drei Holzleuchten markieren den Kassenplatz. Hinter der Theke stehen die Tabakwaren, rechts davon befinden sich Spüle und Backofen.

Der Studiocharakter übernimmt den Dienst als Tamoil-Mitarbeiter. Er beginnt hinter der Theke. Er geht am Rollwagen vorbei, hält an der Kühlwand und bei den Früchten und tritt durch die westliche Türhälfte auf den Vorplatz. Die Türmitte bleibt für den Motorradfahrer frei. Die Spielfigur und der stehende oder gehende Mitarbeiter halten gegenseitig 56 cm Abstand zwischen ihren Mittelpunkten. Du kannst seitlich vorbeigehen und ihn im Nahkampf weiterhin erreichen. [Tests für Rundgang und Respawn](test/employeeNpc.test.js)

### Weitere Landmarken

| Ort | Wiedererkennungsmerkmale |
| --- | --- |
| Tamoil, Konstanzerstrasse 35 | Dach mit weisser Unterseite, blauem Rand und Schriftzügen zur Strasse und zu den Seiten, hoher Preismast, blau eingefasste Shopfront, Verkehrsinsel und Markierungen. Die SB-Waschanlage ist als geschlossene Aussenansicht des vermessenen angrenzenden Altbaus (EGID 665395) modelliert. |
| Weiherstrasse, Konstanzerstrasse 46 | Helle Fassade, bordeauxrote Storen, rotes Eingangsvordach, Schaufenster, Aussentreppe sowie Briefkasten, Sitzbank und Fahrplankasten beim bestehenden Haltestellenmast. Der sichtbare Betrieb und der Strassenverlauf führen zur EGID 665399. [Massagecentrum](https://www.massagecentrum.ch/) |
| Thai Express, Konstanzerstrasse 73 | Rotes Restaurantschild, gelbe Ladenfront, dunkles Waschbetonband, Coiffeur, mehrgeschossiger Oberbau und Haltestellenbereich beim Rebstockplatz mit gelber BUS-Markierung. EGID 665390, rund 360 m vom Startgebiet entfernt. [Schweiz Tourismus](https://www.myswitzerland.com/de-ch/erlebnisse/essen-trinken/restaurant/thai-express/) · [Kanton Thurgau](https://www.tg.ch/news.html/485/news/77597) |
| Unterseestrasse 13 | Cremefarbene Holzfassade, graugrüner Erker, Satteldach, Kellerfenster, Lattenzaun und gepflasterte Zufahrt. EGID 664875, rund 450 m vom amtlichen Stationspunkt entfernt. [Adressverzeichnis Unterseestrasse](https://opendata.altius-group.ch/de/geodata/addresses/streets/10110421/) |
| Tellstrasse 9 | Weisses Wohnhaus mit zwei Balkonen zur Tellstrasse, dunklem Dach mit Gauben, Sonnenstrahlenzaun, Palme sowie seitlichem Carport und Garagen. EGID 664887. [Adressverzeichnis Tellstrasse](https://opendata.altius-group.ch/geodata/addresses/streets/10042429/) |
| Gottliebenstrasse 17 | Rosa-graues Eckhaus an der Döbelistrasse mit drei Geschossen, französischen Balkongeländern, weissem Verbindungstrakt und gepflasterter Einfahrt. Hohe Hecken und Steine fassen den Eckgarten ein. EGID 190066213. [Adressverzeichnis Gottliebenstrasse](https://opendata.altius-group.ch/de/geodata/addresses/streets/10189266/) |
| Konstanzerstrasse 38 | Moderner Komplex mit gestaffeltem Flachdach, südseitigen Milchglasbalkonen und einer nördlichen Tiefgaragenrampe mit Zufahrt von der Konstanzerstrasse. Der Abgleich von Referenzansichten, Grundriss und SWISSIMAGE identifiziert EGID 191351280. [Adressverzeichnis Konstanzerstrasse](https://opendata.altius-group.ch/de/geodata/addresses/streets/10071030/) |

[landmarks.js](src/landmarks.js) zeichnet die individuellen Fassaden und Aussenobjekte im gemeinsamen Geometriepuffer des Abschnitts. [station.js](src/station.js) baut die Stationsdetails weiterhin beim Start auf. Gebäudekörper und Dachflächen stammen aus swissBUILDINGS3D. Die EGIDs der Konstanzerstrasse wurden mit dem Adressverzeichnis abgeglichen. Die lokalen Bilder dienten als visuelle Referenz für Farben, Fenster, Bauteile und Vorplätze. [Adressverzeichnis Konstanzerstrasse](https://opendata.altius-group.ch/de/geodata/addresses/streets/10071030/)

Die Datenaufbereitung in [details.mjs](scripts/details.mjs) und [city.mjs](scripts/city.mjs) schreibt die zwei einzeln ausgewählten Modelle ausserhalb des 200-m-Kreises in [landmarkSurvey.json](src/landmarkSurvey.json). [area.js](src/area.js) ersetzt die vier zugehörigen Basisgrundrisse und ordnet die Modelle über ihre EGID zu. [spatial.js](src/spatial.js), [chunks.js](src/chunks.js), [groundTiles.js](src/groundTiles.js) und [orientation.js](src/orientation.js) berücksichtigen die Ausdehnung der Aussenanlagen, vereinfachen Details mit der Entfernung und geben die Schildertexturen beim Detailwechsel oder Entladen frei. Die Kollisionen sind bereits vor dem Zeichnen verfügbar. [landmarks.test.js](test/landmarks.test.js) prüft Positionen, Kollisionen, das erneute Laden und die freie Passage in der Station.

Gelände, Fensterteilungen, Farben, Strassenmöblierung, Parkfelder und Beschilderung sind stilisierte Annäherungen. Der Haltestellenbereich beim Thai Express folgt den Referenzaufnahmen vor dem Umbau des Rebstockplatzes. Fahrplankästen und Preise sind dekorativ. Der avec-Shop ist der begehbare Innenraum. Die Standorte ausserhalb des 200-m-Kreises nutzen weiterhin die Basiskarte für den übrigen Strassenraum und das HUD.

[residentialLandmarks.js](src/residentialLandmarks.js) ergänzt die drei Wohnhäuser im selben Geometriepuffer mit drei Detailstufen. `npm run details` erzeugt [residentialSurvey.json](src/residentialSurvey.json) aus den lokalen swisstopo-Daten. Es enthält die zwei vermessenen Wohnhäuser ausserhalb des Testkreises, die ersetzten Basisgrundrisse und den generischen Rest der Häuserzeile an der Gottliebenstrasse. Die Konstanzerstrasse 38 verwendet ihren vorhandenen Grundriss und die Dachstaffelung aus [detail.json](src/detail.json).

Fensterteilungen, Gauben, Gartenanlagen, Garagen an der Tellstrasse und Rampenabmessungen sind nach den Vorlagen angenähert. Die abgesenkte Rampe endet an einem dunklen Portal und ist für Figur und Fahrzeug gesperrt. Die drei Wohnhäuser sind als Aussenansichten ausgeführt. Die Referenzbilder bleiben lokal und werden weder als Texturen verwendet noch mit dem Build ausgeliefert. [residential.test.js](test/residential.test.js) prüft eindeutige Grundrisse, freie Strassen und Trottoirs, Kollisionen, Detailstufen, Abschnittswechsel und den Bodenausschnitt der Rampe.

### Vom Thai Express zum Bahnübergang Bernrain

Am Rebstockplatz beim Thai Express die Ausfahrt in die Bernrainstrasse nehmen. Bis zum Gleis geht es auf rund 597 m etwa 44 Höhenmeter bergauf. In der Kurve beim Bächliweg taucht hinter dem Haus mit den roten Fensterläden der Turm von St. Stefan auf. Die Freitreppe führt zum geschlossenen Kirchenportal. Unter dem südlichen Querhaus und dem Chor bleibt der Kirchsteig frei.

Auf den Kirchplatz mit Velounterstand folgen die drei blauen Fahnen der Klinik Seeschau links und das Schulareal Emmishofen rechts. Hinter der Scheune mit rotem Tor steigt die Strasse am Holzhaus mit Balkon und an der Hornackerstrasse vorbei zur letzten Fussgängerinsel. Am [Bahnübergang](src/bernrainBahn.js) liegen die Schienen bündig in der Fahrbahn. Die vier Schranken stehen offen. Die Spielgrenze liegt kurz hinter dem Gleis.

Die [Achse](src/bernrainAxis.js) verbindet 32 bestehende Strassenstücke einschliesslich des Anschlusses hinter dem Gleis. [Fahrbahnränder und Einmündungen](src/bernrainStreet.js), [vier Querungen](src/bernrainInseln.js), [Gärten](src/bernrainGardens.js) und [Bäume](src/bernrainTrees.js) beziehen ihre Lage auf diese Achse. Der Kreisel und die Wege des Motorradfahrers beim Thai Express bleiben erhalten.

Die Aussenansichten nutzen 28 [Kartengrundrisse](src/bernrainFacades.js), zwölf Teilgrundrisse von [St. Stefan](src/bernrainKirche.js) und zehn [CityGML-Modelle](src/bernrainDetails.js) mit erhaltenen Wand- und Dachdreiecken. Dazu gehört die entfernte Fabrikfassade im Blick über das Gleis. Die Fassadendetails, der ergänzte Klinikflügel, Gärten und Standorte der Schilder sind Annäherungen nach den lokalen Bildvorlagen. Der Klinikflügel steht hinter der kartierten Zufahrt, damit der Weg zum Haupthaus offen bleibt.

Nach einem Kartenimport mit `node --test test/bernrain*.test.js test/rebstock.test.js test/district.test.js test/grading.test.js test/roadInk.test.js` die Zuordnungen, Strassenanschlüsse, Durchgänge, Gleishöhen und beide Fahrtrichtungen prüfen.

### Konstanzerstrasse von der Tamoil bis zum ersten Kreisel

Vom Shop aus zur Strasse gehen und rechts Richtung Bahnhof abbiegen. Hinter der ersten Fussgängerinsel steht am Finkernweg das weisse Fachwerkhaus mit roten Läden. Gegenüber der Weiherstrasse beginnt die Reihe mit fünf weissen Giebeln, zurückgesetzten Balkonen und schrägen Glasvordächern. Weiter Richtung Kreisel folgen das hellblaue Giebelhaus und die älteren Wohn- und Geschäftshäuser. Der Spielradius bleibt bei 1’000 m.

[konstanzerFacades.js](src/konstanzerFacades.js) gestaltet 17 bestehende Grundrisse in drei Detailstufen. Die Zuordnung folgt den Fassadenkanten, Firstpunkten und Einmündungen der lokalen Karten. Die acht Street-View-Aufnahmen vom Juli 2024 dienten ausschliesslich als lokale Zeichenreferenz. Sie sind weder Spieltexturen noch Bestandteil des Builds.

| Abschnitt | Zuordnung im Spiel |
| --- | --- |
| Fachwerkhaus | EGID 665372, Giebel zur Tamoil am Finkernweg, Traufseite zur Konstanzerstrasse |
| Wohnblocks | EGID 665396 und 665417 mit abgestuften Dachgeschossen sowie niedriger Querbau an der Weiherstrasse |
| Weisse Reihe | EGID 9012552 und drei anschliessende Basisgrundrisse mit fortgesetzter Firsthöhe von 12,81 m sowie ein separater Abschlussbau |
| Richtung Kreisel | Hellblaues Haus EGID 665369, gegenüber EGID 665373, danach EGID 665367 und 190351368 sowie vier Basisgrundrisse |

[konstanzerStreet.js](src/konstanzerStreet.js) setzt auf den sieben vorhandenen Strassensegmenten bis zur Kreiseleinfahrt auf. Die Fahrbahnbreite von 8,6 m stammt aus der bisherigen Strassenklasse. Bestehende Trottoirs erhalten Randsteine mit Unterbrüchen an den Zufahrten. Die weisse Leitlinie und die gelben Velostreifen folgen der Achse über die Abschnittsgrenzen. Die erste Querung nutzt den bisherigen SWISSIMAGE-Punkt. Die zweite Querung, Inseln, Markierungsabstände, Laternen, Abläufe und Bepflanzung sind nach den Bildern angenähert. Die Strassenachse des Kreisels bleibt unverändert.

Die modellierten Aussenansichten sind Platzhalter für nicht vermessene Details. Dazu gehören die Fensterteilungen, die Ausführung der Loggien, die Fortsetzung der Giebel über die Basisgrundrisse und die weniger sichtbaren Gebäudeseiten. Die Glasfelder sind beidseitig schattierte Flächen mit fest eingezeichneten Lichtstreifen. Treppen, Brüstungen und Vordächer haben vereinfachte Kollisionskörper. Die Konstanzerstrasse 38 behält ihr separates Modell mit Milchglasbalkonen und Rampe.

**Lokale Prüfung** · [Tests für die Konstanzerstrasse](test/konstanzer.test.js) prüfen unter anderem die eindeutige Zuordnung, die Glasneigung, beide Fahrspuren und Trottoirs, sechs Zufahrten, die Fahrt mit dem Sportwagen und die Kollisionsfreigabe nach Ortswechseln. Die Motorradtests prüfen weiterhin beide Richtungen und den Shopbesuch.

| Chrome auf Windows, Intel Arc, 960 × 540 Pixel | Vorher | Nachher |
| --- | ---: | ---: |
| Draw Calls pro Bild | 104,9 | 105,1 |
| Dreiecke pro Bild | 199’222 | 201’728 |
| Bildintervall | 16,76 ms | 16,69 ms |

Die Werte sind Mittel über zehn identische Spieleransichten entlang der Strecke. Pro Standort wurden die Abschnitte vollständig aufgebaut und vier Aufwärmbilder gerendert. Für die Zeit zählt der Median der nächsten elf Bildintervalle. Die Auflösung blieb fest. Kleine Zeitunterschiede liegen im Bereich der Messschwankungen. Der Test erfasst keine Nachladespitzen bei längeren Fahrten. Die Prüfung in Chrome bei 852 × 393 und 393 × 852 CSS-Pixeln deckt die beiden Fensterformate ab. Messungen in Safari auf einem echten iPhone 14 Pro stehen aus.

### Vom Bahnhof unter der Bahn zur Tägerwilerstrasse

Von der Bahnhofstrasse am Kreisel mit dem Schriftzug «CONSTANCIA» die Ausfahrt entlang der Gleise nehmen. Die Strasse fällt ab, biegt nach rechts unter der Bahn durch und steigt nach einer Linkskurve zum Kreisel zwischen Lebert und SOCAR an. Das Postauto 923 wendet weiterhin am ersten Kreisel.

[underpass.js](src/underpass.js) verbindet die 26 Strassensegmente aus den lokalen swisstopo-Daten. Zwischen den Endpunkten an der Bahn fehlt im Datensatz ein rund 39 m langes Stück. Die interpolierte Achse und die Schnittpunkte mit den Gleisen bestimmen den Verlauf und die Lage der Brücke. Das Höhenprofil mit 5,90 m Absenkung, 33 m Überdeckung und rund 5 m lichter Höhe ist eine Modellannahme. Die oberirdische Parallelstrasse und die Gleise bleiben über der abgesenkten Fahrbahn. Die Rampen schliessen an swissALTI3D an.

[underpassMesh.js](src/underpassMesh.js) nutzt dieselben Querschnitte wie die Bodenabfrage. [bahnhofStreet.js](src/bahnhofStreet.js) ergänzt die Kreisel, die Bahnseite und die Kulissen. Fassaden, Schilder, Parkbuchten, Bepflanzung und LKW an den Laderampen sind vereinfachte Platzhalter nach lokalen Bildvorlagen. Die Bilder bleiben ausserhalb der Veröffentlichung. Die [Streckentests](test/underpass.test.js) prüfen beide Richtungen, die beiden Höhenebenen, die Kamera und das erneute Laden.

### Oberirdisch vom SOCAR-Kreisel zum Emmishofer Zoll

Am SOCAR-Kreisel die Ausfahrt entlang des Grünstreifens nehmen. Die Leitplanken führen in die Rechtskurve. Nach der Lärmschutzwand öffnet sich rechts der Blick aufs Perron. In der Linkskurve folgen der PAILIN-Turm mit seinem senkrechten Schriftzug und der niedrige Verbindungsbau. Am Wiesentalweg steht links das Fachwerkhaus mit grünen Läden. Nach der Kreuzung Gottliebenstrasse und Brückenstrasse begleitet die gerundete Lamellenfront von GardenCity die rechte Strassenseite. An den Giebelhäusern und der gelben Eckfassade vorbei führen die Schweizer Fahnen zum offenen Zolldach.

[Die Achse](src/emmishofenAxis.js) verbindet 38 Segmente der lokalen swisstopo-Karte zu einer rund 613 m langen Kurve. [Der Strassenraum](src/emmishofenStreet.js) verwendet diese Achse für Belag, Randsteine, Velostreifen, drei Mittelinseln, 34 Parkfelder, Leuchten und Baumbeete. Die Gleise, die beiden Kreisel, die Höhen der Unterführung, das SOCAR-Vordach und die bestehenden Fahrwege bleiben erhalten. Die neuen Fahrleitungsportale schliessen an die vorhandene Reihe an.

[Fassaden und Überdachungen](src/emmishofenFacades.js) und [historische Häuser](src/emmishofenHouses.js) ordnen 31 ganz oder teilweise in der Schweiz gelegene Teilgrundrisse über Eckpunkte, Eckenzahl und Kartenhöhe zu. Darunter sind das Perrondach und die Zolldächer, deren Unterseiten und Stützen getrennt kollidieren. Am Zoll bildet der Schweizer Teil einer überlappenden [OSM-Fläche](src/borderOsm.json) die Untersicht. Die Durchfahrt bleibt bis zur Landesgrenze frei.

Die markierte Karte und die 19 Fotos im lokalen Referenzordner dienen ausschliesslich als Zeichenreferenz. Sie werden weder als Texturen noch im Build verwendet. Fahrbahnbreiten, Parkfelder, Querungen, Geschossaufteilungen, Dachprofile, einzelne Gebäudehöhen, der gerundete Eckvorbau und die Möblierung sind Annäherungen. Die Gebäude sind Aussenmodelle mit vereinfachten Rückseiten und Kollisionshüllen. Die oberirdische Strasse folgt dem Höhenraster.

[Streckentests](test/emmishofen.test.js) prüfen die Abgrenzung zur Unterführung, die Modellzuordnung und Detailstufen, Zufahrten, Parkfelder, Durchfahrtshöhen sowie Fahrten mit Sportwagen und Motorrad in beiden Richtungen.

### Auf der Hauptstrasse vom Zollplatz Richtung Migros

An der Brückenstrasse führt der Weg nach Norden am Hotel SiX vorbei zur Traube am Zoll und zum gewölbten Zolldach. Richtung Süden folgen die Wohnhäuser mit vorspringenden Balkonen, die bepflanzten Tröge und der dunkle Keramiksockel bei der Gartenstrasse. Hinter der Bahnquerung beginnt am historischen Eckhaus die Begegnungszone. Von dort führen die Baumreihen über BODAN, die Terrasse am Steinweg und die Schützenstrasse zu Swisscom, Raiffeisen und den Lokalen vor der Sandbreitestrasse.

[hauptAxis.js](src/hauptAxis.js) verbindet 35 Segmente der lokalen swisstopo-Karte auf rund 821 m bis zur Einfahrt in den Kreisel. [hauptFacades.js](src/hauptFacades.js) und das Eckhaus bei Neuroth in [kreiselFacades.js](src/kreiselFacades.js) ordnen 68 Grundrisse und Teilflächen über Eckpunkt, Eckenzahl und Kartenhöhe zu. Dazu zählen die Vordächer am Zoll. Das [bestehende Hotel](src/brueckenFacades.js) erhält sein dunkles Fassadenfeld zur Hauptstrasse. Der gegenüberliegende Wohnblock und die Einmündung bleiben Teil der Brückenstrasse.

[hauptStreet.js](src/hauptStreet.js) zeichnet die Tempo-30-Markierungen und die gelben Querungen. Nach der Einmündung Bahnhofstrasse und Hafenstrasse folgen Tempo 20, flache Belagswechsel, blaue Parkfelder, Baumgruben, Sitzbänke, Veloabstellplätze und die Wartehalle. Markierungen und Schwellen sind optisch umgesetzt. Das Höhenprofil und die bestehenden Gleise bleiben erhalten. Die drei Detailstufen nutzen die gemeinsamen Geometriepuffer, Bauminstanzen und Schilderatlanten der Kartenabschnitte.

Die rot markierte Übersicht und die 19 Ansichten im lokalen Ordner `hauptstrasse_zoll_bis_migros_references/` dienten als Zeichenreferenz. Die Bilder bleiben ausserhalb von Git und Build. Stockwerkhöhen, Dächer, Ladenfronten, Bepflanzung und Möblierung sind stilisierte Annäherungen. Die Läden sind Aussenmodelle. [Streckentests](test/haupt.test.js) prüfen die Zuordnung, Detailstufen, Parkfelder, Einmündungen und die Fahrt mit Sportwagen und Motorrad in beiden Richtungen.

### Vom Löwenkreisel zum Bärenkreisel

Beim ceha! steht die weisse Fontäne auf einer niedrigen Pflasterinsel. Gegenüber liegen die Neuroth-Ecke und das lange Giebelhaus mit erhöhter Terrasse. Richtung Süden führt die Hauptstrasse am bepflanzten Mittelstreifen entlang. Links liegen die geschnittenen Baumreihen und der Glasunterstand, rechts die Häuser mit roten und grünen Läden. Am Bärenkreisel markieren gelbe Blumen und Wegweiser die Mittelinsel. Das rot-weisse Fachwerkrestaurant mit drei Gauben liegt zwischen Bärenstrasse und südlicher Hauptstrasse.

[kreiselAxis.js](src/kreiselAxis.js) übernimmt 78 Segmente aus dem lokalen swisstopo-Strassennetz. Aus den beiden geschlossenen Linienzügen ergeben sich die Kreiszentren und mittleren Fahrspurradien. Die Verbindung misst rund 110 m. [kreiselStreet.js](src/kreiselStreet.js) setzt die Fahrbahnen, Trottoirs, Inseln, Querungen und die Parkkante um. [kreiselFacades.js](src/kreiselFacades.js) verwendet 16 vorhandene Grundrisse einschliesslich Neuroth und der Dachaufbauten. [kreiselDetails.js](src/kreiselDetails.js) bündelt Wasserstrahlen, Blüten, Baumkronen und Glasscheiben als Instanzen je Abschnitt. Die [Tests](test/kreisel.test.js) prüfen die Rundfahrten, beide Fahrtrichtungen, Querungen, Fusswege und die Freigabe beim Ortswechsel.

Die Karte, die README und alle 14 Ansichten aus `loewenstrasse_baerenstrasse_kreisel_references/` bleiben lokal. Die Bilder 01–06 und 11–14 zeigen jeweils einen Rundblick, 07–10 die Verbindung. Die Aufnahmen vom Juli 2024 dienen als Zeichenreferenz. Fahrbahnbreiten, Terrassen, Fensterachsen, Dachhöhen und Begrünung sind geschätzt. Wenig sichtbare Gebäuderückseiten und der Fahrplanaushang sind vereinfachte Platzhalter. Für die Restaurants fehlen gesicherte Namen. Die bestehende Postauto-Route bleibt unverändert.

### Bärenplatz und Dreispitz

Am Bärenplatz trennen zwei Inseln den Verkehr. Der bepflanzte Mittelstreifen gehört zur Hauptstrasse. Östlich davon liegt der rund 50 m lange, vier Meter breite Mittelperron. An beiden Enden führen gelbe Fussgängerstreifen zum Park.

Über den mittleren 24 Metern trägt ein schlankes Stahlfachwerk zwölf blaugrüne [Glasfelder](src/baerenShelter.js). Darunter stehen vier Holzlattenbänke an Windschutzscheiben mit hellen Streifen. In der Mitte kannst du unter der Digitaluhr die Seite wechseln. Die Uhr zeigt die Ortszeit deines Geräts. An beiden Enden des Dachs stehen beidseitig beschriftete [Fahrplankästen](src/baerenBoards.js). Die orangefarbenen Zielanzeigen unterscheiden die Fahrtrichtungen. Weisse Tastfelder markieren die vorderen Bustüren.

| Haltekante | Fahrtrichtung | Einstieg |
| --- | --- | --- |
| West, zur Hauptstrasse (`baeren-west`) | Löwenkreisel | Rechte Bustüren am westlichen Perronrand |
| Ost, zum Park (`baeren-ost`) | Bärenkreisel | Rechte Bustüren am östlichen Perronrand |

**Spielsimulation.** Zwei Busse fahren auf einem geschlossenen Kurs um beide Kreisel. Sie halten acht Sekunden und können einander am Perron gleichzeitig gegenüberstehen. Die Zielanzeige wechselt im Kreisel. Es gibt keinen belegten Linienfahrplan für diese Spielrunde. Das Postauto 923 Altnau bleibt auf seiner bisherigen Strecke an der Weiherstrasse. Die lokalen Busse werden bei der ersten Annäherung erzeugt und fahren danach auch ausser Sicht weiter, damit ihre Spuren frei bleiben.

Geh auf der gewünschten Perronseite zur offenen Vorder- oder Mitteltür. Drücke E oder tippe auf die Taste mit dem Ziel. Die Drohnenkamera folgt dem gewählten Bus. Nach der Fahrt um den Kreisel hält er am gegenüberliegenden Perronrand. Mit E oder der Taste kannst du den Ausstieg vormerken oder bei offenen Türen direkt aussteigen.

Die README und alle zehn Aufnahmen in `baerenplatz_dreispitz_busverkehr_references/` bleiben lokal. Luftbild 00 und die vorhandenen swisstopo-Achsen bestimmen die Lage. Die Ansichten 01–03 und 08–09 zeigen die Haltekanten und den Strassenquerschnitt. Nach 04–07 entstanden die Kieswege, drei Baumreihen auf der erhöhten Terrasse mit vier Stufen, Steinmauern, Rasenflächen, Beete und die namenlose Bronzefigur. Das temporäre gelbe Kunstwerk von 2021 wurde ausgelassen. Die Form der Statue, Wegränder, Höhen, Haltepositionen, Kurven und das Solarfeld auf dem bestehenden Hallendach sind angenähert. Die Fahrplanaushänge sind grafische Platzhalter.

- [Fahrkurs und Halte](src/baerenBus.js), [Busphysik](src/postBus.js) und [Fahrzeugdarstellung](src/postBusModel.js) verwenden die bestehenden Türen und Haltezeiten. [main.js](src/main.js), [session.js](src/session.js), [input.js](src/input.js), [index.html](index.html) und [style.css](src/style.css) verbinden die Fahrzeugwahl mit Kamera und Anzeige.
- [Perron](src/baerenplatz.js) und [Park](src/dreispitz.js) nutzen [Achsen](src/kreiselAxis.js), [Strassen](src/kreiselStreet.js) und [Instanzen](src/kreiselDetails.js) der bestehenden Abschnitte. [neighbourhood.js](src/neighbourhood.js) und [collision.js](src/collision.js) berücksichtigen die neuen Bauteile und begehbaren Stufen.
- [Tests am Bärenplatz](test/baerenplatz.test.js) prüfen beide Halte in derselben Sitzung, die Busflächen entlang der Kurven, eine blockierte Zufahrt, Ein- und Ausstieg, die Kamera, Querungen, Stufen und Wege. Die Sichtprüfung mit Edge umfasste Luft- und Fussgängerperspektiven sowie Fahrten mit Tastatur und emulierter Touch-Eingabe bei 1280 × 720, 844 × 390 und 390 × 844. Für ein echtes iPhone liegen keine Messwerte vor.

### Um den Dreispitz vom Löwenplatz zum Parkhof

Verlasse den Löwenplatz-Kreisel beim ceha! in die Parkstrasse. Folge der Hecke bis zur Parkspitze und biege dort rechts in die Pestalozzistrasse ab. Am Sport- und Kulturzentrum vorbei gelangst du zum Bärenplatz-Kreisel. Die markierte Strecke endet auf der Hauptstrasse bei der Zufahrt gegenüber dem Parkhof. Die rote Linie der Vorlage gibt die Blickfolge vor. Beide Fahrtrichtungen sind offen.

| Vorlagen | Nachgebildeter Abschnitt |
| --- | --- |
| 01–04 | ceha! mit Glasfront, Treppen und Geländer, Querparkierung und Schutzinsel |
| 05–11 | Blau verkleideter Wohn- und Geschäftsbau, blaue Parkfelder, Zone 30 und Einmündung Sandbreitestrasse |
| 12–16 | Gartenmauern und Zäune, Rechtsbogen zur Schulstrasse, Villa mit Erker und Balkon |
| 17–20 | Sport- und Kulturzentrum mit Fensterband, Freitreppe und Solarfeld, Fahnen, Sportwiese und Parkhecke |
| 21–24 | Kreiselzufahrt, Parking Bärenplatz mit drei Doppelreihen, Post und Zufahrten |
| 25–28 | Eckhaus mit runden Balkonen, Parkhof mit Ladenzeile, Grünstreifen und Abzweigung zum Oberen Schulweg |

Die [Strassendetails](src/dreispitzStreet.js) und [Fassaden](src/dreispitzFacades.js) verwenden die vorhandenen swisstopo-Achsen, Grundrisse und Geländehöhen. Die Aussenkanten der beiden Teilgrundrisse der Villa bilden einen gemeinsamen Baukörper. Die bisherigen Modelle von ceha! und Eckhaus werden in [kreiselFacades.js](src/kreiselFacades.js) ergänzt. Die [Streckentests](test/dreispitz.test.js) prüfen Hin- und Rückfahrt, Seitenstrassen, Parkgassen, Trottoirs und Stufen.

Karte 00, README und alle 28 Ansichten im Ordner `dreispitz_parkstrasse_pestalozzistrasse_hauptstrasse_references/` bleiben lokale Modellierhilfen. Fassadenhöhen, Bepflanzung, Stellplätze und Markierungen sind angenähert. Die Aushänge an den Informationsstelen sind grafische Platzhalter. Die Zufahrt und die erste Reihe am Oberen Schulweg liegen innerhalb des Spielkreises. Die äusseren Parkfelder und Teile des Schulareals sind jenseits der unveränderten 1’000-m-Grenze nur sichtbar.

Die Sichtprüfung in Edge umfasste beide Fahrtrichtungen mit dem Sportwagen und laufendem Busverkehr, Perspektiven vom Trottoir und aus der Luft sowie mobile Emulation mit 852 × 393 und 393 × 852 CSS-Pixeln. Für diese Strecke liegen keine Messungen auf einem echten iPhone vor.

### Von der Hauptstrasse über die Brückenstrasse zur Döbelistrasse

Bei der Einmündung gegenüber der Hauptstrasse in Richtung Westen gehen. Am Glasvordach und der grossen Ziffer 6 vorbei folgen die hellblauen und rosa Schindelfassaden. Links beginnt der separate Weg durch die Baumallee. Hinter der Dufourstrasse stehen die medbase-Stele und die Lamellenfront von GardenCity. Nach der leicht versetzten Querung der Konstanzerstrasse führt die Gottliebenstrasse zwischen dem rosa Wohnblock und den weissen Giebelhäusern bis zur Döbelistrasse.

[brueckenAxis.js](src/brueckenAxis.js) verbindet 21 Nebenstrassensegmente der lokalen swisstopo-Karte. Mit der Querung sind es rund 568 m. Die beiden Anschlussknoten gehören weiterhin zur [Konstanzerstrasse](src/emmishofenAxis.js). [brueckenStreet.js](src/brueckenStreet.js) ergänzt den Fussgängerstreifen beim Hotel, die Haltestelle, die Böschung am bestehenden Fussweg, Baumpflanzungen, Parkfelder und die kleine Insel vor dem bestehenden Streifen an der Konstanzerstrasse. Die Haltestelle ist eine Kulisse. Der Fahrplan des Postautos bleibt unverändert.

[brueckenFacades.js](src/brueckenFacades.js) ordnet 33 vorhandenen Grundrissen und Teilflächen individuelle Aussenansichten zu. Zusammengehörige Gebäudeteile teilen sich ein Dach. Die verbliebene Häuserzeile neben Gottliebenstrasse 17 erhält die Pastellfronten und die Dachterrasse. Das vermessene Eckhaus selbst bleibt unverändert. [emmishofenFacades.js](src/emmishofenFacades.js) führt die Lamellen der vorhandenen GardenCity-Ecke entlang der Brückenstrasse weiter und ergänzt die Fassade am Parkplatz. Die Schilder verwenden den gemeinsamen Texturatlas des Abschnitts.

Die rot markierte Übersicht und 19 Ansichten aus Apple Karten im lokalen Ordner `hauptstrasse_brueckenstrasse_gottliebenstrasse_references/` dienten als Zeichenreferenzen. Die Bilder bleiben ausserhalb von Git und Build. Fassadenaufteilungen, Trauf- und Firsthöhen, die weniger sichtbaren Rückseiten, Fahrbahnbreiten, Grünflächen, Schilder und Parkfelder sind angenäherte Platzhalter. Die Böschung ist optisch modelliert. Die Lauffläche folgt dem lokalen Höhenmodell. Die [Streckentests](test/bruecken.test.js) prüfen beide Anschlüsse, die eindeutige Zuordnung, drei Detailstufen, Fussweg, Parkfelder, Kollisionen nach Ortswechseln und Fahrten mit Sportwagen und Motorrad in beiden Richtungen.

### Finkernweg von der Tamoil Richtung Minervaweg

Vom Vorplatz zwischen der Waschanlage und dem Fachwerkhaus in den Finkernweg gehen. Am roten Hydranten beginnt die Zone 30. Links stehen hinter der hohen Hecke die hellen Wohnblöcke mit gestreiften Storen. Hinter dem Shop öffnet sich rechts der Garagenhof. Von hier sieht man den Quergiebel und die Treppe des beigen Hauses. Nach der Parknische und dem Gartentor öffnet sich der Blick auf die geknickten Balkone und die Wendeltreppe der Schützenstrasse 34.

[finkernFacades.js](src/finkernFacades.js) verwendet 13 vorhandene Grundrisse. Die Ausrichtung folgt den Wandkanten, Dachpunkten und dem Verlauf der Strasse. Für das Haus mit den braunen Läden und dem rückwärtigen Anbau passt EGID 665337, für das weisse Doppelhaus gegenüber passen EGID 2753156 und 2753155. Zehn Basisgrundrisse ohne EGID sind über Startpunkt, Höhe und Eckenzahl zugeordnet. Dazu zählen vier Wohnblöcke, vier separate Balkonflächen, die Werkstatt und das weisse Giebelhaus im Hintergrund. Die Balkonflächen tragen offene Metallrahmen anstelle geschlossener Baukörper. Die Schützenstrasse 34 bleibt das vorhandene Modell mit EGID 191660695.

[finkernStreet.js](src/finkernStreet.js) folgt der 4,5 m breiten Nebenstrasse über die Einfahrtskurve. Die Gestaltung endet nach rund 100 m vor dem Minervaweg. Schilder, Pflasterkanten, Abflüsse, Zäune und Hecken nutzen die vorhandenen Abschnittspuffer, Schilderatlanten und Detailstufen. Die fünf Ahorne nutzen die bestehende Instanzierung. Das Zone-30-Schild steht am vorderen Ende der Stationsinsel. Eine einzelne Garagenreihe füllt die Lücke zwischen Shop und Werkstatt.

Die neun Aufnahmen vom Juli 2024 bleiben lokale Zeichenreferenzen ausserhalb von Git und Build. Die eingeblendeten Adressen wurden nicht zur Gebäudezuordnung übernommen. Fenster, Dachdetails, Balkonaufteilung, Garagenmasse, Gartenanlagen und Strassenmöblierung sind nach den Bildern angenäherte Platzhalter. Die Häuser und Garagen sind Aussenansichten. Der weitere Weg bis zur Schützenstrasse ist auf den Bildern nicht vollständig dokumentiert und bleibt unverändert.

[Tests zum Finkernweg](test/finkern.test.js) prüfen die Zuordnung der Gebäude, die Ausrichtung des Quergiebels, freie Einfahrten und die Kollisionen nach Ortswechseln. Sportwagen und Motorrad durchfahren den Abschnitt mit der regulären Fahrphysik in beiden Richtungen.

| Chrome auf Windows mit Intel Arc, 960 × 540 Pixel | Vorher | Nachher |
| --- | ---: | ---: |
| Draw Calls pro Bild | 117,1 | 116,9 |
| Dreiecke pro Bild | 227’900 | 238’709 |
| Bildintervall | 16,68 ms | 16,70 ms |
| Bildrate, gerundet | 60 FPS | 60 FPS |

Mittel über zwölf identische Spieleransichten bei fester Auflösung mit geladenen Modellen und vollständig aufgebauten Abschnitten. Nach vier Aufwärmbildern zählt je Standort der obere Median der nächsten acht Bildintervalle. Die Messung erfasst weder Nachladespitzen noch die Leistungsreserve bei 60 Hz. Die beiden mobilen Fenstergrössen in Chrome ersetzen keinen Test in Safari auf einem echten iPhone 14 Pro.

### Schützenstrasse 34

Frühere Aussenansichten vor dem Blender-Ausbau · [Fassade](docs/schuetzenstrasse34/01-fassade.png) · [Wendeltreppe](docs/schuetzenstrasse34/02-wendeltreppe.png) · [Innenhof](docs/schuetzenstrasse34/03-innenhof.png) · [Strassenecke](docs/schuetzenstrasse34/04-ecke.png)

Von der Tankstelle aus zur Konstanzerstrasse gehen, links in Richtung Schützenstrasse gehen und dort links abbiegen. Vor der Kreuzung mit dem Minervaweg steht links das dreigeschossige Haus mit den ockerfarbenen Balkonen. Am Minervaweg entlang gelangt man zum Finkernweg und zur Seite mit der Wendeltreppe.

**Zugang zum Haus**

Geh im Westhof an den Briefkästen vorbei zur Glastür. Schau auf die Tür und drück **E** oder tippe auf die angezeigte Aktion. Vom Finkernweg gelangst du über die kurze Aussentreppe direkt in den Laubengang. Die Wendeltreppe verbindet die drei Wohngeschosse.

**Wohnungen**

Auf jeder Etage liegen zehn Grande an der Strassenfront, fünf Grande am Westhof und fünf Basic am Osthof. Alle 60 Wohnungen sind möbliert. Eingang, Bad und Balkon haben einzeln bedienbare Türen. Die Nummern folgen der Vorlage, darunter 10, 1010 und 2010 für die übereinanderliegenden Wohnungen am Westende der Strassenfront.

**Lift und Treppenhaus**

Vom Laubengang durch die Tür «Treppenhaus» gehen. Den Lift bei Bedarf mit **E** oder der Aktionstaste rufen, einsteigen und das Ziel antippen. Auf der Tastatur wählst du **0** fürs UG, **1** fürs EG, **2** fürs 1. OG und **3** fürs 2. OG. **E** fährt zum angezeigten nächsten Halt. Die Innentreppe verbindet alle vier Geschosse.

**Tiefgarage**

Von der Schützenstrasse westlich des Hauses langsam die offene Rampe hinunterfahren und der Rechtskurve folgen. Das Rollgitter öffnet für Fahrzeuge automatisch. Zum Aussteigen seitlich Platz lassen. Zu Fuss lassen sich das Tor, die Waschküche und die Tür «Einstellhalle» zum Lift mit **E** oder per Touch öffnen.

Die [amtliche Adresse Nr. 34](https://api3.geo.admin.ch/rest/services/api/SearchServer?searchText=Sch%C3%BCtzenstrasse%2034%208280%20Kreuzlingen&type=locations&origins=address&sr=2056) liegt in LV95 bei E 2’729’773,373 und N 1’279’156,108. Die Gebäudeidentifikation EGID 191660695 verbindet die Adresse mit dem T-förmigen Modell aus swissBUILDINGS3D. Der Adresspunkt liegt beim Zugang und ist kein Gebäudemittelpunkt. Der Strassenflügel misst im Modell rund 44,62 m. Der längere Hofteil reicht rund 37,06 m hinter die Strassenfassade. Die maximale Dachhöhe über dem Geländepunkt beträgt 8,93 m. Der Umriss stimmt auch mit [OSM-Weg 485183321](https://www.openstreetmap.org/way/485183321) überein.

Das [Gebäudemodul](src/schuetzen34.js) setzt auf dem bereits in [area.js](src/area.js) gedrehten 15-Punkte-Grundriss auf. Die Dachpunkte bestimmen die Knicke der drei Balkonfronten. Zwanzig Felder pro Geschoss, versetzte Balkonplatten, geneigte Stützen, Geländer mit senkrechten Streben, unterschiedliche Rollläden, Laubengänge, Fassadenfugen und die Stahltreppe sind lokal modelliert. Die vier privaten Fotos dienten ausschliesslich zum visuellen Vergleich. Für die Umgebung wurden zusätzlich der [SWISSIMAGE-Ausschnitt](https://wms.geo.admin.ch/?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=ch.swisstopo.swissimage&STYLES=&CRS=EPSG:2056&BBOX=2729735,1279110,2729815,1279190&WIDTH=1000&HEIGHT=1000&FORMAT=image/jpeg), die [Projektbeschreibung von UNUS](https://www.unus.ch/de/projekte/schuetzenstrasse/) und der [Situationsplan, Seite 2](https://immokanzlei.ch/wp-content/uploads/2017/03/UNUS-Kreuzlingen-Ihr-neues-Zuhause.pdf#page=2) herangezogen.

Das [Blender-Modell UNUS](src/models/unus.glb) ersetzt die bisherige geschlossene Hülle und den massiven Kartenkörper der Zufahrt. [Die Spielintegration](src/unus.js) verwendet zwei geteilte Wohnungsmodelle und zeichnet nur die nahe Einrichtung. Die [Höhen](src/unusLevels.js) und [Kollisionen](src/unusCollision.js) sind unabhängig vom Grafikaufbau. Wege, Hecken, Bäume, Carport und Velounterstand bleiben beim Kartenabschnitt. Bei einem Ortswechsel bleiben Türstellungen und Liftstand während der Partie erhalten.

**Abweichungen vom Vorbild**

Die Einrichtung ist beispielhaft. Geschosshöhen, Liftkabine, Verlauf der Rampe, Aufteilung der 55 Parkfelder und Lage der Waschküche sind Annäherungen. Das Haus folgt dem lokalen Spielgelände. Wohnungstüren und Badtüren laufen platzsparend in die Wand. Storen und Balkonmöbel lassen die Schiebeflügel frei. Die [Quellenhinweise](ASSET_CREDITS.md) dokumentieren die Vorlagen und den Nutzungsrahmen.

## Starten

**Lokale Einzeldatei**

Falls vorhanden, `dist/Kreuzlingen.html` direkt in einem Desktop-Browser mit WebGL 2 öffnen. Diese Datei enthält auch Three.js und den Kartenausschnitt. Sie wird lokal erzeugt und ist im Git-Repository ausgenommen.

**Entwicklung**

Node.js ab 22.12 mit npm installieren. Für die Entwicklung und GitHub Actions empfiehlt sich Node 24. Diese Befehle starten die lokale Entwicklung.

```sh
npm ci
npm run dev
```

Die von Vite angezeigte URL im Browser öffnen. Für einen Test auf dem iPhone im selben vertrauenswürdigen WLAN `npm run dev -- --host 0.0.0.0` starten. Die angezeigte Netzwerkadresse in Safari öffnen und das Gerät ins Querformat drehen.

## Steuerung zu Fuss

| Aktion | Touch | Computer |
| --- | --- | --- |
| Laufen mit 12 km/h | Joystick links | W, A, S, D |
| Rennen mit 30 km/h | Laufsymbol halten und steuern | Shift und Richtung |
| Tür öffnen oder schliessen | Angezeigte Aktion antippen | E |
| Schwimmen | Joystick, für mehr Tempo Schwimmsymbol halten | W, A, S, D, mit Shift schneller |
| Springen | Sprungsymbol antippen | Leertaste |
| Schlagen | Faustsymbol antippen | Linksklick bei eingefangener Maus |
| Grüssen und Gruss erwidern | Handtaste «Grüssen» | G |
| Umschauen | Auf freier Fläche wischen | Maus bewegen, ersatzweise ziehen |
| Pause und Rückkehr zur Station | Pause oben rechts | Escape oder Pause anklicken |

Der erste kurze Mausklick fordert Pointer Lock an und löst dabei keinen Schlag aus. Ohne Mausfang schwenkst du mit gedrückter linker Maustaste und schlägst mit einem kurzen Klick. Im Pausenmenü kannst du die Empfindlichkeit einstellen und die vertikale Mausachse umkehren. **Weiterspielen** nimmt das Spiel wieder auf. Bei Fokusverlust pausiert das Spiel.

Beim Loslaufen bestimmt die Kamera die Bezugsrichtung. Der automatische Schwenk ändert sie während einer durchgehenden Eingabe nicht. Wenn du selbst die Kamera drehst, lenkst du auch die laufende Figur. Nach 0,85 Sekunden ohne manuelle Kamerabewegung folgt sie bei Bewegung wieder automatisch. Im Stand bleibt die Blickrichtung erhalten. Joystick, Rennen, Sprung und Wischen funktionieren gleichzeitig. Systemgesten am Displayrand können auf iOS Vorrang haben.

### Nahkampf

Schau grob zur Person und drücke die **Fausttaste** oder die **linke Maustaste**. Beim Angriff dreht sich deine Figur zu einer erreichbaren Person bis 2,70 m und 30° links oder rechts der Blickrichtung. Du kannst die Kamera weiter frei schwenken. Bei einer Serie bleibt die Figur bevorzugt beim letzten Ziel. Ein seitlicher Gegner, der gerade zum Gegenangriff ausholt, kommt ebenfalls infrage. Ohne Ziel schlägst du frei nach vorne.

Im Stand macht die Figur bei Bedarf einen Schritt von höchstens 70 cm bis in Angriffsreichweite. Die weite Attacke hat einen eigenen Ausfallschritt. Mit dem Stick, einer Bewegungstaste oder einem Sprung kannst du das Herantreten abbrechen. Wer ausweicht, kann den Schlag vermeiden. Die [Beschreibung der Zielhilfe](docs/Nahkampf-Zielhilfe.md) erklärt die Abstände und die optionale Anzeige mit `?meleeDebug=1`.

Die Figur wechselt die Schlaghand. Zwischen zwei Faustschlägen liegen mindestens 0,6 Sekunden. Alle 35 Personen haben eine feste [Persönlichkeit](src/personality.js), auch nach einem Fahrzeugwechsel, einer Rückkehr oder einem Reset.

| Personen | Verhalten nach einem direkten Treffer | Nachsetzen ab Kampfbeginn |
| --- | --- | --- |
| 8 ängstliche | Erschrecken und suchen einen freien Fluchtweg. | Keines |
| 9 vorsichtige, darunter die Dame | Gehen in Deckung, können ein- bis zweimal kontern und weichen zurück. | Bis 2 m |
| 13 selbstbewusste, darunter der Mitarbeiter | Schliessen Lücken, schlagen mehrfach zu, weichen seitlich aus und ziehen sich bei wenig HP zurück. | Bis 6 m |
| 5 aggressive, darunter der Motorradfahrer | Setzen mit kurzen Kombinationen nach und können auch bei 20 HP weiterkämpfen. | Bis 15 m |

Die Dame steigt auf der freien Seite aus dem Rollator. Er bleibt am Preispylon. Den Motorradfahrer kannst du nur zu Fuss treffen. Wer den Sichtkontakt verliert oder keinen Weg findet, bricht die Verfolgung ab. Nach der Beruhigung gehen die Personen wieder ihrem Alltag nach.

Spielfigur und NPCs starten mit 100 HP und verlieren pro Nahkampftreffer 20 HP. Je nach Abstand kommen [sechs Faustschläge](src/strike.js) und bei geeigneten Figuren [Kniestoss und Frontkick](src/legStrike.js) zum Einsatz. Die Hände vor dem Gesicht zeigen Kampfbereitschaft. Sie blockieren keinen Schaden. Die tatsächliche Bahn muss das Ziel erreichen. Wände, Fahrzeuge und andere Personen können den Weg versperren. Jeder Angriff trifft höchstens einmal. Die [Körperreaktion](src/bodyReaction.js) berechnet für höchstens vier sichtbare Personen im Umkreis von 24 m gleichzeitig die detaillierte Gelenkbewegung.

Der [Bericht zur Kampf-KI](docs/Kampf-KI.md) erklärt die Entscheidungsabläufe, die Anpassungen an Three.js, die lokal bereitgestellte reVC-Referenz und die offenen Lizenzfragen. Er enthält die Messungen und den Ablauf der [Kampftests](test/melee.test.js).

Bei 0 HP fällt der NPC bewusstlos zu Boden und kehrt nach rund drei Minuten möglichst ausserhalb des Blickfelds zum Ausgangsort zurück. Die Dame setzt sich wieder auf ihren Rollator und der Mitarbeiter beginnt seinen Rundgang erneut bei der Kasse. Der Fahrer nimmt seinen Tagesablauf wieder auf und berücksichtigt den aktuellen Standort des Motorrads. [Kampfregeln](src/combat.js) · [Treffertests](test/combat.test.js)

## Steuerung im Sportwagen

Der Mustang ersetzt das bisherige Coupé am selben Parkplatz. Die [Fahrphysik](docs/Fahrphysik.md) verbindet kräftigen Durchzug bei mittleren Drehzahlen mit einer weicheren Federung. Die fünf Gänge reichen jetzt bis über 200 km/h. Der [Antrieb](src/powertrain.js) arbeitet gegen Roll- und Luftwiderstand. Leistung, Gang und Belag bestimmen das erreichbare Tempo. Für 98 % seines Endtempos braucht der Mustang auf der Prüfstrecke etwa 443 m. Den [V8-Klang](src/engineSound.js) erzeugt Web Audio lokal aus den unterschiedlich getakteten Auspuffimpulsen der beiden Zylinderbänke.

Ein [Unfall](src/vehicleDamage.js) hinterlässt lokale Schäden an Blech, Leuchten, Spiegeln und Windschutzscheibe. Je nach Stärke des Frontaufpralls kann die Haube aufklappen oder abreissen und der Motor Leistung verlieren. Heckschäden allein mindern die Motorleistung nicht. Der Zustand bleibt nach dem Aussteigen erhalten. «Zurück zur Tankstelle» stellt das Fahrzeug wieder her.

![Frühere Ansicht des Fahrmodus mit Lenkung links und Pedalen rechts](docs/fahrmodus.png)

| Aktion | Touch | Computer |
| --- | --- | --- |
| Einsteigen in der Nähe des Autos | Einsteigen | E |
| Beschleunigen | Rechtes, hohes Pedal halten | W |
| Bremsen, danach rückwärtsfahren | Breites Pedal halten | S |
| Links und rechts lenken | Links unten seitlich ziehen oder tippen | A und D |
| Handbremse | Taste mit Ausrufezeichen | Leertaste |
| Umschauen | Auf freier Fläche wischen | Maus bewegen, ersatzweise ziehen |
| Aussteigen | Aussteigen | E |

Ohne Gas rollt das Auto aus. Bleibst du nach dem Anhalten auf der Bremse, wechselt es nach einer kurzen Pause in den Rückwärtsgang. Die Anzeige unten zeigt km/h und die Fahrtrichtung D oder R. Bei niedriger Geschwindigkeit lenkt der Wagen enger ein. Die Handbremse blockiert die Hinterräder. Lass sie los und lenke kurz gegen, um den Drift abzufangen. Beim Bremsen taucht die Front ein.

Bei anhaltender Rückwärtsfahrt schwenkt die Kamera nach vorne und blickt etwas höher über das Auto nach hinten. Beim Anhalten bleibt der Blick erhalten. Beim Vorwärtsfahren folgt die Kamera wieder von hinten. Mit Wischen oder Mausbewegungen kannst du jederzeit selbst schwenken. Nahe Blätter im Blickfeld werden vorübergehend ausgeblendet. Stämme und Baumschatten bleiben sichtbar.

Zum Aussteigen anhalten oder bis auf etwa 1,6 km/h abbremsen. Zuerst wird die Fahrerseite geprüft, danach die Beifahrerseite. Fehlt auf beiden Seiten Platz, bleibt der Knopf deaktiviert. Dann etwas umparken. Das Auto bleibt am letzten Standort, auch wenn die Umgebung entladen wird. **Pause → Zurück zur Tankstelle** setzt Figur und Auto zurück.

## Steuerung auf dem Motorrad

Tritt seitlich an das parkierte Motorrad, sobald der Fahrer abgestiegen ist. Tippe auf **Motorrad fahren** oder drücke **E**. Mit **W** oder dem hohen Pedal beschleunigst du auf freier Strecke bis ungefähr 290 km/h. **S** oder das breite Pedal bremst bis zum Stillstand. Halte die Bremse weiter gedrückt, um das Motorrad zurückzuschieben. Mit **A/D** oder der Lenkfläche lenkst du. Im Stand kannst du bereits einlenken. Beim Anfahren hebt der Fahrer den Stützfuss. Mit steigendem Tempo sinkt der maximale Lenkeinschlag. Beim Loslassen richtet sich das Motorrad wieder auf.

Zum Absteigen anhalten und **Absteigen** oder **E** drücken. Auf mindestens einer Seite muss Platz vorhanden sein. Das Motorrad bleibt beim Wechsel der Kartenabschnitte und beim Zurücksetzen der Spielfigur dort stehen, wo du es parkiert hast. Der Fahrer kann es bei freiem Zugang wieder übernehmen.

## Ton

Die erste Eingabe aktiviert [Web Audio](src/audio.js). Im Pausenmenü lassen sich Gesamtlautstärke, Fahrzeuge, Effekte und Umgebung einzeln regeln oder alle Geräusche stummschalten. Der Browser speichert die Einstellungen lokal, soweit der Speicher zugänglich ist. Pause, Tabwechsel und Fokusverlust halten die Audiowiedergabe an.

- Die Schritte folgen den Fusskontakten. Die Bodenmaske, Strassen und Flächen unterscheiden Asphalt, Beton, Gras und Shopboden näherungsweise. Auch Absprung, Landung, Schläge und Treffer haben eigene kurze Geräusche.
- [engineSound.js](src/engineSound.js) erzeugt die Motoren mit unterschiedlichen Zündfolgen, Drehzahlen und Filtern. Last, Gangwechsel, Rollen, Bremsen, Rutschen und Zusammenstösse beeinflussen den Klang. Beim Übernehmen behält der laufende Motor seine Audioquelle. Hinzu kommen die Autotüren und beim Bus Druckluft und Türen. Vorbeifahrten ändern Stereoposition, Lautstärke und Tonhöhe. Ab 72 m werden die jeweiligen Motoren freigegeben.
- Wind, Blätter, gelegentliche Vogelrufe und ein leises Betriebsgeräusch begleiten den Weg zur Station. Die Nähe von Personen löst das Türgeräusch aus. Der Durchgang zum Shop bleibt offen und im Innenraum wird die Aussenwelt leiser.

Für elf Motorentypen entstehen jeweils vier phasengleiche Klangschleifen aus Zündimpulsen, Auspuff- und Ansaugresonanzen. Die Drehzahl steuert die Überblendung. Last und Schaltvorgänge verändern den Klang. Die Signale werden lokal synthetisiert. Für die Zurufe lädt Web Audio nach der ersten Spieleingabe jede lokale MP3 einmal. In der Einzeldatei sind alle Aufnahmen eingebettet. Die übrigen Effekte verwenden eigene Rauschpuffer, Oszillatoren und Filter. Während des Spiels läuft keine Musik. Die optionale Tonspur des Intros endet vor dem Spielstart.

## iPhone und Homescreen

Für den vorhandenen Produktionsstand `npm run preview -- --host 0.0.0.0` ausführen. Falls der Ordner `dist` fehlt oder der Quellcode geändert wurde, vorher `npm run standalone` ausführen. Ein einzelner Aufruf von `npm run build` leert den Ausgabeordner und erstellt nur die Webversion. Im selben vertrauenswürdigen WLAN die von Vite ausgegebene Netzwerkadresse auf dem iPhone in Safari aufrufen. Für den Homescreen-Test die Seite über das Teilen-Menü zum Home-Bildschirm hinzufügen und über das Symbol öffnen. Für den Vergleich mit einer HTTPS-Installation kann später die GitHub-Pages-Adresse verwendet werden.

1. In Safari und als Web-App die runden Bedienelemente und die Proportionen der Figur bei gleicher Blickrichtung vergleichen.
2. Zu Fuss, im Auto und auf dem Motorrad zwischen Hoch- und Querformat drehen. Beide Querformatausrichtungen testen und auf Abstand zur Dynamic Island und zum Home-Indikator achten.
3. Das Spiel in den Hintergrund schicken, das Gerät drehen, wieder öffnen und aus der Pause fortsetzen. Bei längerem Fahren auf Bildrate und Nachladen achten.

[viewport.js](src/viewport.js) synchronisiert Bühne und HUD über VisualViewport, dynamische CSS-Einheiten, ResizeObserver und Ereignisse für Rotation und Rückkehr. Das gemessene Seitenverhältnis des Canvas bestimmt die Projektion. Nur die Pixelzahl des WebGL-Puffers ändert sich mit der dynamischen Renderauflösung. Das [Manifest](public/manifest.webmanifest) verwendet `standalone` und relative Start-, Geltungs- und Symbolpfade. Die lokale Einzeldatei benötigt kein Manifest.

## Prüfen und bauen

| Befehl | Ergebnis |
| --- | --- |
| `npm test` | Tests zu Geodaten, Chunks, Ressourcenfreigabe, Viewport, Bewegung, Kamera, Mausfang, Audio, Schatten, Eingabemodi, Nahkampf, Fahrzeugen, Kollisionen und Weltgrenze |
| `node --expose-gc scripts/trafficCheck.mjs 1800 7 923 2006` | Drei halbstündige Verkehrssimulationen mit unterschiedlichen Startwerten und Speicherproben |
| `node --expose-gc scripts/trafficCheck.mjs --routines 1800 7 923 2006` | Zusätzlich wechselnde Beobachtungsorte, Einkäufe, Kassenbetrieb, Rückwege, Belegung und Blockierungen der NPCs prüfen |
| `node --expose-gc scripts/trafficCheck.mjs 1800 7 923 2006 --encounters` | Denselben Alltag mit einem Treffer, Bedrängen, friedlichen Besuchen und Hupen prüfen. Erinnerungen, Fahrerzuordnung und Rückkehr zum Tagesablauf mit `--routines` vergleichen |
| `node --expose-gc scripts/trafficCheck.mjs 1800 7 923 2006 --social` | Spontane Kontakte und gemeinsame Wege während dreier halbstündiger Stadtrundgänge zählen. Gruppenzuordnung, Reservierungen, Rückkehr und Rechenzeit prüfen |
| `npm run build` | Statische Website in `dist/` |
| `npm run preview` | Den gebauten Stand über einen lokalen Server spielen |
| `npm run standalone` | Neu bauen und zusätzlich `dist/Kreuzlingen.html` zum direkten Öffnen erzeugen |
| `npm run geo` | Nur bei Kartenänderungen nötig. Swisstopo-Kacheln automatisch ermitteln und beide Basiskarten neu erzeugen |
| `npm run terrain` | Nach der Basis- und Detailaufbereitung Geländehöhen einschliesslich Kulisse, Landesgrenze, OSM-Restflächen, Brücken, Tunnel und Durchgänge erzeugen |
| `node scripts/scenery.mjs` | Nur die zusätzlichen Höhen für die Kulisse aus dem bestehenden Schweizer Raster und den lokalen Höhendaten erzeugen |
| `node scripts/drivingCheck.mjs` | Lenkung, Lastwechsel, Bremsweg und Kamera bei 30, 60 und 120 Hz vergleichen |
| `npm run details` | Mit den unten beschriebenen lokalen Rohdaten 3D-Modelle, Bodenmaske und OSM-Orientierungspunkte neu erzeugen |

Vite ersetzt bei jedem Build den Inhalt von `dist/`. Für die Einzeldatei daher zuletzt `npm run standalone` verwenden. Für iOS empfiehlt sich die Website über HTTP oder HTTPS.

## Auf GitHub Pages veröffentlichen

1. Die Projektdateien einschliesslich `package-lock.json`, der Kartendaten und Modelle in `src/` und `.github/workflows/pages.yml` in das GitHub-Repository übernehmen.
2. Im Repository unter **Settings → Pages → Build and deployment → Source** die Option **GitHub Actions** wählen.
3. Auf `main` pushen oder unter **Actions → GitHub Pages → Run workflow** den Workflow manuell starten.
4. Nach erfolgreichem Deployment den Link im Job `deploy` öffnen. Beim konfigurierten Repository ist die Standardadresse `https://charlslenner.github.io/kreuzlingen-openworld/`.

Der [Pages-Workflow](.github/workflows/pages.yml) installiert die festgehaltenen Versionen, testet und baut das Spiel. Nur `dist/` wird veröffentlicht. Vite erzeugt relative URLs, damit auch der Projektunterpfad funktioniert. [Anleitung für eigene GitHub-Pages-Workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

## Standort und Geodaten

**Geodaten © swisstopo und © OpenStreetMap contributors.** Abruf am 13. Dezember 2026. Der Datenstand einzelner Objekte kann älter sein. Der Prototyp ist eine vereinfachte Darstellung und für die Navigation ungeeignet.

| Quelle | Verwendung |
| --- | --- |
| [Tamoil Kreuzlingen](https://www.tamoil.ch/de/tankstellen/tamoil-kreuzlingen-konstanzerstrasse/) | Adresse und avec-Shop. Der Betreiber setzt den Kartenmarker bei 47.650960° N, 9.165403° E. |
| [Amtliche Adresssuche des Bundes](https://api3.geo.admin.ch/rest/services/api/SearchServer?searchText=Konstanzerstrasse%2035%208280%20Kreuzlingen&type=locations&origins=address&sr=2056) | Der Eintrag für Nr. 35 mit der Kennung `665395_0` liegt bei 47.650997° N, 9.165529° E. Dieser Adresspunkt ist das Zentrum der Welt. LV95 (EPSG:2056) E 2 729 738.269, N 1 279 243.952. Der nahe Eintrag 35.1 ist separat erfasst. |
| [Vektorkacheln des Bundes](https://docs.geo.admin.ch/visualize-data/vector-tiles.html) | `ch.swisstopo.base.vt` v1.0.0, Zoom 14. Vier Kacheln in den Spalten 8608 und 8609 und Zeilen 5718 und 5719. Gebäude mit `render_height`, Strassen und Wege sowie Baumstandorte aus `building`, `transportation` und `landcover_pt`. |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | Strassen, Gleise, Baumstandorte und Gebäude der sichtbaren Konstanzer Kulisse. [src/konstanz.json](src/konstanz.json) aus [Overpass](https://overpass-api.de/), © OpenStreetMap contributors, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). |
| [SWISSIMAGE im Bundesgeoportal](https://map.geo.admin.ch/?lang=de&topic=ech&bgLayer=ch.swisstopo.swissimage&E=2729738.269&N=1279243.952&zoom=11) | Klassifizierte Bodenflächen, Referenz für Parkfelder, Fussgängerstreifen, Dachfarben, Solardach und Vorplatz. |
| [swissBUILDINGS3D 3.0 Beta](https://www.swisstopo.admin.ch/de/landschaftmodell-swissbuildings3d-3-0-beta) | CityGML 2.0, LV95, Kacheln 1034-33 und 1034-34 aus dem Jahr 2019. Separate Wände, Dächer und Grundflächen in [detail.json](src/detail.json) und [district.json](src/district.json). |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | Zehn Strassennamen, drei Parkplatzpolygone und zwei Haltestellen. [orientation.json](src/orientation.json) ist ein separater Auszug unter [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), © OpenStreetMap contributors. |

Die [Nutzungsbedingungen von swisstopo](https://www.swisstopo.admin.ch/de/nutzungsbedingungen-kostenlose-geodaten-und-geodienste) erlauben Bearbeitung und Weitergabe mit Quellenangabe. Das Pausenmenü nennt beide Datenquellen. Bei Weitergabe der bearbeiteten OSM-Daten die Quellenangabe, ODbL und den Zugang zu den separaten Datendateien erhalten.

### Testgebiet neu aufbereiten

Für Entwicklung, Tests und Build genügen die mitgelieferten JSON-Dateien. Zur erneuten Aufbereitung die folgenden Dateien in `.cache/` ablegen. Die verlinkten Dienste können später andere Datenstände liefern.

1. [CityGML-Kachel als ZIP](https://data.geo.admin.ch/ch.swisstopo.swissbuildings3d_3_0/swissbuildings3d_3_0_2019_1034-34/swissbuildings3d_3_0_2019_1034-34_2056_5728.citygml.zip) aus dem [STAC-Katalog](https://data.geo.admin.ch/api/stac/v0.9/collections/ch.swisstopo.swissbuildings3d_3_0) herunterladen und `swissBUILDINGS3D_3-0_1034-34.gml` entpacken. Rund 40,2 MB komprimiert und 397,1 MB entpackt. SHA-256 des geprüften Archivs `E7E6146EB53D4C8B81F8FB1D1759DA28FA315C6E918C0D4898FFBCB57C8934A9`.
2. [SWISSIMAGE-Ausschnitt](https://wms.geo.admin.ch/?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=ch.swisstopo.swissimage&STYLES=&CRS=EPSG:2056&BBOX=2729514.269,1279019.952,2729962.269,1279467.952&WIDTH=1792&HEIGHT=1792&FORMAT=image/jpeg) als `image200.jpg` speichern. 1’792 × 1’792 Pixel, 25 cm pro Pixel, ca. 1,15 MB. Nordorientiertes Quadrat mit 24 m Rand um den Testbereich.
3. [Kleinen OSM-Kartenausschnitt](https://api.openstreetmap.org/api/0.6/map.json?bbox=9.16255,47.64900,9.16851,47.65300) als `osm200.json` speichern. Der verwendete Auszug ist ca. 1,28 MB gross. Die OSM-Karten-API lieferte diesen Ausschnitt direkt. Der öffentliche Overpass-Server lehnte die neue Abfrage ab. Der frühere Konstanzer Auszug bleibt unverändert.
4. `npm run details` ausführen. Bei geänderter Basiskarte zuerst `npm run geo` ausführen. Vor der Übernahme die zwei Stationspolygone, ihre gemeinsame Fassadenkante und den Verlauf der Konstanzerstrasse mit SWISSIMAGE vergleichen. Dächer, Zuordnungen, Parkreihen und Schilder im Spiel prüfen. Danach die Tests und beide Builds ausführen.

[city.mjs](scripts/city.mjs) liest das triangulierte swisstopo-Format abschnittsweise. Die Höhe bezieht sich auf den Geländepunkt des Gebäudes. Die Grunddreiecke ergeben den Kollisionsumriss. Das Skript speichert gemeinsame Eckpunkte auf Zentimeter gerundet und Indizes für Wand- und Dachdreiecke. Für die Fenster wird die Wandhöhe abschnittsweise berechnet. 119 vollständige Gebäude mit 6’588 Dreiecken ersetzen 141 generalisierte Grundrisse. Der Vergleich nutzt die Überlappung der Grundrisse und die Mitte des Begrenzungsrechtecks. Die Gebäude können über den Kreisrand hinausragen. Bei fehlender Deckung, mehrteiligen Grundflächen und Innenhöfen bleibt die Basisdarstellung. Shop und Vordach sind ausgenommen.

[details.mjs](scripts/details.mjs) wertet das JPEG mit `jpeg-js` nur beim Import aus. Die Bodenmaske unterscheidet Grün, befestigte und unklare Flächen. Dunkle Bildpunkte und Gebäude werden ausgespart, Nachbarwerte gewichtet. Aus Dachflächen wird nur eine grobe Farbklasse abgeleitet. Die Maske mit 1 m Rasterweite benötigt lauflängencodiert 15’174 Byte vor Base64. Das Spiel blendet sie über die letzten 24 m in den bisherigen Boden ein. Weder Rohfotos noch fotografierte Autos, Fassaden oder Schatten werden als Textur gezeigt. Die aktiven Bodenkacheln werden weiterhin als gewöhnliche Canvas-Texturen an die GPU übergeben. Die Kompression spart Speicher bei der Übertragung und Ablage.

[orientation.js](src/orientation.js) setzt an neun Kreuzungen je zwei blaue Tafeln mit weisser Schrift auf einen Pfosten. Die Beschriftungen eines Abschnitts teilen sich eine Textur. Die beiden Haltestellen [Weiherstrasse](https://www.openstreetmap.org/node/984750958) und [Weiherstrasse gegenüber](https://www.openstreetmap.org/node/3084235525) folgen den OSM-Punkten.

### Gebäude im 1’000-m-Kreis

[buildings.mjs](scripts/buildings.mjs) ergänzt 1’076 Modelle mit 58’064 Wand- und Dachdreiecken. Sie ersetzen 1’249 vereinfachte Grundrisse, darunter mehrere Teilflächen desselben Hauses. Der Mittelpunkt des Begrenzungsrechtecks entscheidet über die Lage im Kreis. Die bisherigen Stationsdaten, die nach Bildvorlagen gestalteten Häuser, die Lebert-Halle, die offenen Durchgänge sowie Doldenhof und Haldenstrasse 7 bleiben separat erhalten. Das Gelände verwendet weiterhin die ursprünglichen Fundamentflächen.

Für eine erneute Aufbereitung nach Änderungen an der Basiskarte, den Stationsdaten oder dem Gelände zuerst die entsprechenden Daten aktualisieren. Zusätzlich zur Kachel 1034-34 diese beiden Dateien lokal in `.cache/` ablegen.

1. [Westliche CityGML-Kachel 1034-33](https://data.geo.admin.ch/ch.swisstopo.swissbuildings3d_3_0/swissbuildings3d_3_0_2019_1034-33/swissbuildings3d_3_0_2019_1034-33_2056_5728.citygml.zip) als `swissBUILDINGS3D_3-0_1034-33.gml` entpacken. SHA-256 des Archivs `F884A813C949615F8216E1A1A7A279935B4F7B95A9F8F134A2895316D17FA5D4`.
2. [SWISSIMAGE-Dachreferenz](https://wms.geo.admin.ch/?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=ch.swisstopo.swissimage&STYLES=&CRS=EPSG:2056&BBOX=2728714.269,1278219.952,2730762.269,1280267.952&WIDTH=2048&HEIGHT=2048&FORMAT=image/jpeg) als `roofs1000.jpg` speichern. SHA-256 des verwendeten Ausschnitts `7554BC2E8D730F419C9F0DC01EF8E07B42A9332E229A38F95E61E345012D9BF1`. Je Dach wird nur die Farbklasse aus den hellen Bildpunkten übernommen. Bei zu wenigen Stichproben dient die Dachform als Näherung.

`npm run buildings` erzeugt ausschliesslich `src/district.json`. Mindestens 60 % der Modellfläche müssen von passenden Basisflächen gedeckt sein und mindestens 55 % jeder ersetzten Basisfläche von der zugehörigen Modellgruppe. Bei Konflikten mit geschützten Gebäuden, Wegen, Baumstämmen oder der Landesgrenze bleibt die bisherige Darstellung. Die Wandunterkanten werden im Abstand von höchstens 20 cm mit dem Grundriss verglichen und bis unter das Gelände geführt. Häuser mit gemeinsamen Dachpunkten erhalten denselben Höhenversatz gegenüber den vermessenen Koten. [district.test.js](test/district.test.js) prüft die Zuordnung und die Anschlüsse, [grading.test.js](test/grading.test.js) die Fundamente, Fahrflächen und Übergänge.

### A7 zwischen Kreuzlingen und Müllheim

Die [Fahrbahnachsen und Rampen](docs/A7-Import.md) stammen aus der Base Map von swisstopo. Beide Fahrtrichtungen schliessen im Girsbergtunnel an die bestehende Stadt an. Die Erweiterung der Spielfläche folgt dem Strassenkorridor. Oberhalb des Tunnels gilt weiterhin die bisherige Spielgrenze.

In Phase 2 zeigen die [Tunnel und Überdeckungen](docs/A7-Tunnel.md) die Unterschiede zwischen dem langen Girsberg und den begrünten Querungen bei Junkholz, Fuchswies und Aspiholz. Die beiden Röhren erhalten am Nordportal Fahrstreifensignale. Weiter im Berg wechselt die Decke zum Gewölbe mit Strahlventilatoren. Beleuchtung, Fahrzeugschatten und Scheinwerfer folgen dem [Fahrbahnprofil](src/a7Light.js). Die Notrufnischen und Fluchttüren sind Kulisse. Die [Wegweisung](docs/A7-Schilder.md) umfasst 28 beschriftete Tafeln und sieben Leitpfeile. Die blauen Bauwerkstafeln, die Standorte der Schilder und die Fahrbahnmarkierungen sind fürs Spiel angepasst.

Für [Gelände und Vegetation](docs/A7-Hoehen.md) werden swissALTI3D, Vektorkacheln und eine aus SWISSIMAGE abgeleitete Bodenmaske verwendet. Die [Fernsicht](docs/A7-Fernsicht.md) bis 9 km basiert auf DHM25 im 200-m-Raster. Alle vier Datenquellen stammen von swisstopo. [a7.js](src/a7.js) glättet die Achsen und leitet die Fahrbahnhöhe in Tunneln und auf Brücken aus den Anschlusshöhen ab. Breiten, Portale, Brückenpfeiler, Vegetation und Gebäude sind vereinfacht. [a7Layer.js](src/a7Layer.js) lädt die Fahrbahn in 64-m-Abschnitten und das Umland in 128-m-Feldern. Die Geometrie entsteht in Three.js. Alle Daten für den Build und die Einzeldatei liegen im Projekt.

In Phase 4 folgt das [Vorladen](docs/A7-Leistung.md) dem Tempo und der Fahrtrichtung bis zu 120 m in die Kurve. Die [Kamera](docs/A7-Fahrverhalten.md) gleicht Steigungen bei schneller Fahrt aus und passt den Bildwinkel beim Schwenken im Tunnel an. Die [Messstrecken für spätere Rennen](docs/A7-Rennen.md) ergeben zusammen 31,37 km. Eine Fahrt über die Startlinie auf der Schweizer Zollzufahrt oder in Müllheim startet die interne Zeitmessung mit je acht Zwischenzeiten. Im freien Spiel gibt es dafür noch keine Anzeige oder Gegner.

Für einen neuen Import der A7 nach dem Basisimport die folgenden Skripte in dieser Reihenfolge ausführen. Die Rohdaten bleiben in `.cache/`.

```sh
node scripts/a7Roads.mjs
node scripts/a7Height.mjs
node scripts/a7Scenery.mjs
node scripts/a7Land.mjs
node scripts/a7Hills.mjs
```

`npm test` prüft unter anderem die Durchfahrt vom Zoll über den Kreisel bis zum Anschluss im Tunnel, die Rückfahrt, die Höhenabdeckung und die Abschnittswechsel. `node scripts/a7Drive.mjs` fährt die rund 28,52 km zwischen den beiden Anschlüssen im Girsberg über Müllheim mit vier Fahrzeugen bei 30, 60 und 120 Hz ab. `node scripts/a7Drive.mjs --zoll` schliesst die Zufahrten am Zoll und die Zeitmessung ein. `node scripts/a7Performance.mjs` misst den Grafikaufbau und die Geometriepuffer. Für eine Aussage zur Bildrate auf dem iPhone ist eine Messung auf dem Gerät nötig.

### Gelände und Landesgrenze

Die Station liegt im Schweizer Teil des bisherigen Kreises. Sein Mittelpunkt bleibt der amtliche Adresspunkt. Der kürzeste Abstand von dort zur Landesgrenze beträgt im importierten Polygon rund 569 m. Die physische Grenze folgt allen Knicken des Landesgebiets. Der Datenpuffer auf beiden Seiten dient der Sichtweite. Nur die Schweizer Seite liefert Hindernisse. Am Zoll und am Kreisrand müssen der ganze Körperradius bzw. alle Fahrzeugkanten innerhalb des erlaubten Gebiets bleiben. Über den Kreis hinaus führen die Fusswege zum Bad Egelsee und ins [Dreispitz](src/dreispitzBoundary.js) sowie die beiden Fahrbahnen im Girsbergtunnel.

Nach Änderungen an der Basiskarte zuerst die oben beschriebenen Schritte für `npm run geo` und `npm run details` ausführen. Danach genügt `npm run terrain`. Der [Import](scripts/terrain.mjs) lädt fehlende Archive von data.geo.admin.ch nach `.cache/terrain/` und verwendet die vier swisstopo-Vektorkacheln aus dem Basisimport. Ein normaler Build verwendet die versionierten Ergebnisse und braucht keinen Kartendienst.

- [swissALTI3D](https://www.swisstopo.admin.ch/de/hoehenmodell-swissalti3d/) © swisstopo, Ausgabe 2026. 13 XYZ-Kacheln mit 2 m Maschenweite in LV95/LN02. [terrain.json](src/terrain.json) speichert das auf die Szenenachsen gedrehte Raster in zeilenweisen Zentimeterdifferenzen. Die interpolierte Höhe an der Shopfront von 406,892 m ü. M. ist der lokale Nullpunkt. Die Zentimeterkodierung ist eine Speicherauflösung. Die Messgenauigkeit ist geringer.
- [swissBOUNDARIES3D](https://www.swisstopo.admin.ch/de/landschaftsmodell-swissboundaries3d) © swisstopo, Ausgabe 2026-01. Der Import wählt aus TLM_LANDESGEBIET das Landespolygon um den Adresspunkt. [border.json](src/border.json) enthält den lokalen Ausschnitt ohne Vereinfachung der Grenzsegmente. [boundary.js](src/boundary.js) schneidet Linien und Grundrisse und prüft auch Fahrzeugkanten. Der Beschriftungs- und Fassadenabgleich erfolgt vor dem Schnitt. Bei beiden Zollstellen bleiben so die Schweizer Gebäudeteile erhalten.
- [terrainMesh.js](src/terrainMesh.js) baut die 64-m-Abschnitte in der Nähe mit 2 m, in der Ferne mit 4 m Rasterweite auf. Die Ränder bleiben bei 2 m. An der Garageneinfahrt und den Rampen der Unterführungen werden die einzelnen Dreiecke geschnitten. Die [Höhenabfrage](src/terrain.js) nutzt immer die 2-m-Diagonalen. Stufen, Fahrbahnen im Trog und Sprünge haben lokale Höhen relativ zu dieser Fläche. Die Weltposition ergibt sich aus Geländehöhe plus lokalem Versatz.
- [scenery.mjs](scripts/scenery.mjs) schliesst das Höhenraster mit weiteren 175’784 geglätteten Punkten in [horizon.json](src/horizon.json). Das bisherige Raster und der 12-m-Saum bleiben erhalten. Der [Grenztest](test/scenery.test.js) prüft beide Übergänge, die Fahrzeugflächen, die Übergänge der Geländeprofile und die Freigabe der Schweizer Seite.
- Die [Geländeaufbereitung](scripts/grading.mjs) gleicht die Höhen aller Strassen, Trottoirs, Vorplätze und Fundamente vor dem Build gemeinsam aus. [Brücken](src/bridges.js) und [Unterführungen](src/passages.js) haben eigene Längsprofile. [tunnels.json](src/tunnels.json) enthält die Tunnelachsen aus der vorhandenen swisstopo-Verkehrsschicht. Die [Durchgänge](scripts/arcades.mjs) in generischen Gebäuden werden als [lokale Konturen](src/arcades.json) gespeichert. Breiten, Neigungen, Portale, Stützen und Durchfahrten sind Modellannahmen.
- Der [Geländebericht](GELAENDE.md) beschreibt das Verfahren, die [Netzprüfung](test/grading.test.js), die [Geländetests](test/terrain.test.js), die Fahrten und die verbleibenden Einschränkungen.

### Basiskarte vor dem Einsetzen der 3D-Modelle

[geo.mjs](scripts/geo.mjs) berechnet mit [tiles.mjs](scripts/tiles.mjs) die Kacheln aus dem LV95-Adresspunkt und dem benötigten Umkreis. Für 1’000 m Spielradius werden 1’290 m Datenabdeckung eingeplant. Die zusätzlichen 290 m decken den lokalen Bereich samt Vorladung und einem weiteren Abschnitt ab. Die Fernansicht nutzt ausschliesslich vorhandene Daten. Am Rand stehen in Richtung der Kreisgrenze daher teilweise weniger als 400 m Hintergrund zur Verfügung. Das Spiel benötigt zur Laufzeit keinen Kartendienst.

| Lokaler Ausschnitt | Gebäudeumrisse neben der Station | Weg- und Strassensegmente inkl. Gleise | Baumstandorte |
| --- | ---: | ---: | ---: |
| [Schweiz](src/area.json) | 3’982 | 6’645 | 8’921 |
| [Konstanz](src/konstanz.json) | 1’466 | 2’020 | 124 |
| Gesamt | 5’448 | 8’665 | 9’045 |

Die Zahlen beschreiben die Importdateien vor dem Grenzschnitt, einschliesslich Datenpuffer. Shop und Vordach sind separat abgelegt. [seams.mjs](scripts/seams.mjs) verwirft reine Pufferkopien, vereinigt geteilte Grundrisse und schneidet die Strassen an den Kachelgrenzen zu. Benachbarte Endpunkte werden im gemeinsamen Kachelkoordinatensystem zusammengeführt. Die Ausgabe speichert Meter nach Osten und Süden relativ zur Adresse, gerundet auf zwei Nachkommastellen. Die tatsächliche Genauigkeit hängt von den generalisierten Quelldaten ab.

Der verwendete [Swisstopo-Dienst](https://www.swisstopo.admin.ch/de/webkarten-light-base-map) deckt den deutschen Teil des Radius nicht ab. Zur Abgrenzung dient die Landesfläche aus der Schicht `administrative_unit`. Der Import übernimmt nur OSM-Strassenanteile, Baumstandorte und Gebäudemittelpunkte ausserhalb dieser Fläche. Die beiden Quellen können an der Staatsgrenze leicht versetzt sein. Nur fünf Grundrisse und drei Linien des historischen OSM-Ausschnitts überlappen das amtliche Schweizer Gebiet. [borderOsm.json](src/borderOsm.json) enthält diese Vorlagen separat unter ODbL. Die Schweizer Teilstücke behalten ihre Zuordnung. [area.js](src/area.js) ergänzt im getrennten Bestand `backdrop` die übrigen Gebäude, Wege und Bäume, gleicht passende Strassen- und Gleisenden ab und lässt doppelte Zollgebäude weg. Für OSM-Gebäude ohne Höhenangabe dienen Etagenzahlen oder ausdrücklich geschätzte Ersatzhöhen von 3 m für Nebengebäude und 10 m für andere Gebäude. Komplexe OSM-Relationen und Innenhöfe werden nicht rekonstruiert.

Für einen neuen Datenstand die entsprechenden Dateien `.cache/14-*.pbf` und `.cache/konstanz-*.json` beiseitelegen und `npm run geo` mit Internetzugriff ausführen. Ohne Cache nutzt der Import die öffentlichen Dienste. Beide JSON-Dateien mit dem Quellcode versionieren. Vor der Übernahme die Station und die Anbindung der Strassen am Luftbild prüfen. Der Build läuft unabhängig vom Import.

**Platzhalter und Vereinfachungen**

Im ganzen Spielkreis folgen die importierten Dächer und Wände dem CityGML-Modell von 2019. Die Daten können vom heutigen Bestand abweichen. Fenster, Türen und Farben sind stilisierte Annäherungen. Gemischte Baujahre, Rundung und unterschiedliche Generalisierung können an Gebäudeteilen zu kleinen Lücken oder Überschneidungen führen. Die Kollision verwendet den äusseren Grundriss bis zur maximalen Höhe. Dachüberstände werden nicht einzeln kollidiert. Häuser ohne eindeutige Zuordnung behalten die vereinfachten Höhen und Dachformen der Basiskarte.

Strassenbreiten, Trottoirs, Fenster, Türen, Laternen und Zierpflanzen sind gestalterische Platzhalter. Die Bodenklassifikation kann insbesondere unter Bäumen Belag und Rasen verwechseln. Sie liefert keine amtlichen Grundstücksgrenzen. Sieben Parkreihen und drei Fussgängerstreifen sind am Luftbild angenähert. Die Positionen der Streifen werden an die gezeichnete Strassenachse angepasst. Shop und Vordach wurden mit dem Luftbild abgeglichen. Die Preise auf dem Pylon und die Dame mit Rollator sind fiktiv.

Der [Ladengrundriss](src/shopLayout.js) und die [Einrichtung](src/shopInterior.js) folgen 18 lokalen Innen- und Eingangsaufnahmen. Türöffnung (2,50 × 2,75 m) und Deckenunterkante (3,55 m) stammen aus dem Spiel. Tiefe, Trennwände, Plattenraster und Möbelmasse sind aus den Bildern geschätzt. Das Lager ist nur als Einblick dargestellt. Vitrine und Schirme stehen etwas weiter rechts, damit der Motorradfahrer seinen Wartepunkt erreicht. [Modellierung und Quellen](ASSET_CREDITS.md#avec-shop-an-der-konstanzerstrasse-35)

An der Tamoil dienten die drei Bilder und die README in `tamoil_avec_eingang_drei_zapfsaeulen_preistafel_references/` als lokale Zeichenvorlagen. [Die Shopfront](src/shopfront.js) folgt dem Blick von den Zapfsäulen auf den Eingang. [Die drei Tankinseln](src/forecourt.js) stehen quer zur Zufahrt. Der einzelne beidseitig beschriftete Preispylon steht am Rand vor Haus 37. Die Masse und Abstände in `STATION` in [config.js](src/config.js) sind angenähert. Auslagen, Werbung und Beschriftungen sind vereinfacht nachgebildet. Fotos und ZIP bleiben ausserhalb von Git und Build.

Die Pflasterrinne, Schachtdeckel und Markierungen liegen auf der vorhandenen Geländetextur. Nach Änderungen prüft `node --test test/tamoil.test.js` die Bodenhöhe, die Durchgänge, die Standorte und die Anfahrt zu allen drei Zapfsäulen.

## Weltaufbau und Leistung

[Bodenschriften und Piktogramme](src/roadInk.js) verwenden gemeinsam eine lokal erzeugte Textur. Die Formen für BUS, Tempo 20 und Tempo 30 sind eigene Annäherungen an Schweizer Markierungen mit den [Berner Normalien für Bodenschriften](https://www.bern.ch/themen/planen-und-bauen/bern-baut/Standards-Normalien/c-normalien/2-strassenbau/2-10-strassenmarkierungen-1/2-10-5-bodenschriften.pdf/at_download/file) als Gestaltungsreferenz. Positionen und Masse sind im Spiel vereinfacht. Der Boden zeichnet die Farbe einschliesslich Richtungspfeilen und Wegsymbolen direkt auf seine Dreiecke. Für neue Schriftzüge nimmt `legend` den Mittelpunkt und einen zweiten Punkt in Fahrtrichtung entgegen. Vortrittsdreiecke werden als Polygone in die Bodentextur gemalt.

[config.js](src/config.js) enthält die zentralen Einstellungen. Für einen grösseren Radius `WORLD.radius` ändern, die Karte mit `npm run geo`, `npm run details` und `npm run terrain` neu erzeugen und die Abdeckung sowie die Sollwerte in den Tests prüfen. Bei mehreren Kilometern auch die Grösse der OSM-Abfrage und der eingebetteten Daten prüfen.

- [area.js](src/area.js) richtet die Karte an der Shopfassade aus. Die kompakten Vektordaten und der [räumliche Index](src/spatial.js) bleiben lokal im Arbeitsspeicher. Dadurch funktionieren auch die Offline-Datei und Kollisionen ohne Netzverbindung.
- [chunks.js](src/chunks.js) aktiviert 64 × 64 m grosse Abschnitte. Kollisionen und lokale Grafik nutzen 196 m plus 30 m Vorladung. Der Vorlauf wächst bei schneller Fahrt in Bewegungsrichtung um bis zu 64 m. Auch die Blickrichtung beeinflusst die Reihenfolge. Boden, Gebäude und Schilder entstehen in getrennten Arbeitsschritten. Für die Aufschriften auf den Fahrbahnen wird ein gemeinsamer Shader beim Start vorbereitet. Die vorhandene Darstellung bleibt bis zum vollständigen Ersatz sichtbar.
- [neighbourhood.js](src/neighbourhood.js) baut Fassaden bis 60 m detailliert und bis 180 m vereinfacht. Strassendetails und Schilder wechseln getrennt bei 110 m. Die Entfernung zählt zum nächsten Punkt des Abschnitts einschliesslich überstehender Dächer. Eine Toleranz von 12 m verhindert wiederholte Wechsel.
- [skyline.js](src/skyline.js) fasst entfernte Häuser und ein grobes Geländeraster bis 400 m in einem Netz pro Abschnitt zusammen. Die Gebäude nutzen die bestehenden Grundrisse, Farben und Dachformen. Bei generischen Häusern zeichnet der Shader die Fenster direkt auf die Wand. Die Fernansicht nutzt vereinfachte Schatten und benötigt keine eigenen Bildtexturen oder Kollisionen. Mit `WEBGL_multi_draw` teilen sich Kacheln ähnlicher Grösse wiederverwendbare Puffer. Ohne diese Erweiterung zeichnet Three.js die Kacheln einzeln. Die hintere Kameraebene berücksichtigt die grösste Kachelausdehnung. [Tests](test/skyline.test.js) prüfen unter anderem das Hochhaus, die Dachspitzen und die Fernansicht über die Grenze. Der atmosphärische Dunst beginnt bei `WORLD.hazeStart` (195 m).
- [npc.js](src/npc.js) gruppiert Rollator, Körper, Kopf, Arm und Hand. Drei wiederverwendete Rauchpartikel begleiten die Bewegung. Bis 32 m Abstand zur aktiven Figur oder zum Auto laufen die Animationen. Steht die Kamera still, wird bei sichtbarer Dame höchstens 15-mal pro Sekunde neu gezeichnet, sobald alle Grafikaufträge abgeschlossen sind. Während der Pause stoppt die Animation. Ab 110 m wird das ganze Modell ausgeblendet.
- [groundTiles.js](src/groundTiles.js) zeichnet überlappende Strassen, Gehwege und Grünflächen im selben Koordinatensystem. Der 16-Pixel-Rand verhindert helle Nähte beim Filtern. [markings.js](src/markings.js) führt Fahrbahnlinien als schmale Flächen über Abschnittsgrenzen weiter.
- [collision.js](src/collision.js) registriert Hindernisse vor dem nächsten Physikschritt. Die Grafik folgt zeitlich gestaffelt mit einem Richtwert von 3 ms pro Bild. Ein einzelner Arbeitsschritt kann länger dauern. Bei Detailwechseln bleibt das vorhandene Modell bis zur Fertigstellung sichtbar. Beim Entladen werden Kollisionsreferenzen, Geometrien, Bodentexturen und individuelle Materialien freigegeben.
- [sunShadows.js](src/sunShadows.js) speichert die Tiefen aus konstanter Sonnenrichtung in drei Stufen. Ihre Halbausdehnungen betragen 58, 240 und 576 m bei 1536², 2048² und 1280² Pixeln. Nach 16, 29 und 86 m in der Lichtprojektion werden die jeweiligen Karten auf ganze Texel neu ausgerichtet. Neue Abschnittsgeometrie ergänzt bestehende Karten. Die beiden kleineren dynamischen Karten mit 1024² und 768² Pixeln folgen Figuren und Fahrzeugen.
- [shadowFade.js](src/shadowFade.js) überblendet die Auflösungen. Auch jenseits der früheren 31–42 m fällt Schatten auf das tatsächliche Gelände. Pro Sonnenstrahl gilt die kleinere der beiden Sichtbarkeiten aus Stadt und bewegten Objekten. Die fünf Tiefen- und Farbflächen belegen rechnerisch 28,1 MiB ohne Treiberkosten. Entfernte Schatten, Spiegelungen und Kontakte bleiben Näherungen. Bei Detailwechseln können Konturen noch leicht variieren.
- Die Renderauflösung ändert sich in Schritten von fünf Prozentpunkten zwischen 85 und 100 % der begrenzten Pixeldichte. Zwei langsame oder vier schnelle Messfenster von je drei Sekunden sind für einen Wechsel nötig. Die Station bleibt als eigene Gruppe verfügbar und wechselt in der Ferne auf ihre Aussenkontur.
- [session.js](src/session.js) wechselt zwischen Fussweg, Sportwagen, Motorrad und Bus. [input.js](src/input.js) löscht bei einem Wechsel der Steuerungsart gehaltene Tasten und Pointer. Zwischen Einstieg und Fahrbereitschaft bleiben die bereits aktiven Fahrbefehle erhalten. [camera.js](src/camera.js) folgt dem aktiven Objekt mit weichem Winkelübergang und Wandabstand.
- [car.js](src/car.js) und [scooter.js](src/scooter.js) verwenden die gemeinsame [Fahrphysik](src/driving.js). Drehbare Fahrzeugflächen, kurze Teilschritte, vorab geladene Kollisionen und seitliches Gleiten an Kanten begrenzen die Bewegung. Geschwindigkeiten, Radstand, Ausmasse und Parkposition stehen in [config.js](src/config.js).
- Das lokale Umgebungspaket bleibt für die eigenständige HTML-Datei eingebettet. Vite weist deshalb auf die Grösse der JavaScript-Datei hin. Grafikressourcen werden weiterhin abschnittsweise aufgebaut und freigegeben.

## Prüfstand für Version 0.9.0

Die [Messfahrten](docs/Fahrphysik.md) enthalten reproduzierbare Lenk-, Drift- und Kameravergleiche. [Einstieg](docs/Einstieg.md), [Bewegungen](docs/Animationen.md) und [Landesgrenze](GELAENDE.md) dokumentieren die übrigen Kontrollen. Die drei halbstündigen Verkehrsläufe ergaben 162’000 Schritte, 15 Parkbesuche, keine Umplatzierungen und keine registrierten Kontakte. Die längste Standzeit eines Verkehrsautos betrug 28 s. Der Node-Heap schwankte nach Speicherbereinigung innerhalb der einzelnen Läufe um weniger als 0,4 MiB.

Die lokale Browserprüfung erfolgte unter Windows. Mausfang, Laufen, Sprung, Schlag, Fahrzeugwechsel, Pause und Ton wurden am Desktop geprüft. In der Touch-Emulation wurden 852 × 393, 667 × 375, 393 × 852 und 320 × 568 CSS-Pixel sowie vier gleichzeitige Berührungen geprüft. Für das iPhone bleiben Bildrate, längere Fahrten, Safari und Homescreen-Modus offen.

## Historischer Prüfstand für Version 0.8.0

282 Tests bestanden. Drei Verkehrsläufe mit den Startwerten 7, 923 und 2006 deckten je 1’800 simulierte Sekunden ab. Es gab keine Kontakte oder Versetzungen im unbeeinflussten Verkehr. Der längste Halt dauerte 28 Sekunden. Gezielte Unfalltests liefen separat. Das Coupé erreichte in den Fahrtests bei 30, 60 und 120 Hz nach 3,73, 3,72 und 3,71 Sekunden 100 km/h. Der Bremsweg betrug jeweils 26,54 m.

| Szene | Ø FPS 0.7.0 → 0.8.0 | 1 % Low 0.7.0 → 0.8.0 | Zeit in ms, Median / P95 in 0.8.0 |
| --- | ---: | ---: | ---: |
| Gehen mit 12 km/h | 61,0 → 59,3 | 50,3 → 12,4 | 10,1 / 11,6 |
| Sprint mit 30 km/h | 59,7 → 60,0 | 25,5 → 26,9 | 10,9 / 21,8 |
| Motorrad mit 90 km/h | 54,5 → 54,9 | 20,0 → 10,7 | 14,3 / 26,5 |
| Coupé mit 100 km/h | 52,4 → 53,1 | 16,6 → 24,2 | 15,0 / 30,3 |
| Unterführung mit 46 km/h | 58,3 → 58,5 | 20,0 → 15,7 | 11,5 / 22,5 |
| Bärenplatz mit 30 km/h | 61,0 → 60,9 | 38,6 → 34,4 | 11,9 / 16,2 |

Lokale Vergleichsfahrten in Edge mit Intel Arc und Direct3D 11 bei 1280 × 720. Die Teststeuerung setzte Position und Tempo entlang der Strassen vor jedem Schritt. Nach 22 Bildern zum Aufwärmen folgten 100 Messbilder. Die Bildrate folgt der verstrichenen Zeit zwischen den Bildern. Das langsamste Intervall bestimmt hier allein den Wert für 1 % Low. Median und P95 messen den Spielschritt samt WebGL-Rücklesen. Die kurzen Läufe zeigen einzelne Ruckler und belegen keine durchgehend stabilen 60 FPS.

Der statische Build belegt 8’587’930 Bytes, die eigenständige HTML-Datei 10’037’326 Bytes. Die Website lud alle vier GLBs unter dem lokalen Unterpfad `/kreuzlingen-openworld/`. Die Einzeldatei öffnete bei abgeschaltetem Netzwerk. Desktop mit 1920 × 1080 und 1280 × 720 sowie emulierte Touch-Ansichten mit 852 × 393 und 393 × 852 wurden in Edge geprüft. Messungen auf einem echten iPhone und in Safari stehen aus.

Bei dicht gestellten Unfallbeteiligten können einzelne Gliedmassen in ein Fahrzeug ragen. Füsse und Hände folgen angenäherten Kontakten. Einzelne Oberflächen sind aus der Bodenmaske und aus Strassenbreiten geschätzt. Die Motoren verwenden eigene Synthese und klingen je nach Drehzahl hörbar synthetisch.

## Historischer Prüfstand für Version 0.7.0

Alle 240 automatisierten Tests bestanden. Der Webbuild lief lokal unter `/kreuzlingen-openworld/`. Die Einzeldatei `dist/Kreuzlingen.html` umfasst 5’601’862 Bytes und startete bei abgeschaltetem Netzwerk über eine lokale Datei-URL. Vite meldet die Grösse des gemeinsamen Hauptskripts. Für GitHub Pages den Webbuild mit `npm run build` verwenden. Für die anklickbare Einzeldatei anschliessend `npm run standalone` ausführen. Beide Befehle schreiben nach `dist/`.

**Langzeittest.** `node --expose-gc scripts/trafficCheck.mjs 1800 7 923 2006` simuliert drei halbe Stunden mit 30 Schritten pro Sekunde. Der Test lädt die lokalen Kollisionsdaten, alle drei Busse und alle Personen. Die Spielfigur bleibt bei der Station. Er prüft Identitäten, Sitzplätze, Fahrzeugumrisse, Weltgrenze, Bewegung und endliche Zahlenwerte. In 162’000 Schritten gab es keine registrierten Fahrzeug- oder Personenkollisionen und keine Umplatzierungen. Die zehn Verkehrsautos legten je Lauf 11,1 bis 15,0 km pro Auto zurück. Der längste Halt eines Verkehrsautos dauerte 29 Sekunden. Der von Node nach erzwungener Speicherbereinigung gemeldete Heap schwankte innerhalb jedes Laufs um weniger als 0,4 MiB. Beim Wechsel der Testwelten stieg der Speicherstand von rund 52 auf rund 70 MiB. Die Messung umfasst weder WebGL noch die Speicherverwaltung eines iPhones.

**Bildzeiten.** In Edge unter Windows mit Intel Arc und Direct3D 11 wurde bei geladener Startumgebung die Kamera zur Konstanzerstrasse geschwenkt. Je Version und Ansicht folgten auf 24 Aufwärmbilder 180 Messbilder mit 1/30 s Spielzeit pro Schritt. Die Zeiten für Simulation und Zeichnen enthalten eine synchronisierende WebGL-Pixelabfrage. Der Ton war aus. Die Wartezeit bis zum nächsten Bildschirmbild ist ausgeklammert.

| CSS-Pixel | Version | Median | 95. Perzentil | Zeichenaufrufe im Median | Dreiecke im Median |
| --- | --- | ---: | ---: | ---: | ---: |
| 1280 × 720 | 0.6.0 | 8,85 ms | 10,2 ms | 105 | 289’679 |
| 1280 × 720 | 0.7.0 | 9,60 ms | 11,7 ms | 141 | 342’387 |
| 852 × 393, DPR 2 | 0.6.0 | 9,30 ms | 11,1 ms | 118 | 317’488 |
| 852 × 393, DPR 2 | 0.7.0 | 11,00 ms | 12,5 ms | 155 | 368’242 |

Zusätzlich wurden 1920 × 1080 und 393 × 852 visuell geprüft. Die Touch-Prüfung umfasste gleichzeitiges Gasgeben, Lenken und Umschauen, Abbruch aller Berührungen und Rückwärtsrangieren mit eingeschlagenem Motorradlenker. Die mobilen Formate wurden in Edge emuliert. Bildrate, thermische Belastung und Speicher auf einem echten iPhone sowie Safari und der Homescreen-Modus bleiben offen. Kurze Spitzen beim Nachladen an anderen Orten sind möglich.

**Grenzen der Simulation.** Das Fahrnetz deckt die geprüften Strassenzüge ab. Parkhalte gibt es in zwei ausgewählten Feldern. Kontaktflächen vereinfachen Karosserie und Körper. Gelenkbewegungen beim Einsteigen und Stürzen sind prozedural und können an Türen und Sitzen kurz überlappen. Bei Fahrzeugpaaren ist die Drehung innerhalb eines Bildes angenähert. Rückprall und Reibung an festen Objekten beruhen auf deren Form und Höhe.

## Historischer Prüfstand für Version 0.6.0

Die lokalen Vergleichsfahrten in Edge unter Windows verwendeten dieselbe Kamerabahn auf der Konstanzerstrasse, Intel Arc mit Direct3D 11 und je 100 gemessene Bilder nach 18 Aufwärmbildern. Die Zeitmessung enthält Abschnittsaufbau und Rendering mit synchroner GPU-Rücklese. Die Bildfolge wurde mit `requestAnimationFrame` gemessen. Die Messung isoliert die Darstellung ohne laufende Fahrzeugphysik und Audio. Kleine Unterschiede zwischen Läufen können Messrauschen sein.

| Browserfenster | FPS vorher → neu | Median pro Bild | 95. Perzentil | Zeichenvorgänge im Median inkl. Schatten |
| --- | ---: | ---: | ---: | ---: |
| 1280 × 720 | 58,2 → 58,8 | 9,8 → 9,5 ms | 21,6 → 23,7 ms | 84 → 105 |
| 852 × 393, emuliert mit doppelter Pixeldichte | 58,8 → 58,2 | 10,1 → 10,0 ms | 20,9 → 20,3 ms | 90 → 109 |

Bei fester Kamera und 17 Positionen des Schattenzentrums auf der Konstanzerstrasse sank die Spannweite des mittleren Grünkanals an 2’250 Messpunkten der gleichen Fahrbahnfläche von 37,38 auf 0,24 Stufen von 255. Die Messung gilt für diese Fläche. Bildfolgen bei 12, 30, 90 und 100 km/h zeigen denselben Weg über eine Abschnittsgrenze. Für den 90-km/h-Vergleich wurde auch das frühere Zweirad entlang der Kamerabahn versetzt. Im alten Spiel war es auf 50 km/h begrenzt.

Geprüft wurden auch Desktop mit 1920 × 1080, Hochformat mit 393 × 852, Mehrfingereingabe, Abbruch, Orientierung, Mausfang, Shop, Fahrzeugwechsel, Pause und Wiederaufnahme. Die mobilen Ansichten sind Browseremulationen. Messungen auf einem echten iPhone, in iOS Safari und im Homescreen-Modus stehen aus.

## Historischer Prüfstand für Version 0.5.0

46 Tests bestanden mit `npm test`. `npm run build` und `npm run standalone` waren erfolgreich. Chromium lud alle drei GLBs unter dem Pages-Unterpfad. Die Browserprüfung umfasste Desktop, mobiles Hoch- und Querformat, Mehrfingereingabe zu Fuss und im Auto, Pointer-Abbruch und Reset. Bei gezielt blockierten Modellanfragen griffen alle drei Ersatzmodelle. Die 4,23 MB grosse Einzeldatei wurde bei abgeschaltetem Netzwerk geöffnet und lud ihre eingebetteten Texturen.

Safari, der Homescreen-Modus und die Bildrate auf einem echten iPhone 14 Pro sind noch offen. Die Spielfigur bleibt stilisiert und die Fahrzeugreflexion ist statisch.

## Prüfstand für Version 0.4.0

Am 13. Dezember 2026 bestanden alle 44 Tests mit `npm test`. `npm run details`, `npm run build` und abschliessend `npm run standalone` liefen erfolgreich durch. Vite weist auf das grosse JavaScript-Paket mit den eingebetteten Kartendaten hin. Es umfasst 2,17 MB, mit gzip rund 637 kB. Die Einzeldatei `dist/Kreuzlingen.html` umfasst 2’180’777 Byte. In der direkt geöffneten HTML-Datei wurden der Weg in den Shop und zurück sowie vier gleichzeitige Touch-Eingaben in der Emulation geprüft.

Die [Standorttests zur Schützenstrasse](test/schuetzen34.test.js) prüfen Adresse, Ausrichtung, Abschnittszuordnung, Hof und wiederholte Ortswechsel. Die UNUS-Tests kontrollieren die Öffnungen im GLB, die Erreichbarkeit aller Wohnungen, Bäder und Balkone mit dem Körperradius der Spielfigur, Treppen und Lift sowie Einfahrt, Aussteigen, Einsteigen und Ausfahrt bei 30, 60 und 120 Hz.

Die sechs zusätzlichen Tests in [details.test.js](test/details.test.js) prüfen CityGML-Höhenbezug und Dachüberstand, die eingesetzten Modelle und den freien Stationsbereich, die komprimierte Bodenmaske, die Strassenanzeige und Beschilderung, die Freigabe der Schildertextur sowie die Reichweite und Kollision der Dame. Die Sichtprüfung in Chrome umfasste die drei Lokale, die Haltestelle, eine Kreuzung, Dächer, Parkfelder und die Animation am Rollator.

Die automatisierten Tests umfassen den Laufweg zur Station, die Geschwindigkeiten, dauerhaftes Seitwärtslaufen und Umkehren, manuelle Kamera, Seitenverhältnisse, Ein- und Aussteigen, blockierte Türen, Eingabewechsel, Beschleunigung, Bremsen, Rückwärtsfahrt, Hindernisse bei 100 km/h, Weltgrenze, Vorladen, Reset und die bisherigen Karten- und Chunk-Tests.

In Chrome wurden Desktop und mobile Ansichten einschliesslich 852 × 393, 393 × 852, 667 × 375 und 320 × 568 CSS-Pixeln geprüft. Der lokale Test unter dem Pages-Unterpfad umfasste gleichzeitig gehaltenes Gas, Lenken und Kamerawischen, den Wechsel zwischen beiden Modi und den Reset. Die Prüfung mit simulierten Sicherheitsabständen ersetzt keine Hardwaremessung.

**Offen auf echter Hardware**

Die Darstellung in Safari und der Homescreen-Web-App auf einem iPhone 14 Pro sowie Bildrate und Speicher über längere Fahrten müssen dort noch geprüft werden. 60 FPS bleiben das Ziel. Die Fahrphysik ist vereinfacht. Seit Version 0.7.0 gleitet das Auto bei schrägem Kontakt an einer Wand entlang. In engen Situationen hilft oft Rückwärtsfahren. Über das Pausenmenü lassen sich Auto und Figur zur Station zurücksetzen. In engen Winkeln kann die Kamera nah an die Figur rücken und sie vorübergehend ausblenden.

## Löwenstrasse vom Bärenplatz zur Nationalstrasse

Die 31 lokalen Vorlagen in `loewenstrasse_baerenplatz_bis_shell_references/` und die zugehörige README dienen als Zeichenreferenz. Sie bleiben ausserhalb von Git und Build. Die Strassenachsen und 36 bearbeiteten Gebäude- und Teilgrundrisse stammen aus den bestehenden swisstopo-Daten. Dachhöhen, Fensterteilungen, Bepflanzung und nicht sichtbare Hofseiten sind modelliert. Unleserliche Auslagen, Wegweiser und Preistafeln sind vereinfachte Platzhalter.

| Bilder | Abschnitt | Merkmale |
| --- | --- | --- |
| 01–03 | Westarm des Löwenkreisels | Anschluss an NEUROTH und das Restaurant, Sperrfläche, Pappeln und Kiesparkplatz |
| 04–10 | Kirchstrasse und Gewerbe | Rote Läden, Pavillon, abgestütztes Werkstattdach, Schaufenster und Loggien |
| 11–16 | Bis zur Sonnenstrasse | Rosa Eckhaus, weisser Altbau, Abbiegespuren und Glasbogen |
| 17–22 | Sonnenstrasse und Kurve | STOP auf der Seitenstrasse, Metallskulptur, Backsteinflügel, Balkone und rotlaubige Bäume |
| 23–28 | Alleeweg | Schutzinsel, Wohnhaus mit dunklen Balkonen, Optik, blaue Läden und Markisen |
| 29–31 | Shell und Nationalstrasse | Offenes Tankstellendach, Hotel Plaza, Doppelgiebel, bepflanzte Inseln und Anschluss zur Unterseestrasse |

[loewenAxis.js](src/loewenAxis.js) verknüpft die Kartenknoten. Das Längsmass beginnt im Löwenkreisel und endet nach rund 463 m im Nationalstrassenkreisel. Positive Querabstände liegen in dieser Richtung links. [loewenStreet.js](src/loewenStreet.js) zeichnet Fahrbahnen, Trottoirs und Parkfelder auf das bestehende Geländenetz. [loewenFacades.js](src/loewenFacades.js) ordnet die Häuser anhand des ersten Kartenpunkts, der Eckenzahl und der Höhe zu. Für das Shell-Dach gilt eine offene Durchfahrt mit separaten Kollisionskörpern für die Pumpen. Das Gebäude der Tamoil bleibt unabhängig davon.

Nach Kartenänderungen mit `node --test test/loewen.test.js test/kreisel.test.js test/untersee.test.js test/grading.test.js` die Anschlüsse, beide Fahrtrichtungen, die Radauflage, die Fusswege und die freie Zufahrt zu den Tankinseln prüfen. Die Rundfahrt im Test verwendet die Fahrzeugphysik mit automatischer Lenkung. Eine Prüfung auf einem echten iPhone bleibt erforderlich, um die Bildrate zu beurteilen.

## Doldenhof an der Freiestrasse 4

Der Neubau steht rund 710 m ostnordöstlich der Tamoil-Station, nördlich der Bahn. Beim Haus mit Holzlamellen liegt der Eingang mit der Nummer 4 neben den Briefkästen. Das Spiel zeigt den Standort und im Haus das Geschoss an.

- **Türen** — Auf die gewünschte Tür schauen, bis die Aktion erscheint. Mit **E** oder Antippen öffnen und schliessen. Etwa einen Schritt Abstand halten, insbesondere vor der nach aussen öffnenden Haustür. Blockiert die Figur einen Flügel, genügt es, zur Seite zu treten. Bei den bodentiefen Fenstern lassen sich die Schiebeflügel zu Balkonen und Terrassen öffnen.
- **Treppenhaus und Lift** — Die Treppe verbindet alle fünf Ebenen. Vor einer geschlossenen Lifttür mit **E** oder durch Antippen rufen. In der Kabine das Ziel antippen oder **0** für UG, **1** für EG, **2** für 1. OG, **3** für 2. OG und **4** für Attika drücken. **E** fährt zum angezeigten nächsten Halt.
- **Tiefgarage** — Langsam die betonierte Rampe hinunterfahren. Das Tor öffnet automatisch und schliesst nach der Durchfahrt. Zum Aussteigen seitlich genügend Platz lassen. Die Tür «Einstellhalle» führt zum Lift und zur Treppe. Zu Fuss ist auch die Schlupftür in der Tormitte bedienbar.
- **Spielstand** — Türstellungen und Liftstand bleiben beim Entfernen vom Haus während derselben Partie erhalten. Ein Neustart setzt das Haus zurück.

Die beiden generischen Gebäudeteile werden auf allen Detailstufen durch ein gemeinsames Modell ersetzt. Die historische Villa bleibt separat. Der Grundriss umfasst 14 Wohnungen. Die Möblierung dient der räumlichen Orientierung. Grössere Möbel haben vereinfachte Kollisionskörper, Stühle und kleine Dekoration bleiben passierbar.

Für einen erneuten Export aus der lokalen Arbeitsdatei dient `node scripts/doldenExport.mjs "Pfad/Doldenhof.blend" "Pfad/blender.exe"`. Das Werkzeug erzeugt das komprimierte Modell und die Möbelkollisionen. Bei Grundrissänderungen auch die Wandpolygone, Türen, Treppen und Geschosshöhen in `src/dolden*` abgleichen. `node --test test/dolden*.test.js` prüft Standort, Modell, Durchgänge, Treppe, Lift und Garagenfahrten.

## Haldenstrasse 7

Das Haus steht rund 917 m südlich der Station. Geh an der Hausnummer 7 den gedeckten Weg neben der Garagenrampe entlang. Die Haustür liegt am Ende des Wegs. Schau auf eine Tür und drücke **E** oder tippe auf die eingeblendete Aktion. So erreichst du die fünf möblierten Wohnungen, die Balkone, die Terrassen sowie die Keller- und Nebenräume.

- **Lift und Treppe** — Ruf den Lift mit **E** oder der Aktionstaste. Wähle in der Kabine per Fingertipp oder mit **0** das UG, **1** das EG, **2** das OG und **3** das DG. Im DG öffnet sich der Ausgang seitlich direkt zur Dachwohnung. Alle vier Geschosse sind auch über die Treppe verbunden.
- **Tiefgarage** — Fahr langsam die Rampe hinunter. Das Tor öffnet bei Annäherung. Biege am Ende nach rechts ab. Zu Fuss lässt sich das Tor mit **E** oder der Aktionstaste öffnen. Die Brandschutztür beim Veloraum führt zum Treppenhaus.
- **Speicherung** — Die drei Wohnhäuser behalten Türstellungen und Liftstand während der Partie getrennt. Der Spielreset stellt die Ausgangslage wieder her.

Die lokalen Blender-Quellen bleiben ausserhalb des Builds. Für den erneuten Export mit dem oben definierten Blender-Pfad in PowerShell dienen folgende Befehle.

```powershell
& $blender --background --factory-startup --disable-autoexec .tools/Studiofigur/Studiofigur.blend --python-exit-code 1 --python scripts/studiofigur.py
node scripts/vehicles.mjs $blender
node scripts/electricScooter.mjs $blender
node scripts/haldenExport.mjs "Pfad/Haldenstrasse-7.blend" $blender
node scripts/unusExport.mjs "Pfad/UNUS_Kreuzlingen.blend" $blender
```

Die [Quellenhinweise](ASSET_CREDITS.md) nennen die Modellannahmen und die offenen Rechtefragen. Nach Änderungen am UNUS-Modell auch Wohnungsraster, Kollisionen und Durchgänge in `src/unus*.js` abgleichen. `node --test test/halden*.test.js test/dolden*.test.js test/unus*.test.js` prüft die drei begehbaren Wohnhäuser.

## Blender-Export und Prüfung des Dreispitz

Das [komprimierte Modell](src/models/dreispitz.glb) ist im Projekt enthalten. Nur für den erneuten Export brauchst du den lokalen Entwurf und Blender 5.3. Die Zwischendaten bleiben unter `.tools/Dreispitz/Export/`.

```powershell
node scripts/dreispitzExport.mjs ".tools/Dreispitz/Entwurf/Dreispitz.blend" $blender
node --test test/dreispitz.test.js test/dreispitzModel.test.js test/dreispitzBoundary.test.js test/dreispitzHall.test.js test/dreispitzAccess.test.js
```

Die linke strassenseitige Ecke der Esplanade ist der [lokale Ursprung](src/dreispitzSite.js). Die Bühne liegt 0,84 m über dem Parkett, die Galerie 3,39 m darüber. Für Änderungen die [Laufhöhen](src/dreispitzLevels.js), [Treppen](src/dreispitzAccess.js) und [Kollisionen](src/dreispitzCollision.js) zusammen prüfen. Die Bewegungstests führen bei 30, 60 und 120 Hz durch beide Eingänge, über das Parkett, auf die Bühne, in die Logen und wieder zurück.

## Blender-Export und Prüfung des Bads

Das komprimierte [Spielmodell](src/models/egelsee.glb) liegt lokal vor. Für einen erneuten Export mit Blender 5.3 dient der erste Befehl. Die Quelldatei bleibt unverändert. Zwischendaten landen in `.tools/egelsee/`.

```powershell
node scripts/egelseeExport.mjs "Pfad/Bad-Egelsee.blend" $blender
node --test test/egelsee.test.js test/egelseeModel.test.js
```

Bei Änderungen des Grundrisses [Lage und Gelände](src/egelseeSite.js), [Türpositionen](src/egelseeDoors.js), [Hindernisse](src/egelseeCollision.js) und [Boden- und Wasserhöhen](src/egelseeLevels.js) gemeinsam abgleichen. Der lokale Ursprung liegt am Start des Sportbeckens auf der Tribünenseite. Die Achsen der Familienhalle sind um 10° gedreht. Die Tests prüfen die Türöffnungen am exportierten Modell, beide Wege zwischen den Geschossen, den Wechsel vom Waten zum Schwimmen, die Sprungpodeste, den Auftrieb und den Ausstieg. Die Schwimmwerte stehen in `SWIM` in [config.js](src/config.js).
