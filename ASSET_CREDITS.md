# Herkunft der Spielressourcen

## NPC-Stimmen

Für die männlichen NPCs wurden sechs Originalaufnahmen bereitgestellt und unverändert übernommen. Eine separate Lizenz zur Weiterverwendung wurde nicht mitgeliefert.

- [Stimme-bereinigt.mp3](src/Stimme-bereinigt.mp3)
- [Stimme-1828-bereinigt.mp3](src/Stimme-1828-bereinigt.mp3)
- [Stimme-1829-bereinigt.mp3](src/Stimme-1829-bereinigt.mp3)
- [Stimme-1837-bereinigt.mp3](src/Stimme-1837-bereinigt.mp3)
- [Stimme-1839-bereinigt.mp3](src/Stimme-1839-bereinigt.mp3)
- [Stimme-1845-bereinigt.mp3](src/Stimme-1845-bereinigt.mp3)

[npcVoices.js](src/npcVoices.js) wählt den Zuruf zufällig aus. [Web Audio](src/audio.js) passt bei der Wiedergabe Lautstärke und Stereoposition an die Entfernung und Blickrichtung an.

## Kampfentscheidungen und Posen

Die [Kampf-KI](docs/Kampf-KI.md) überträgt Entscheidungsabläufe aus der lokal bereitgestellten reVC-Referenz in die vorhandene JavaScript-Simulation. Der Bericht nennt Referenzdateien, eigene Ergänzungen und die offenen Fragen zur dortigen Lizenz «MIT-PoU». Die Posen in [counterPose.js](src/counterPose.js) verwenden die bestehenden Skelette und die berechneten Bahnen des Spiels. Aus reVC wurden keine Modelle, Texturen, Tonaufnahmen oder Animationsdateien übernommen.

## Ford Mustang Foxbody 5.0 V8 Cabriolet (1989)

Das [Blender-Modell](scripts/foxbody/build.py) ersetzt das schwarze Coupé am bisherigen Standort. Als Vorlage diente das bereitgestellte Frontfoto. Die Proportionen orientieren sich an den [Abmessungen des LX 5.0 Cabriolets](https://www.automobile-catalog.com/make/ford_usa/mustang_3gen/mustang_3gen_lx_convertible/1989.html). Eine [Heckansicht](https://classiccardb.com/ford/212500-989-ford-mustang-lx.html) diente als Anhaltspunkt für Gepäckträger und Endrohre. Innenraum, Heck, Unterboden, Scharniere und verdeckte Details sind Annäherungen. Die Fünfspeichenfelgen folgen dem Foto.

[Karosserie](scripts/foxbody/body.py), [Leuchten und Stossfänger](scripts/foxbody/fascia.py), [Hauben und Verdeck](scripts/foxbody/deck.py), [Innenraum](scripts/foxbody/interior.py), [Räder](scripts/foxbody/wheels.py) sowie [Geometrie und Materialien](scripts/foxbody/geometry.py) wurden für diese Studie erstellt. Die Bildrechte bleiben bei den jeweiligen Rechteinhabern. Keine Fotos, fremden 3D-Modelle, Markenlogos oder externen Texturen sind eingebettet. Die [Kompression und Prüfung](scripts/foxbody/compress.mjs) verwendet die bestehenden Pakete Meshoptimizer und Three.js (beide MIT).

[Spielaufbereitung](scripts/foxbody/game.py) und [Fahrzeugexport](scripts/vehicles.py) erzeugen den Eintrag `Auto0` in [fahrzeuge.glb](src/models/fahrzeuge.glb) mit Vertexfarben, zerlegbaren Karosserieteilen und einem vereinfachten Motorraum. [carModel.js](src/carModel.js) erzeugt die Fernansicht. Die lokale Arbeitsdatei `.tools/Foxbody/Foxbody.blend`, die beiden Studioexporte und die Kontrollaufnahmen bleiben ausserhalb des Spiels und von Git. Die [Hinweise zum Modell](scripts/foxbody/README.md) beschreiben den Aufbau und die Drehpunkte.

Für den [V8-Klang](src/engineSound.js) werden Zündimpulse, zwei Auspuffwege und Ansauggeräusche im Spiel synthetisiert. Als technische Referenz diente die [Zündfolge des 5.0 H.O.](https://msprodimages.com/BrandResources/COM/COM_Master_Referance_Guide_2016.pdf#page=43). Alle Klangparameter sind eigene Annäherungen. Es werden keine fremden Aufnahmen verwendet.

## avec-Shop an der Konstanzerstrasse 35

Der [Flyer «Januar-Special 2027»](src/avec-januar-2027.jpg) auf dem [Werbeaufsteller vor dem Eingang](src/shopfront.js) ist die unveränderte, bereitgestellte Datei `7BF6946E-AFD2-40D5-BCA8-FBFA338311F7.JPEG` (1’728 × 2’304 Pixel). Die Bildrechte verbleiben bei den jeweiligen Rechteinhabern. Eine separate Lizenz wurde nicht mitgeliefert.

Die 18 bereitgestellten Fotos `IMG_0320.HEIC` bis `IMG_0337.HEIC`, ihre JPG-Ansichten und die Grundrissskizze im Bildatlas dienten als private Zeichenvorlagen. Die Bildrechte verbleiben bei den jeweiligen Rechteinhabern. Keine Bildausschnitte, Personen aus den Aufnahmen, internen Aushänge, Belege oder Codes wurden übernommen. Die Vorlagen und Vergleichsbilder bleiben lokal ausserhalb von Git und Spielausgabe.

Die Modelle für [Eingang, Kaffee und Bakery](src/shopEntrance.js), [Kühlwand](src/shopCooling.js), [Regale, Früchte und Glacétruhe](src/shopShelves.js) sowie [Kasse, Spüle und Ofen](src/shopCheckout.js) sind eigene Low-Poly-Arbeiten. [Decke und Ladenatlas](src/shopInterior.js) sowie [Bodenplatten, Matte und Aufkleber](src/ground.js) entstehen im Spiel aus Geometrie und selbst gezeichneten Motiven. Die Schriftzüge dienen der Ortsdarstellung. Verpackungen, Etiketten und Bildschirminhalte sind vereinfacht und frei gestaltet. Es kamen keine externen Modelle, Texturen oder Lizenzabhängigkeiten hinzu.

Die [Masse](src/shopLayout.js) beziehen sich auf die bestehende Gebäudehülle und die offene Tür. Platten, Fensterteilungen und wiederkehrende Regalfelder geben Anhaltspunkte für die Proportionen. Die Verkaufstiefe, die hinteren Wandversätze und das kurze Stück Lager sind Schätzungen. Verdeckte Nebenräume sind nicht ausgebaut. Die Vitrine, der blaue Aufsteller und die Schirme sind gegen die Presseseite versetzt, damit die Türmitte bis zum Wartepunkt bei z = −5,6 m frei bleibt.

## Intro

[src/intro.mp4](src/intro.mp4) ist der für Kreuzlingen Open World bereitgestellte Higgsfield-Export `hf_20261225_213819_c668e0df-fa16-4603-bbd5-56d053dc948d.mp4`. Bild und Ton wurden unverändert übernommen (15 Sekunden, 1280 × 720, 24 Bilder pro Sekunde). [src/intro.jpg](src/intro.jpg) zeigt ein Standbild aus dem Film bei 0,12 Sekunden. Eine separate Lizenz für die Weiterverwendung des Videos wurde nicht mitgeliefert.

## Bahnhof Kreuzlingen

**Thurbo GTW 2/8, RABe 526.** Das eigene Blender-Modell entstand nach den zwei bereitgestellten Aussen- und Innenaufnahmen. Referenzen für Masse und Form sind das [Datenblatt von Stadler und Thurbo](https://www.thurbo.ch/fileadmin/user_upload/Ueber_Thurbo/thurbo-datenblatt-gtw.pdf), die [Typenzeichnung BU_2108440](https://rail-sim.de/forum/wcf/attachment/621637-gtw23-typenskizze-ausbhb-orig-pdf/), die [Thurbo-Fahrzeugübersicht](https://www.thurbo.ch/ueber-thurbo/fahrzeuge/) und die Fotos der [Front in Rümikon](https://bahnbilder.ch/picture/3796) sowie des [Seitenfensters der kurzen Variante](https://www.rail-pictures.com/1200/red-door-thurbo-720-8-stands-39700.jpg). Rechte an Vorlagen und Kennzeichen bleiben bei den jeweiligen Rechteinhabern. Keine fremden 3D-Modelle, Vorlagenbilder, Zeichnungen oder Schriftdateien sind eingebettet. Die nachgebildeten Anschriften dienen der Fahrzeugdarstellung.

Der [Blender-Export](scripts/thurbo.py) vereinfacht die Einrichtung, öffnet die Türen zum Perron und erzeugt die Fernmodelle. Die [Komprimierung](scripts/thurbo.mjs) mit dem vorhandenen Meshoptimizer liefert [thurbo.glb](src/models/thurbo.glb). Das [Stoffmuster der Sitzpolster](src/thurbo.js) wird im Spiel mit 128 × 128 Pixeln erzeugt. Die Sitzanordnung, die schmalere WC-Kabine, die Tritte, technische Details, Standposition und Zielanzeige sind Modellannahmen. Die Quelldatei `.tools/Thurbo/Thurbo.blend` und die Zwischenstände in `.tools/thurbo-export/` bleiben lokal.

Die Grundrisse, Gleis- und Tunnelachsen sowie das Höhenraster stammen aus den im Projekt vorhandenen Daten von swisstopo. Die 38 lokalen Vorlagen aus `HB.zip` sind unter `.tools/hb-analyse/bilder.json` ihren Originalnamen zugeordnet. Die Bildrechte bleiben bei den jeweiligen Rechteinhabern. Weder Fotos noch Kartenausschnitte oder Werbemotive werden mitgeliefert. Die [Zugänge, Gleise und Ausstattung](docs/Bahnhof.md) bestehen aus eigener Geometrie. Die zwei abstrakten Plakate, Velosymbole, Texttafeln sowie die Muster für Pflaster und Schotter werden im Projekt erzeugt.

## Strecke von der Pizzeria Mamma Mia bis zum Bahnhof

Die 81 Strassenaufnahmen vom 25. Dezember 2026 und die eingezeichnete Routenkarte in `mamamia-bhf_references/` dienten ausschliesslich als lokale Ansichtsvorlagen. Bildrechte verbleiben bei den jeweiligen Rechteinhabern. Das Spiel verwendet keine Bildausschnitte oder Texturen daraus.

Die eigenen Modelle in [mammaFacades.js](src/mammaFacades.js) und [nationalFacades.js](src/nationalFacades.js) sowie die Ergänzungen in [loewenFacades.js](src/loewenFacades.js) und [bahnhofFacades.js](src/bahnhofFacades.js) folgen den vorhandenen Grundrissen. Dachhöhen, Fassaden und Grundstücksdetails sind aus den Ansichten geschätzt. [mammaStreet.js](src/mammaStreet.js), [nationalAxis.js](src/nationalAxis.js), [nationalStreet.js](src/nationalStreet.js) und [nationalGardens.js](src/nationalGardens.js) verwenden die vorhandenen swisstopo-Daten, das Geländemodell und die bereits lizenzierten Baumarten. Es kamen keine externen Modelle hinzu.

## Eigene Arbeiten in Version 0.9.0

Die elf Autos, das Motorrad und die Figuren verwenden die bestehenden Modelle. Die neuen Fahr- und Einstiegshaltungen entstehen in [cabin.js](src/cabin.js), [boarding.js](src/boarding.js), [motorcyclePose.js](src/motorcyclePose.js) und [citizenRig.js](src/citizenRig.js). Das Projekt ergänzt eigene Schritt-, Schlag- und Reaktionsbewegungen sowie lokal synthetisierte Geräusche. Die Zollschranken in [customs.js](src/customs.js) bestehen aus selbst modellierten Bauteilen. Es wurden keine fremden Spielinhalte übernommen.

## Eigene Arbeiten in Version 0.8.0

| Ressource | Urheber und Quelldateien | Verwendung und Bearbeitung |
| --- | --- | --- |
| Elf Autos und Sportmotorrad | Projekt Kreuzlingen Open World, [Fahrzeugaufbereitung](scripts/vehicles.mjs), [Blender-Modellierung](scripts/vehicles.py), [Motorrad](src/motorcycle.js) | [fahrzeuge.glb](src/models/fahrzeuge.glb) enthält neu konstruierte Karosserien und die weiterbearbeitete eigene Maschine. Einzelteile mit lokalen Drehpunkten, Vertexfarben, vereinfachte Karosserien und Meshopt-Kompression. |
| Passanten und Lenker | Projekt Kreuzlingen Open World, [Blender-Modellierung](scripts/passanten.py) und [Posen](src/citizenRig.js) | [passanten.glb](src/models/passanten.glb) enthält zwölf selbst konstruierte Körper mit Skelett, Kleidung und zwei geometrischen Detailstufen. Das Spiel ergänzt Gang, Gestik, Sitz- und Sturzbewegungen. |
| Motoren und Geräusche | Projekt Kreuzlingen Open World, [engineSound.js](src/engineSound.js) und [audio.js](src/audio.js) | Eigene Synthese über Web Audio. Elf Gruppen mit je vier Drehzahlbereichen, dazu lokale Fahr-, Schritt-, Kontakt- und Umgebungsgeräusche. Die Sprachaufnahmen sind unter «NPC-Stimmen» aufgeführt. Keine Musik. |
| Spielfigur | Eigene Modellierung in Blender nach der bereitgestellten Bildvorlage. Das Standmodell `.tools/Figur/Spielfigur.blend` bleibt lokal. | [Blender-Aufbereitung](scripts/player.py), [Körper](scripts/playerSkin.mjs), [Finger](scripts/playerHands.mjs) und [Export](scripts/player.mjs) nach [spielfigur.glb](src/models/spielfigur.glb). Gesicht, Kurzhaarfrisur, Hände, T-Shirt, Jeans und Schuhe mit Eckpunktfarben. Skelett und Bewegungen siehe unten. |
| Bewegungen und Reaktionen | Projekt Kreuzlingen Open World, [playerPose.js](src/playerPose.js), [strike.js](src/strike.js), [bodyReaction.js](src/bodyReaction.js) und [motorcycleCrash.js](src/motorcycleCrash.js) | Prozedurale Bewegungen auf den vorhandenen und neuen Figuren. |

Für diese Ergänzungen fallen keine zusätzlichen Quellenangaben Dritter an. Die Referenz für das Fahrgefühl lieferte keine Modelle, Animationen, Audiodateien, Texturen oder Programmteile. Die Entwicklungswerkzeuge Blender und [Meshoptimizer](https://github.com/zeux/meshoptimizer) werden für den Export verwendet. Three.js liefert den lokalen Meshopt-Decoder mit. Die Lizenzen dieser Werkzeuge bleiben bei den jeweiligen Projekten.

## Bereits vorhandene externe Modelle

| Modell und Ersteller | Quelle und Lizenz | Lokale Datei und Änderungen | Quellenangabe |
| --- | --- | --- | --- |
| Ultimate Modular Men Pack von Quaternius | [Original](https://quaternius.com/packs/ultimatemodularcharacters.html), [GLB-Bezug über Ducz.CharacterCreator](https://github.com/LuanDucate/Ducz.CharacterCreator), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [spielfigur.glb](src/models/spielfigur.glb) nutzt das Skelett und die Animationen für Stand, Gehen und Rennen aus dem Paket. Die Sprungbewegung stammt aus dem Projekt. | Freiwillige Nennung von Quaternius. |
| Maple Trees Pack von LOLIPOP | [Sketchfab](https://sketchfab.com/3d-models/maple-trees-pack-lowpoly-game-ready-lods-b5d2833c258f4054a01ee2b4ef85adf0), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | [baeume.glb](src/models/baeume.glb). Zwei Ahorne mit reduzierten Geometrien, verkleinerten Texturen und bereinigten Dreiecken. | Maple Trees Pack von LOLIPOP, CC BY 4.0, bearbeitet. Links und Änderungshinweis beibehalten. |
| Pine Trees Pack von LOLIPOP | [Sketchfab](https://sketchfab.com/3d-models/pine-trees-pack-lowpoly-game-ready-lods-e1e9c07b8e2e445c943fec660beefba2), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | [baeume.glb](src/models/baeume.glb). Eine Kiefer mit denselben Optimierungen. Beide Baumpakete wurden über [Vestige](https://github.com/milnet01/Vestige/blob/main/THIRD_PARTY_NOTICES.md#realistic-trees--assetsmodelsnaturegamereadypinefirmaple) bezogen. | Pine Trees Pack von LOLIPOP, CC BY 4.0, bearbeitet. Links und Änderungshinweis beibehalten. |
| Spectral GT RS von Jaron K. Bragg | [Original](https://github.com/JaronKBragg7337/spectral-gt-rs), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [sportwagen.glb](src/models/sportwagen.glb). Archivbestand aus 0.5.0. Seit 0.6.0 vom Build ausgeschlossen, in 0.8.0 unverändert. | Freiwillige Nennung des Urhebers. |

## Ortsdaten

Die [Dokumentation der Kartenaufbereitung](README.md#standort-und-geodaten) nennt Produkte, Kacheln, Bezugszeitpunkte und Modellannahmen im Einzelnen. Für Version 0.9.0 ergänzen [alti.mjs](scripts/alti.mjs) und [scenery.mjs](scripts/scenery.mjs) die sichtbaren Höhen ausserhalb des bisherigen Rasters. [GELAENDE.md](GELAENDE.md) beschreibt die Glättung und den Anschluss an das Schweizer Gelände.

| Quelle und Nutzungsbedingungen | Lokaler Ausschnitt und Verarbeitung | Quellenangabe |
| --- | --- | --- |
| Bundesamt für Landestopografie, [Vektorkarte](https://docs.geo.admin.ch/visualize-data/vector-tiles.html), SWISSIMAGE, swissBUILDINGS3D, swissALTI3D und swissBOUNDARIES3D, [Nutzungsbedingungen für freie Geodaten](https://www.swisstopo.admin.ch/de/nutzungsbedingungen-kostenlose-geodaten-und-geodienste) | `src/area.json`, `detail.json`, `terrain.json`, `horizon.json`, `border.json`, `tunnels.json`, `bridges.json` und `arcades.json`. Ausschnitt, Drehung und Aufbereitung als Grundrisse, Höhen, Baukörper, Strassen, Konturen und Bodenmaske. Das Luftbild dient auch als Zeichenreferenz. Die Kulisse ergänzt das Geländenetz mit separat geglätteten Werten aus denselben lokalen swissALTI3D-Kacheln. | Geodaten © swisstopo |
| [OpenStreetMap](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) | `src/orientation.json`, `borderOsm.json` und `konstanz.json`. Getrennte Auszüge für Orientierung, Grenzbereich und Konstanz. Seit 0.9.0 bilden die vorhandenen deutschen Gebäude, Wege, Schienen und Bäume die sichtbare Kulisse. Grenznahe Enden werden bei der Darstellung an den Schweizer Belag angepasst. | © OpenStreetMap contributors, ODbL 1.0. Lizenzlink und getrennte Datenbestände beibehalten. |

## Fahrzeuge in der Garage von Schloss Bernegg

Eigene, stilisierte Blender-Modelle für Kreuzlingen Open World nach zwei vom Nutzer bereitgestellten Fotos. Der Wagen orientiert sich am Lamborghini Huracán LP 640-4 Performante auf `lamborghini-huracan-lp640-4-performante-c781101082017224052_1.jpg` mit dem Bildhinweis Autogespot. Die Maschine orientiert sich an der Seitenansicht in `Harley-Davidson-V-Rod-Custom-2.jpg`. Die Rechte an den Fotos verbleiben bei den jeweiligen Rechteinhabern. Die Fotos dienen allein als Zeichenreferenz. Sie sind weder im Projekt enthalten noch als Texturen eingebunden. Die Modelle tragen keine Markenlogos. Abmessungen, nicht sichtbare Seiten, Innenraum, Kontrollschilder und Fahrwerte sind eigene Annäherungen für das Spiel.

- [Huracán](scripts/berneggVehicles/huracan.py) mit Profilquerschnitten, separaten Türen, Scheiben, Heckflügel, Lichtleitern, Innenraum und Radteilen. Verwendet die projekteigenen [Geometriefunktionen](scripts/foxbody/geometry.py). Spielmodell [huracan.glb](src/models/huracan.glb).
- [V-Rod](scripts/berneggVehicles/vrod.py) mit V-Motor, Doppelauspuff, Gabel, Lenkung, Schwinge und Seitenständer. Spielmodell [vrod.glb](src/models/vrod.glb).

Der [Blender-Export](scripts/berneggVehicles/build.mjs) mit Meshoptimizer liefert je eine Nah- und Fernansicht mit Vertexfarben. Die editierbaren Dateien `.tools/BerneggVehicles/Huracan.blend` und `.tools/BerneggVehicles/V-Rod.blend` bleiben lokal. [Motorgeräusche](src/engineSound.js) entstehen im Spiel aus eigenen synthetischen Zündimpulsen für zehn bzw. zwei Zylinder. Keine fremden 3D-Assets oder Tonaufnahmen.

## Schloss Bernegg · Berneggstrasse 6, Kreuzlingen

Lage und Gebäudetyp nach dem [Hinweisinventar des Kantons Thurgau, Objekt 413062](https://map.geo.tg.ch/apps/denkmaldatenbank/services/Bauwerk/createAndOutputPDF?id=413062), LV95 2’729’264 / 1’278’462. Die zugehörigen vier Grundrisse, das Gelände und der Strassenanschluss stammen aus den vorhandenen swisstopo-Daten. Das breitere Modell steht mit seinem Ursprung 4 m östlich des Inventarpunkts. Keine Abbildungen oder Texte aus dem Inventar sind eingebettet.

Eigenes Blender-Modell für Kreuzlingen Open World. Innenausbau, Garten, Zufahrt und Landeplatz sind fiktiv. Die lokale Datei `.tools/Bernegg/Lieferung/Schloss Bernegg.blend` bleibt ausserhalb von Git. [Blender-Export](scripts/berneggExport.py) und [Kompression](scripts/berneggExport.mjs) erzeugen [bernegg.glb](src/models/bernegg.glb) ohne Filmkulisse und Fahrzeuge, mit angepasstem Westgarten, Treppenpodest und offenem Pool. Das Spiel ergänzt Rolltor, Anschrift, Becken und Wasser. Keine fremden 3D-Modelle oder Texturen.

## Doldenhof · Freiestrasse 4, Kreuzlingen

- Eigene lokale Blender-Rekonstruktion des 2023 fertiggestellten Wohnhauses von Susanne Fritz Architekten. Als Vorlagen dienten die auf [Swiss Arc, Projekt 13189962](https://www.swiss-arc.ch/de/projekt/doldenhof/13189962) veröffentlichten Pläne und Projektfotos von Pierre Kellenberger. Originalpläne, Fotos und die Blender-Arbeitsdatei bleiben lokal ausserhalb des Spielprojekts. Es werden keine fremden Bilddateien als Texturen verteilt. Die Rechte an den Vorlagen verbleiben bei den jeweiligen Rechteinhabern.
- Standort gemäss [amtlichem Gebäudeadressverzeichnis von swisstopo](https://api3.geo.admin.ch/rest/services/ech/MapServer/ch.swisstopo.amtliches-gebaeudeadressverzeichnis/103235995?sr=2056), EGID 191973968. Drehung und Lage sind aus den vorhandenen swisstopo-Grundrissen abgeleitet, EG auf Plankote 406,00 m ü. M. Der Geländeanschluss, die Rampenzufahrt und einzelne Türanschläge wurden für die Spielphysik angepasst.
- `scripts/doldenExport.mjs` und `scripts/doldenExport.py` bündeln Geometrie, reduzieren Detailflächen und komprimieren sie mit meshoptimizer. `src/models/doldenhof.glb` enthält die statischen Bauteile und eine frei gestaltete Einrichtung. Der Export ersetzt die Blender-Materialien durch Flächenfarben und Spielmaterialien. Vorhänge entfallen an den Durchgängen. Türblätter, Lift, Schutzlogik und Steuerung sind eigens für das Spiel erstellt. `src/doldenWalls.json` und `src/doldenFurniture.json` enthalten die aus dem Modell abgeleiteten Hindernisse.

## Studiocharakter, Verkehrsautos und E-Scooter

Die folgenden Blender-Modelle wurden vom Nutzer für dieses Spiel bereitgestellt. Die Arbeitsdateien, Werkstattbilder und Referenzfotos bleiben lokal. Eine separate Lizenz zur Weitergabe der Modelle wurde nicht mitgeliefert. Die Fahrzeugnamen dienen der Zuordnung der Vorlagen.

- Der [Studiocharakter](src/models/studiofigur.glb) stammt aus `.tools/Studiofigur/Studiofigur.blend`. [Blender-Aufbereitung](scripts/studiofigur.py) mit vereinfachtem Netz, Farbwerten, zehn Gelenken und Faustpose. Der bestehende Mitarbeiter behält seine Aufgaben und Reaktionen.
- Der Audi S6 Avant und der Mercedes-AMG GT Black Series stammen aus `.tools/S6_Avant/S6_Avant.blend` und `.tools/AMG_GT/AMG_GT_Black_Series.blend`. [Aufbereitung](scripts/studioCars.py) und [Export](scripts/vehicles.mjs) mit beweglichen Teilen und vereinfachten Fernmodellen nach [fahrzeuge.glb](src/models/fahrzeuge.glb). Die Kontrollschilder sind fiktiv. Logos entfallen.
- [E-Scooter](src/models/roller.glb) aus `.tools/Xiaomi_Scooter/Xiaomi_Scooter.blend`, mit [beweglicher Gabel, Rädern und Seitenständer](scripts/electricScooter.py) und [Kompression](scripts/electricScooter.mjs). Die Standorte und Fahrwerte sind Annahmen für das Spiel. Alle sechs Roller teilen die Geometrie.

## Dreispitz Sport- und Kulturzentrum, Kreuzlingen

- Eigener Blender-Entwurf für dieses Spiel in `.tools/Dreispitz/Entwurf/Dreispitz.blend`. Baukörper, Freitreppe, Foyer, Konzertsaal, Bestuhlung, Bühne, Konzertflügel und Galerie sind selbst modelliert. Die lokale Quelldatei und die Referenzaufnahmen bleiben ausserhalb von Git und Build.
- Als Zeichen- und Massreferenzen dienten die [Stadt Kreuzlingen](https://www.kreuzlingen.ch/inhalt/dreispitz-sport-und-kulturzentrum), das [Kulturangebot des Dreispitz](https://dreispitz-kreuzlingen.ch/angebot-kultur/) und die städtischen Buchungsseiten für [Saal](https://bookeria.ch/stadt-kreuzlingen/dreispitz-saal), [Foyer](https://bookeria.ch/stadt-kreuzlingen/dreispitz-foyer-eingang) und [Esplanade](https://bookeria.ch/stadt-kreuzlingen/dreispitz-esplanade). Die lokalen Strassenansichten 00, 15, 17 und 18 ergänzen die Aussenansicht. Fotos, Pläne und fremde Texturen sind im Spiel nicht enthalten.
- [Lage und Ausrichtung](src/dreispitzSite.js) folgen dem swisstopo-Grundriss der Spielkarte. Anschlusshöhen, der Verlauf der Galerietreppe und verdeckte Baudetails sind Modellannahmen. Die Anpassung der Freitreppe berücksichtigt das Gefälle der Pestalozzistrasse und hält das Trottoir frei.
- Der [Blender-Export](scripts/dreispitzExport.py) öffnet die Glaseingänge und bereitet die Durchgänge vor. Die [Meshopt-Aufbereitung](scripts/dreispitzExport.mjs) schreibt [dreispitz.glb](src/models/dreispitz.glb). Der [Modelllader](src/dreispitzModel.js) setzt 460 Instanzen des gleichen Stuhls und ergänzt die Saalbeleuchtung. [Treppen und Geländer](src/dreispitzAccess.js) verwenden die Laufhöhen des Spiels.

## Bad Egelsee, Hauptstrasse 88a, Kreuzlingen

- Die vom Nutzer bereitgestellte Blender-Studie `Bad-Egelsee/Bad-Egelsee.blend` zeigt den Ausbau von 2023 und die Sanierung von 2025. Die zugehörige Datei `Quellen-und-Modellannahmen.md` nennt die [Abstimmungsbotschaft der Stadt Kreuzlingen vom 4. März 2018](https://s.kreuzlingen-5sb.prod.ch.ymc.host/media/05/egelsee_volksbotschaft_a4_homepage.pdf) auf den Seiten 6, 12, 21 und 22, die Projekte [Sportbad](https://www.gffarch.ch/projekte/neubau-hallenbad-kreuzlingen) und [Sanierung](https://gffarch.ch/projekte/sanierung-bad-egelsee-kreuzlingen) von Gähler Flühler Fankhauser Architekten sowie Fotografien von Nina Baisch. Pläne, Fotos, Kamerafahrt und Blender-Original bleiben lokal ausserhalb des Spielpakets. Den Begleitunterlagen liegt keine Freigabe zur Veröffentlichung oder Weitergabe bei.
- Lage, Drehung und Anschlusshöhen im Spiel sind Näherungen anhand der swisstopo-Grundrisse und des Geländes der Spielkarte. Das Blender-Modell enthält keine amtlichen Koordinaten. [egelseeSite.js](src/egelseeSite.js) ordnet die beiden Hallen und den Verbindungspavillon den bestehenden Gebäudeflächen zu und erhält den angrenzenden Schultrakt.
- Der [Blender-Export](scripts/egelseeExport.py) übernimmt die Sammlungen 01 bis 04 sowie die Velobügel, vereinfacht Kleinteile und Materialien, öffnet Durchgänge, verkürzt den Treppenlauf am Empfang und ergänzt Wegweiser. [Aufbereitung und Meshopt-Kompression](scripts/egelseeExport.mjs) erzeugen [egelsee.glb](src/models/egelsee.glb). Bewegliche Türen, Kollisionen, Licht, Wasser, Schwimmbewegungen der vorhandenen Spielfigur und die im Spiel erzeugten Wassergeräusche sind eigene Ergänzungen. Der Decoder stammt wie bei den Wohnhäusern aus der lokalen Three.js-Installation.

## Haldenstrasse 7, Kreuzlingen

- Die lokale Datei `Haldenstrasse-7.blend` rekonstruiert das Mehrfamilienhaus von Heusel Reinery Architekten AG nach den in der mitgelieferten Dokumentation genannten [Plänen und Fotografien bei Swiss Arc](https://www.swiss-arc.ch/de/projekt/mehrfamilienhaus-haldenstrasse-/13198744). Das Modell ist eine Annäherung. Sämtliche Wohnungseinrichtungen sind frei gestaltet. Originalpläne, Fotografien, die Nachbarbebauung der Studie und das Blender-Original sind nicht im Spielpaket enthalten. Die Dokumentation weist auf ungeklärte Rechte an Architektur, Vorlagen und abgeleiteten Darstellungen hin. Eine Freigabe zur Veröffentlichung liegt dem Projekt nicht bei.
- [Amtliches Gebäudeadressverzeichnis von swisstopo](https://api3.geo.admin.ch/rest/services/ech/MapServer/ch.swisstopo.amtliches-gebaeudeadressverzeichnis/103160214?sr=2056), EGID 191964642. Standort und Drehung folgen den fünf Grundrissen in `src/area.json`. Die Plankote des EG beträgt 454,14 m ü. M. Für das UG wurde wie im Modell der Schnitt mit −3,50 m verwendet.
- [Blender-Export](scripts/haldenExport.py) und [Meshopt-Kompression](scripts/haldenExport.mjs) erzeugen [halden7.glb](src/models/halden7.glb) und [haldenPlan.json](src/haldenPlan.json). Die Spielfassung nutzt vereinfachte Materialfarben, Vegetation und Möbelkollisionen. Zwei Schränke im westlichen EG stehen zur Freigabe der Türen an den Seitenwänden. Türen, Garagentor, Lift und Geländeanschluss sind für das Spiel angepasst. Die Fahrzeug- und Hausmodelle verwenden den lokalen Decoder von Three.js.

## A7 vom Autobahnzoll Kreuzlingen bis Müllheim

- [Base Map von swisstopo](https://www.swisstopo.admin.ch/de/webkarten-base-map), `ch.swisstopo.base.vt` v1.0.0, Zoom 14. © swisstopo, © EDA, © BAFU, © BABS, © SAC, © Naturfreunde Schweiz, © opentransportdata.swiss. [Strassenimport](scripts/a7Roads.mjs) und [Landschaftsimport](scripts/a7Scenery.mjs) extrahieren und vereinfachen Strassen, Bauwerke, Waldflächen, Bäume und Gebäude in [a7Roads.json](src/a7Roads.json) und [a7Scenery.json](src/a7Scenery.json).
- [swissALTI3D](https://www.swisstopo.admin.ch/de/hoehenmodell-swissalti3d/) © swisstopo, Ausgabe 2026, LV95/LN02, Rasterweite 2 m. Der [Höhenimport](scripts/a7Height.mjs) verdichtet die Daten entlang der Fahrbahnen gegenüber dem Umland und speichert den Auszug in [a7Height.json](src/a7Height.json). Für beide Quellen gelten die [Nutzungsbedingungen von swisstopo](https://www.swisstopo.admin.ch/de/nutzungsbedingungen-kostenlose-geodaten-und-geodienste).
- Die [Fahrbahn](src/a7Mesh.js) mit geglättetem Höhenprofil, Markierungen, Wegweisern und Tunneln sowie die [Kulisse](src/a7Fields.js) mit stilisierten Gebäuden und Waldkronen sind eigene Umsetzungen für das Spiel. Annahmen und Platzhalter sind im [Strassenimport](docs/A7-Import.md) und bei den [Höhen und Landschaftsdaten](docs/A7-Hoehen.md) beschrieben.

- [SWISSIMAGE](https://www.swisstopo.admin.ch/de/orthobilder-swissimage-10-cm) © swisstopo, WMS `ch.swisstopo.swissimage`. [a7Land.mjs](scripts/a7Land.mjs) klassifiziert das Luftbild zu Bodenklassen und ergänzt Linien und Flächen aus der Base Map. [a7Land.json](src/a7Land.json) enthält die vereinfachte Maske mit Wegen, Gewässern und Freileitungen. Die Bilder bleiben lokal ausserhalb von Git und Spiel.
- [DHM25 / 200 m](https://www.swisstopo.admin.ch/de/hoehenmodell-dhm25-200m) © swisstopo. [a7Hills.mjs](scripts/a7Hills.mjs) schneidet das Raster für die [Fernsicht](docs/A7-Fernsicht.md) aus und rundet die Höhen für [a7Hills.json](src/a7Hills.json). Für SWISSIMAGE und DHM25 gelten die [OGD-Nutzungsbedingungen von swisstopo](https://www.swisstopo.admin.ch/de/nutzungsbedingungen-kostenlose-geodaten-und-geodienste).
- [Tunnel](src/a7Tunnels.js), [Portale](src/a7Portals.js) und [Nordzufahrt](src/a7North.js) sind eigene Geometrie. Die [Projektbeschreibung der Fachgruppe für Untertagbau](https://tdb.swisstunnel.ch/uploads/TS2001_636.pdf), [Tunnelansichten](https://www.srf.ch/news/kluge-kameras-neue-videoueberwachung-im-girsberg-tunnel) und die in der [Tunneldokumentation](docs/A7-Tunnel.md) genannten Berichte dienten als Referenzen. [Tafeln und Piktogramme](src/a7Signs.js) wurden anhand der [dokumentierten Signal- und Streckenreferenzen](docs/A7-Schilder.md) mit geometrischen Formen und Systemschrift gezeichnet. Die Spielausgabe enthält keine Kopien der Fotos oder Fachpläne.

## Bärenplatz, Kreuzlingen

- Die eigene Blender-Studie `.tools/Baerenplatz-Entwurf/Entwurf/Baerenplatz.blend` und die Ansichten 01–03 sowie 08–09 in `baerenplatz_dreispitz_busverkehr_references/` dienten als Vorlagen. Achse und Haltekanten folgen dem bisherigen Spielmodell auf Basis der swisstopo-Daten. Die Abmessungen sind angenähert.
- [Mittelperron](src/baerenplatz.js), [Stahlfachwerk, Glas und Bänke](src/baerenShelter.js), [Digitaluhr](src/kreiselDetails.js) und [Fahrplananzeigen](src/baerenBoards.js) sind eigene Geometrien und Grafiken. Die Aushänge sind grafische Platzhalter. Die Vorlagen, Fotos und Blender-Dateien bleiben lokal. Es wurden keine fremden Modelle, Texturen oder Fahrpläne eingebunden.

## MH-6M Little Bird und Fallschirm

- Eigene Blender-Studie `.tools/MH-6/MH-6M_Little_Bird.blend` mit der Blender-Python-API aus `.tools/MH-6/Werkstatt/`. Das [USSOCOM Fact Book](https://www.socom.mil/FactBook/2026%20Fact%20Book.pdf#page=17), die [U.S. Army](https://www.army.mil/article/29322/160th_soar_plus_or_minus_30_seconds) und die [Massskizze des verwandten MD 530F](https://www.mdhelicopters.com/wp-content/uploads/2023/04/530F-Military.pdf#page=4) dienten als Referenzen für Proportionen, Aussenbänke und Rotoren. Die weiteren Fotovorlagen sind in `.tools/MH-6/ASSET_CREDITS.md` verzeichnet. Masse und Einbauten sind angenähert. Es wurden keine fremden Modelle, Fotos, Markenlogos oder Texturen in das Spiel übernommen.
- [Blender-Export](scripts/littleBirdExport.py) und [Meshopt-Verarbeitung](scripts/littleBirdExport.mjs) vereinfachen das Modell in zwei Detailstufen mit getrennten Rotordrehpunkten für [littleBird.glb](src/models/littleBird.glb). Der [Flächenschirm mit Leinen und Gurtzeug](src/aviationModel.js), die Körperhaltungen und das [synthetische Rotorgeräusch](src/rotorSound.js) wurden für das Spiel erstellt. Für diese Inhalte sind keine zusätzlichen Fremdlizenzen erforderlich.

## Bernrainstrasse vom Rebstockplatz bis zum Bahnübergang

- Die Strassen- und Gleisachsen, das Gelände und die Grundrisse stammen aus den bereits lokal aufbereiteten Geodaten © swisstopo. Die zehn über ihre EGID zugeordneten Gebäude behalten die vorhandenen Wand- und Dachflächen aus swissBUILDINGS3D. Die [Quellen und Nutzungsbedingungen](README.md) der Kartendaten gelten weiterhin.
- Die 42 bereitgestellten Strassenansichten und die markierte Karte aus Apple Karten dienen als lokale Zeichenreferenz. Der Ordner `thai-bernrain-bilder/` und der Entwurf in `.tools/thai-bernrain/` bleiben ausserhalb von Git und Build. Keine Bildausschnitte oder aus den Aufnahmen gewonnenen Texturen sind Teil der Spielmodelle.
- [Kirche](src/bernrainKirche.js), [Fassaden](src/bernrainFacades.js), [Fenster und Schriftzüge](src/bernrainDetails.js), [Strasse](src/bernrainStreet.js), [Inseln](src/bernrainInseln.js), [Gartenanlagen](src/bernrainGardens.js) und [Bahnübergang](src/bernrainBahn.js) sind eigens für das Spiel modelliert. Der zusätzliche Klinikflügel und die sichtbaren Ausstattungsdetails sind gestalterische Annäherungen. Die [Baumgruppen](src/bernrainTrees.js) nutzen die im Projekt ausgewiesenen Baummodelle von LOLIPOP unter CC BY 4.0.

## Tagesabläufe und Einkauf

- [Dose, Flasche, Becher und Einkaufstasche](src/npcProps.js) sind eigene, markenfreie Geometrien aus farbigen Grundformen. Die vier Modelle werden lokal mit Three.js erzeugt und brauchen keine fremden Texturen.
- [Gangarten und Gesten](src/npcActivityPose.js), die Handziele für [Passanten](src/citizenRig.js), [Motorradfahrer](src/scooterModel.js) und [Mitarbeiter](src/employeeModel.js) sowie die [Bewegungen am Rollator](src/npc.js) sind eigene prozedurale Animationen der bestehenden Figuren. Es wurden keine Animationsdateien aus anderen Spielen übernommen. Die funktionale Orientierung an reVC und die offenen Lizenzfragen sind im [Bericht zu den Tagesabläufen](docs/NPC-Tagesablaeufe.md) dokumentiert.

## UNUS, Schützenstrasse 34, Kreuzlingen

- Die bereitgestellte Blender-Studie `UNUS/UNUS_Kreuzlingen.blend` und ihre `Wohnungsliste.csv` bilden die Grundlage für die 45 Grande und 15 Basic. Laut Begleitdokumentation dienten die [Vermietungspläne der Immokanzlei](https://immokanzlei.ch/wp-content/uploads/2017/03/UNUS-Kreuzlingen-Ihr-neues-Zuhause.pdf), die [Projektseite von UNUS](https://www.unus.ch/de/projekte/schuetzenstrasse/), [Minergie TG-288-P](https://www.minergie.ch/de/gebaeude/details/?gid=TG-288-P), private Fotos und die [Gebäudeansicht von JoachimKohler-HB](https://commons.wikimedia.org/wiki/File:Kleinwohnungenhaus_Sch%C3%BCtzenstrasse_34_in_Kreuzlingen.jpg) unter [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) als Vorlagen. Die Arbeitsdatei, Pläne und Fotos bleiben lokal. Die Studie enthält keine Freigabe für eine Veröffentlichung oder kommerzielle Nutzung.
- Die [Ausrichtung](src/unusSite.js) folgt dem bestehenden Grundriss aus swissBUILDINGS3D 3.0 von swisstopo, EGID 191660695. Der Nullpunkt der Studie ist ans Spielgelände angepasst. Einrichtung, Geschosshöhen, Lift, Waschküche und Aufteilung der 55 Einstellplätze sind Modellannahmen.
- [Blender-Export](scripts/unusExport.py) und [Meshopt-Kompression](scripts/unusExport.mjs) erzeugen [unus.glb](src/models/unus.glb). Die Spielfassung vereinfacht Kleinteile, nutzt Flächenfarben, berechnet die Beleuchtung der Böden vor und teilt die Möbelgeometrie je Wohnungstyp. Storen, Vorhänge und Balkonmöbel lassen die Durchgänge frei. [Türen und Rollgitter](src/unusDoors.js), [Liftkabine](src/unusLift.js) und [Kollisionen](src/unusCollision.js) sind Anpassungen fürs Spiel. Hof, Bäume und Velounterstand stammen aus dem [bisherigen Standortmodell](src/schuetzen34.js).
