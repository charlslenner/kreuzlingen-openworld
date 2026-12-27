# Tunnel und Überdeckungen der A7

Die Geometrie folgt den beiden [getrennt importierten Richtungsfahrbahnen](A7-Import.md). In Fahrtrichtung Müllheim sind das die Abschnitte Girsberg, Junkholz, Fuchswies und Aspiholz. Auf der Rückfahrt erscheinen sie in umgekehrter Reihenfolge.

## Girsberg

Die [Projektbeschreibung der Fachgruppe für Untertagbau, S. 240–245](https://tdb.swisstunnel.ch/uploads/TS2001_636.pdf) zeigt das geologische Längsprofil und das Normalprofil im Fels. Der nördliche Tagbau misst darin etwa 470 m, die bergmännisch erstellte Strecke rund 1’200 m und der Tagbau Süd etwa 80 m. Die Beschreibung nennt Betonieretappen des Innengewölbes von 12,5 m und zwei unterschiedliche Steigungen.

[Die Innenverkleidung](../src/a7Tunnels.js) übernimmt die Aufteilung in drei Abschnitte. Die niedrigere Decke am Stadtrand geht in ein polygonales Gewölbe mit höherem Scheitel und anschliessend in das Südportal über. Die Fugenabstände orientieren sich an den Betonieretappen. Das Gitter aus dem Stadtmodell endet innerhalb des bergmännischen Teils. Beide Seiten dieses Übergangs haben dasselbe Profil. Die Leuchten folgen der Steigung, auch dort, wo im Stadtmodell eine Achse gegen die spätere Fahrtrichtung verläuft.

Die Strahlventilatoren sind aus dem Normalprofil abgeleitet. Auf der Seite zur zweiten Röhre liegen stilisierte grüne Querverbindungstüren. Die Richtungspfeile und Entfernungen beziehen sich auf die im Spiel dargestellten Türen und Portale. Die orangefarbenen Notrufnischen befinden sich auf der Aussenseite. Die allgemeine Funktion der Querverbindungen beschreibt das ASTRA im [Beitrag über Sicherheitsstollen und Verbindungen zwischen Röhren](https://blog.astra.admin.ch/wozu-werden-sicherheitsstollen-gebaut/). Die Einrichtungen dienen im Spiel der Orientierung und sind unbewegliche Kulisse. Ihre Ausführung, ihre Abstände und die Lichtverteilung sind Modellannahmen.

## Wildtierquerungen

Das [Verzeichnis der A7](https://de.wikipedia.org/wiki/Autobahn_A7_%28Schweiz%29) ordnet die drei kurzen Überdeckungen ein. Die Spielgeometrie verwendet die Länge der jeweiligen Kartensignatur. Dadurch sind kleine Abweichungen gegenüber der beschilderten Länge möglich.

Der [Energiebericht 2011 des ASTRA, Anhang 9.2.4](https://www.astra.admin.ch/dam/astra/fr/dokumente/abteilung_strasseninfrastrukturallgemein/energiebericht_zudennationalstrasseninbetrieb-2011.pdf.download.pdf/energiebericht_zudennationalstrasseninbetrieb-2011.pdf#page=39) führt Aspiholz und Fuchswies als zweiröhrige Gruppe ohne Lüftung auf. Im Spiel haben die kurzen Überdeckungen flachere Decken, dichte Leuchtenreihen, begrünte Aufsätze und Zäune. Der über die Kartendaten hinausgehende Ausbau ist eine gestalterische Annäherung.

[Die Portale](../src/a7Portals.js) schliessen den Längsversatz der Röhren mit einer schrägen Stirnwand. Flügelmauern, Farbgebung, Bepflanzung, Anlagen und die Profile sind für das Spiel konstruiert. Die befahrbaren Breiten und Kollisionsgrenzen folgen den bestehenden Abschnitten. Die Ausstattung verwendet nur farbige Dreiecke der jeweils aktiven Abschnitte. Es werden keine Fotos, Pläne oder fremden Modelle eingebunden.

## Prüfung

`node --test test/a7Tunnels.test.js` tastet die sichtbaren Innenflächen aller acht Röhren mit Strahlen ab, prüft den Übergang an beiden alten Tunnelenden und kontrolliert die Anzahl und die Koordinaten der Dreiecke. Die Portale am Stadtrand, beide Fahrtrichtungen, die Annäherung an die Wildtierquerungen und die Beleuchtung in Bewegung zusätzlich im Spiel ansehen.
