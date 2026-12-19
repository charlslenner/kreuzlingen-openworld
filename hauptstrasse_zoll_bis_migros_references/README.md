# Kreuzlingen Open World – Hauptstrasse vom Zoll bis zur Migros

## Auftrag
Überarbeite den rot markierten Abschnitt der Hauptstrasse im bestehenden 3D-Browserspiel. Nutze alle 19 Apple-Karten-Referenzbilder und die Übersichtskarte als Grundlage für eigenständig modellierte 3D-Geometrie. Erziele einen hohen Wiedererkennungswert durch Gebäudeformen, Fassaden, Strassenraum und Vegetation. Keine Street-View-/Look-Around-Panoramen in das Spiel einbinden.

## Streckenabgrenzung und Orientierung
- Start auf Schweizer Seite am Zollplatz an der Zollstrasse/Hauptstrasse. Wichtig: Bild 01 blickt nach Norden zum Zoll; Bild 02 zeigt die umgekehrte Richtung. Ab Bild 02 durchgehend südwärts in Richtung Migros. Der Zoll hier ist ein anderer Ort als der bereits bearbeitete Emmishofer Zoll an der Konstanzerstrasse.
- Verlauf gemäss markierter Karte: Brückenstrasse, Gartenstrasse/Freiestrasse, Bahnhofstrasse/Hafenstrasse (Bahnquerungsbereich), Bodanstrasse, Steinweg, Schützenstrasse, Sonnenweg, Neptunstrasse, Marktstrasse/Sandbreitestrasse und bis zum markierten Endpunkt unmittelbar vor dem Kreisel bei Migros (Löwenstrasse/Parkstrasse).
- Nicht über die markierte Strecke hinaus erweitern. Kein neues Gebiet in Deutschland. Die Migros dient als Zielpunkt: Die letzten Bilder zeigen die Annäherung, nicht ihre vollständige Fassade oder den gesamten Kreisel. Vorhandene Modelle und Kartendaten erhalten; nicht sichtbare Details nicht als verifiziert darstellen.
- Die Karte definiert die räumliche Abgrenzung; die Fotos definieren das Erscheinungsbild. Adresszeilen der Aufnahmen sind ungefähre Orientierung, keine verifizierten Kamerakoordinaten.

## Umsetzung
1. Lies AGENTS.md und analysiere die bestehende Karten-, Gebäude-, Terrain-, Asset-, Verkehrs- und Kollisionsarchitektur. Verwende deren Koordinatentransformation und vorhandene Grundrisse/Höhen. Starte möglichst das Spiel, um den Ist-Zustand zu prüfen.
2. Modellierung abschnittsweise:
   - Zollplatz: sichtbare historische Fassaden, Fensterläden, Dachformen und markante gewölbte Überdachung als vereinfachte architektonische Landmarke; Schweizer Weltgrenze und bestehende Spiellogik erhalten. Hotel SiX in der Gegenrichtung mit kontrastierendem Fassadenfeld und korrekter Fensteranordnung.
   - Brückenstrasse: heller historischer Bau mit Säulenvorbau und Treppen, grauweisser gestaffelter Wohn-/Geschäftsblock gegenüber. Bestehende Kreuzung und das aus dem vorigen Referenzpaket bekannte Eckgebäude wiederverwenden.
   - Nördlicher Wohnabschnitt: Hecken, Bäume, unterschiedlich hohe Wohnbauten, auskragende Balkone, historische Häuser mit profilierten Fenstern, Treppenanlagen und gepflasterte Parkbuchten. Sichtbares Hochhaus als Hintergrundsilhouette nur an existierender Position; temporäres Gerüst nicht dauerhaft nachbilden.
   - Gartenstrasse bis Bahnhofstrasse/Hafenstrasse: Veränderungen der Bebauungsdichte, die dunklen Sockel und sichtbaren Fensterachsen, historische Geschäftshäuser, Seitenräume und Geländer übernehmen. Bestehendes Höhenprofil und Bahn-/Strassenquerung korrekt verbinden, keine doppelte Bahntrasse.
   - Innenstadt/Begegnungszone: markante historische Eckhäuser mit Fensterläden, Ornamenten, Giebel-/Walmdächern und modernen Zwischenbauten. BODAN, Swisscom und übrige sichtbare Geschäftsgebäude differenziert modellieren, korrekte Ladenfronten mit Glas, Vordächern, Markisen und vorstehenden Geschossen. Keine generischen Reihen identischer Hausquader.
   - Südliches Ende: Mischung aus niedrigeren historischen Häusern, modernen Geschäftsbauten, Fassadenbegrünung und Gastronomie; Anschluss an bestehende Strasse zur Migros beibehalten.
3. Strassenraum: Nördlicher Abschnitt mit Tempo-30-Markierungen, weissen Fahrstreifen, gelben Schweizer Fussgängerstreifen, gepflasterten Parkstreifen und punktuellen Fahrbahnschwellen. An der Bahnhofstrasse/Hafenstrasse wechselt die Gestaltung zur Tempo-20-Begegnungszone. Ab dort breiter ebener Shared Space ohne durchgehende Mittellinie, blaue Parkfelder, gelbe markierte Sonderflächen wo sichtbar, niedrige Bordsteine, quer verlaufende Belagswechsel, Poller und Randinseln. Keine künstlich breite Standardstrasse.
4. Details: beidseitige Baumreihen entlang der Innenstadt, Baumgruben, Schutzrahmen, grosse Blumentröge, Sitzbänke, Veloständer, Abfalleimer, Tellerleuchten, Wartehäuschen, Aussengastronomie, Glasabtrennungen und Stufen. Objekte auf korrekte Seite setzen, Strassen und Gehwege nicht blockieren. Keine fotografierten Fahrzeuge oder Personen fest nachbilden.
5. Beschriftungen nur an physisch vorhandenen Fassaden/Schildern und nur eindeutig aus Referenzen ablesbare Namen, z.B. Hotel SiX, BODAN, Swisscom, Raiffeisen. Keine frei schwebenden Namenslabels, Navigationspfeile, erfundenen Ladenbezeichnungen oder kopierte Browseroberfläche. Keine Rekonstruktion temporärer Werbeplakate als dauerhafte Elemente erforderlich.
6. Materialien: differenzierte Putz-, Stein-, Ziegel-, Metall-, Glas- und Asphaltflächen, echte räumliche Tiefe durch Balkone, Dachüberstände, Fensterlaibungen, Vordächer und Schatten. Konsistente vorhandene Beleuchtung und Low-Poly-Grundstil beibehalten, visuelle Qualität gezielt erhöhen.
7. Performance: Instancing, wiederverwendbare Geometrie, geeignete LODs, Texturkompression, Sichtweiten-/Objekt-Culling und niedrige Draw-Call-Zahlen. Detailpriorität bei Fassaden, Innenstadtmöblierung und Landmarken in Spielperspektive. Desktop und mobiles Safari/PWA berücksichtigen. Keine globale Engine-Umstellung für diesen Auftrag.

## Bestandsschutz
- Bereits bearbeitete Brückenstrasse (Hauptstrasse bis Gottliebenstrasse), Konstanzerstrasse (SOCAR bis Emmishofer Zoll), Unterseestrasse und weitere individuelle Strecken nicht überschreiben. Gemeinsame Kreuzung an der Brückenstrasse ergänzen statt duplizieren.
- Alle bereits individuell modellierten Objekte, u.a. Gottliebenstrasse 17, Schützenstrasse 34, Thai Express, Tamoil, Finkernweg und Unterseestrasse 13, erhalten. Vorhandene Gebäude an der Hauptstrasse prüfen und in-place verbessern statt blind ersetzen.
- Unterführungen, Buslinien und Verkehrsrouten, NPC-Verhalten, Kollisionen, Steuerung, Spielfigur, Kamera, Speicherstände und Schweizer Weltgrenze nicht beschädigen. Referenzbilder nicht in öffentliche Spielassets kopieren.

## Visuelle und technische Abnahme
- Wenn möglich Vorher-/Nachher-Screenshots aus ähnlicher Blickrichtung erstellen und vollständige Strecke im Spiel befahren/ablaufen. Zollblick nach Norden, Hotel/Brückenstrasse nach Süden, Wohnabschnitt/Blumentröge, Gartenstrasse, Bahnhofstrasse/Hafenstrasse, Übergang zur Begegnungszone, Bodanstrasse, Schützenstrasse, Swisscom/Raiffeisen und Sandbreitestrasse vergleichen.
- Prüfe Gebäudereihenfolge, Stockwerkzahlen, Silhouetten, Grössenverhältnisse, Fenster, Dachformen, Strassenbreiten, Markierungen, Strassenmöblierung und Baumverteilung. Korrigiere sichtbare Abweichungen vor Abschluss, insbesondere den Wechsel von Tempo 30 zur Begegnungszone.
- Prüfe Anschlüsse und bereits bearbeitete Strassen in beiden Blickrichtungen, Kollisionen und Verkehr, Desktop-/Mobile-Viewport sowie projektübliche Build-/Lint-/Tests. Keine Tests behaupten, die nicht durchgeführt wurden.
- Berichte geänderte Dateien, modellierte Objekte, erhaltenen Bestand, tatsächlich ausgeführte Tests, visuelle Vergleiche und verbleibende Annahmen. Keine exakten Masse oder fehlenden Fassadendetails vortäuschen.

## Bildindex

- `00_karte_route_markiert.webp` – Rote Linie vom Zoll/Zollstrasse südwärts über Hauptstrasse bis unmittelbar vor den Kreisel bei Migros (Löwenstrasse/Parkstrasse).
- `01_zollplatz_blick_norden.webp` – Einzige Aufnahme mit Blick zum Zoll (nordwärts): historisches Haus Traube am Zoll links mit Fensterläden und Markise, helle Zollplatzbauten, charakteristische grünlich-graue gewölbte Überdachung und gelber Fussgängerstreifen.
- `02_wendung_richtung_migros.webp` – Blick südwärts: traditionelle helle Gebäude mit Fensterläden links, Hotel SiX rechts mit dunklem Fassadenfeld und Hotel-Schriftzug, Schweizer Fahnen, breite Strasse und 30-Markierungen.
- `03_brueckenstrasse_kreuzung.webp` – Links heller historischer Bau mit Säulenvorbau und Stufen, rechts grauweisser Mehrfamilien-/Geschäftsblock mit zurückgesetzten Balkonen. Gelber Fussgängerstreifen und Einmündung Brückenstrasse rechts.
- `04_hauptstrasse_wohnhaeuser.webp` – Links moderne helle Wohnbauten, Hecken und Bäume, rechts grauweisser Block und historischer Bau dahinter, beidseitige Parkbuchten, gebogene Strassenlampen.
- `05_hauptstrasse_gruenzone.webp` – Links Wohnbauten hinter dichter Hecke und Hochhaus im Hintergrund, rechts historisches weisses Haus und Grünflächen, gepflasterte Randzone und Parkplätze.
- `06_verkehrsberuhigung_blumen.webp` – Zwei grosse bepflanzte Randtröge, markierte Fahrbahnschwelle, links vorspringende Balkone und grüne Hecke, rechts Treppenanlage und gepflasterte Flächen.
- `07_richtung_gartenstrasse.webp` – Fortsetzung der Wohnbebauung; beidseitig Bäume und Parkierung, Blumenbehälter, historische Fassaden rechts.
- `08_gartenstrasse_freiestrasse.webp` – Gelber Fussgängerstreifen, links moderner länglicher Bau mit dunklem Sockel, rechts helles historisches Eckhaus und Geschäftsfassade, Gartenstrasse/Freiestrasse gemäss Karte lokalisieren.
- `09_hauptstrasse_22.webp` – Links modern gerasterte Fassade mit dunkel gefliestem Erdgeschoss und rosafarbenen Sonnenstoren, rechts moderne helle Wohn-/Geschäftshäuser, Fahrbahnschwelle und Pflanztröge.
- `10_bahnhofstrasse_annaeherung.webp` – Strassenabschnitt mit seitlichen Geländern, links Grün und Weg, rechts ornamentierte historische Fassade und Geschäftsvorplatz, Kreuzung Bahnhofstrasse/Hafenstrasse voraus.
- `11_bahnhofstrasse_hafenstrasse.webp` – Kreuzung und Eingang zur Begegnungszone: historisches Eckhaus mit dunklen Läden, Poller, anders gestaltete Beläge und Zonenschild; vorhandene Bahn-/Strassengeometrie respektieren.
- `12_begegnungszone_20.webp` – Tempo 20 auf Fahrbahn, blaue Parkfelder, breite flache Geh-/Shared-Space-Flächen, Geländer, moderne Tellerleuchten, historische und moderne Geschäftsfassaden.
- `13_bodanstrasse.webp` – Links historisches Steingebäude und BODAN-Fassade mit grossen Fenstern, Stufen und Sitzbänken, rechts brauner Backsteinbau mit Ladenfenstern und Markisen, Bäume in Pflanzinseln.
- `14_steinweg.webp` – Breite Begegnungszone, links moderner Geschäftsbau mit Vorplatz, Stufen und Steinskulptur, rechts Aussengastronomie mit bordeauxfarbenem Schirm und Glaselementen.
- `15_schuetzenstrasse.webp` – Kreuzung Schützenstrasse, links moderne Glas-/Metallfassade, rechts weisses Eckhaus mit grünen Läden und gerundetem Ladenvorbau, quer verlaufender heller Belagsstreifen.
- `16_swisscom_ciao_ciao.webp` – Rechts markanter beigegrauer Büroblock mit vertikaler Fenstergliederung und Swisscom-Schriftzug sowie Ciao Ciao mit dunklem steinverkleidetem Sockel; links Ladenfronten und Balkonbepflanzung.
- `17_sonnenweg.webp` – Rechts beige Geschäftsfassade mit Raiffeisen-Schriftzug, Glaswartehäuschen und Sitzbank; links kleinteilige Ladengeschäfte, blaue Parkflächen und Bauminseln.
- `18_neptunstrasse.webp` – Links dunkler moderner Geschäftsbau mit horizontalen Fensterbändern, rechts dicht begrünte Fassade und niedriges Geschäftsgebäude, Begegnungszone mit Parkplätzen und Strassenmobiliar.
- `19_sandbreitestrasse_richtung_migros.webp` – Traditionelle helle Häuser mit roten Fensterläden und Eingangstreppen, Geschäfte und Gastronomie auf beiden Seiten; Baumreihe, blaue Parkbuchten, Sandbreitestrasse voraus. Letzte Strassenaufnahme, Migros-Fassade nicht ausreichend sichtbar.

Original-Screenshots unverändert. Unterschiedliche Wetterlagen sind keine Vorgabe für das Spiellicht.
