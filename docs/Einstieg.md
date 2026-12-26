# Türen und Fahrer in Version 0.9.0

## Einstieg und Ausstieg

Die Figur geht zum äusseren Griff. Die [Anker der elf Karosserien](../src/cabin.js) folgen den Scharnieren aus [vehicles.py](../scripts/vehicles.py). Beim Mustang liegt der Aussengriff 1,199 m und der Innengriff 41,6 cm hinter der virtuellen Scharnierachse. Die Tür öffnet um 1,06 rad. Bei den zehn Verkehrsautos liegen die Innengriffe 33,1 cm hinter der Angel. Beim Ändern von Profil, Türgrösse oder Innenverkleidung die Koordinaten in `cabin.js` mit den GLBs abgleichen.

Beim [Einsteigen](../src/boarding.js) zieht die nähere Hand die Tür auf. Die Füsse behalten bis zum jeweiligen Schritt ihre Standpunkte in der Welt. Bei der Übernahme setzt die Figur mit zwei versetzten Schritten zurück und lässt den Lenker aussteigen. Dann führt sie den inneren Fuss über den Schweller, dreht die Hüfte und senkt sich unter die Dachkante. Den äusseren Fuss zieht sie nach. Sie greift innen zu und schliesst die Tür.

Beim Aussteigen drückt die Figur die Tür von innen auf. Sie setzt zuerst das äussere Bein auf, stützt sich beim Aufrichten ab und zieht das innere Bein nach. Zum Schliessen greift sie von aussen zu. Der letzte Schritt neben den Sitz berücksichtigt die Standhöhe auf Rampen. Beim Zugang über die rechte Tür rückt die Figur zwischen den beiden Sitzplätzen hinüber. Eine besetzte Fahrerkabine lässt sich weiterhin nur von links übernehmen.

Die [Zeitwerte](../src/config.js) stehen in `BOARDING`. Die Teilbewegungen beziehen sich auf die normierte Dauer des jeweiligen Ablaufs.

| Parameter | Wert | Wirkung |
| --- | ---: | --- |
| `entry` | 1,54 s | Vom Griff bis zur Fahrbereitschaft |
| `exit` | 1,45 s | Vom Lenkrad bis zum Loslassen der geschlossenen Tür |
| `release` | 0,86 s | Zusätzliche Zeit für einen besetzten Sitz |
| `highSeat` | bis 0,13 s | Zuschlag für höhere Sitze |
| `cross` | 0,38 s | Zusätzliche Bewegung bei rechter Tür |
| `approach` | 3,25 m/s | Herantreten |
| `stepAway` | 2,17 m/s | Letzter Schritt nach dem Aussteigen |

Der Türraum wird vor Beginn und während des Vorgangs auf belegte Flächen geprüft. Die Verkehrssteuerung gibt ein besetztes Auto bei höchstens 1,35 m/s frei. Der bisherige Lenker blickt zur Tür und verlässt den Sitz erst nach dem Anhalten. Beim Abbruch vor seiner Freigabe übernimmt die Verkehrssteuerung wieder. Danach bleibt er zu Fuss unterwegs. Beim Abbruch eines Ausstiegs bleibt die Spielfigur im Auto. Das Fahrzeug behält Raddrehung, Lenkeinschlag, Schäden und beim Fahrerwechsel seinen laufenden Motor. Das Getriebe führt die Drehzahl zum Leerlauf zurück. Nach dem Umschalten bewusst gehaltene Fahrbefehle bleiben bis zum Schliessen der Tür erhalten.

## Sitz und Gelenke

Die [Spielfigur](../src/playerPose.js) sitzt im offenen Mustang mit vorgestreckten Beinen und leicht zurückgelehntem Oberkörper. Die Skalierung des Modells bleibt auf allen drei Achsen bei 1. Die relative Höhe der Türöffnung begrenzt die Kopfbewegung beim Wechsel. Arme und Beine behalten ihre Segmentlängen. Jede Handfläche hat einen Abstand von 12,6 cm zum Handgelenk. Die beidarmige Lenkbewegung der Spielfigur und der [zehn Lenker](../src/citizenRig.js) orientiert sich am gemeinsamen Lenkradwinkel, an der Neigung und am Radius von 15,7 cm. Längs- und Querbeschleunigung, Rückwärtsfahrt sowie gerichtete Kontaktimpulse beeinflussen Schultern, Kopf und Blick.

Auf dem [Motorrad](../src/motorcyclePose.js) folgt die Hüfte der Schräglage. Schulterdrehung und Blick folgen Lenker und Kurve, der Helm richtet sich teilweise zum Horizont auf. Die Hände und Füsse beziehen ihre Ziele weiterhin von den Griffen und Rasten. Der [selbstständige Fahrer](../src/scooterModel.js) verwendet dieselben Bezugspunkte.

## Prüfung und Grenzen

Beim Einstieg links ins frühere waagrecht stehende Coupé wurde die Animation mit 120 Schritten pro Sekunde abgetastet. Ausgangspunkt der Figur war im Fahrzeugbezugssystem X = −1,85 m und Z = 0,15 m. Die Vergleichswerte gelten für das Skelett des GLB-Modells.

| Messgrösse | 0.8.0 | 0.9.0 |
| --- | ---: | ---: |
| Vertikale Skalierung im Sitz | 84 % | 100 % |
| Grösster Versatz des äusseren Fussgelenks vor seinem Schritt | 33,2 cm | unter 0,1 cm |
| Grösster Abstand des Handflächenpunkts zum Aussengriff beim Aufziehen | 53,8 cm | unter 0,1 cm |

Der Messpunkt der Hand liegt auf der lokalen Y-Achse des Handgelenks. Für den Fuss zählt die Distanz zur ersten Position am Beginn der Türanimation. Der Griff folgt dem tatsächlichen Drehwinkel der Tür. Der Vergleich umfasst das Aufziehen bis 1,039 rad.

`node --test test/cabin.test.js test/boarding.test.js test/citizenRig.test.js test/parking.test.js test/underpass.test.js test/motorcycleModel.test.js` prüft unter anderem beide Türen an allen elf Autos, Griffabstand bei bewegter Tür, Standfuss, Körpergrösse, Lenkrad, Abbruch, Parkhalte und die Rampen unter der Bahn.

Lokale Bildfolgen aus Chrome zeigen Coupé, Kleinwagen, SUV, Lieferwagen und Motorrad. Sie wurden mit den Spielmodellen und der Spielanimation vor neutralem Hintergrund erstellt. Die Prüfung misst keine Bildrate auf einem iPhone. Die Messpunkte approximieren Handflächen, Sohlen und Dachkante. Bei engen Sitzen, am Mitteltunnel, an beschädigten Türen oder auf stark unebenem Boden können einzelne Kleider- oder Karosserieteile kurz überlappen. Das während des Ladens sichtbare Ersatzmodell hat vereinfachte Gelenke.
