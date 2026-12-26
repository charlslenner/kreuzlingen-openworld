# Foxbody 5.0 – offenes Cabriolet von 1989

Der [Spielexport](game.py) erzeugt aus denselben Blender-Bauteilen den Mustang als `Auto0` in [fahrzeuge.glb](../../src/models/fahrzeuge.glb). Er ergänzt den Motorraum, trennt die Schadensteile, übernimmt die rechte Felge als gemeinsame Radgeometrie und wandelt die Materialien in Vertexfarben um. Das Verdeck ist in geöffneter Stellung modelliert. Die bearbeitbare Studiofassung liegt lokal in `.tools/Foxbody/`.

## Dateien

| Datei | Inhalt |
| --- | --- |
| `Foxbody.blend` | Bearbeitbares Fahrzeug mit separater Studio-Kollektion. Die Studioobjekte sind im Ansichtsfenster ausgeblendet. F12 rendert die Frontansicht. |
| `Foxbody.glb` | Reines Fahrzeug mit PBR-Materialien und ohne externe Dateien |
| `Foxbody-meshopt.glb` | Gleiche Geometrie für den GLTFLoader mit MeshoptDecoder |
| `Front.png`, `Seite.png`, `Heck.png`, `Uebersicht.png`, `Cockpit.png`, `Einstieg.png` | Kontrollaufnahmen aus Blender |

Die [Quellenhinweise](../../ASSET_CREDITS.md) beschreiben die Vorlagen und die geschätzten Details.

## Koordinaten und Drehpunkte

Alle Masse sind in Metern angegeben. Der Ursprung von `Foxbody_1989_50` liegt am Boden mittig zwischen beiden Achsen. In Blender zeigt +Y nach vorne und +Z nach oben. Im GLB zeigt −Z nach vorne und +Y nach oben. Die linke Fahrzeugseite hat negatives X. Der modellierte Radstand beträgt 2,554 m. Das Auto misst inklusive Spiegel und Antenne rund 4,568 × 1,986 × 1,379 m.

| Objekt | Verwendung in Three.js |
| --- | --- |
| `wheelFL`, `wheelFR` | Vorderräder bei (±0,735 / 0,318 / −1,277). Zum Lenken um Y und zum Abrollen um die lokale X-Achse drehen. |
| `wheelRL`, `wheelRR` | Hinterräder bei (±0,735 / 0,318 / +1,277). Alle Reifen haben 0,318 m Radius. Die Räder einer Seite verwenden dasselbe Mesh. |
| `doorLeft`, `doorRight` | Beide Türen mit Verkleidung und Aussenspiegel. In der Einstiegsansicht dreht die linke Tür um −1,06 rad um Y. Die rechte Seite öffnet in Gegenrichtung. |
| `Sitz_L`, `Sitz_R` | Bezugspunkte der Sitzflächen bei (±0,371 / 0,424 / +0,215) |
| `steering` | Lenkrad bei (−0,371 / 0,739 / −0,205). Die Neigung beibehalten und um die lokale Z-Achse drehen. |
| `brake`, `reverse` | Getrennte Leuchtengruppen für Bremslicht und Rückfahrlicht |

Für das Spiel die [Fahrzeugaufbereitung](../../README.md#fahrzeuge-und-menschen-mit-blender-bearbeiten) ausführen. Die Studioexporte werden dafür nicht benötigt. Der [Fahrbericht](../../docs/Fahrphysik.md) dokumentiert die Abstimmung. Die Leistung auf dem iPhone wurde nicht gemessen.

## Neu erzeugen

Im Projektverzeichnis mit den installierten Projektabhängigkeiten ausführen. Der erste Befehl erzeugt die Blender-Datei, den Standardexport und die Ansichten neu. Vor eigenen Änderungen in Blender eine Arbeitskopie unter einem anderen Namen speichern.

```powershell
& 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe' -b --factory-startup --python-exit-code 1 --python scripts/foxbody/build.py -- --all
node scripts/foxbody/compress.mjs
```

Ohne `--all` entfallen die Aufnahmen. Für einen schnellen Vergleich erstellt etwa `--draft Front Seite` nur zwei kleine Vorschauen. Die Prüfung nach der Kompression lädt beide Exporte mit Three.js und vergleicht Materialnamen, Transformationsmatrizen, Geometrie und Radpositionen.
