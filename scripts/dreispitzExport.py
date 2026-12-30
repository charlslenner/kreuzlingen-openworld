"""Kreuzlingen, Dreispitz. Lokalen Blender-Entwurf lesen, nie zurückschreiben."""
from pathlib import Path
import json
import bpy
import numpy as np

WORK = Path('.tools/Dreispitz/Export')
WORK.mkdir(parents=True, exist_ok=True)

zones = {'01': 'Platz', '02': 'Aussen', '03': 'Aussen', '04': 'Aussen',
         '05': 'Foyer', '06': 'Saal', '06a': 'Saal', '06c': 'Fluegel',
         '07': 'Saal', '08': 'Saal', '09': 'Aussen'}
# Zwischen den Originalpfosten zwei ganze Felder offen lassen.
doors = [(10.38, 12.456), (31.14, 33.216)]


def parts():
    for collection in bpy.context.scene.collection.children:
        tag = collection.name.split()[0]
        if tag not in zones:
            continue
        for ob in collection.objects:
            if ob.type not in ('MESH', 'FONT'):
                continue
            # Kartenbestand bleibt bei den Strassen und bei der Vegetation.
            if tag == '01' and ob.type != 'FONT' and not ob.name.startswith(
                    ('Pflanzschalen', 'Informationsstele', 'Drei Fahnen')):
                continue
            if ob.name.startswith(('Drei Fahnen', 'Glasfassade')):
                yield 'Aussen', ob
            elif ob.name.startswith('Akustikdecke'):
                yield 'Foyer', ob
            elif ob.name.startswith('Pflanzschalen'):
                yield 'Blumen', ob
            else:
                yield zones[tag], ob


def architecture(name, xyz, tri):
    # Die ersten Bauteile der Rohmeshes sind einzelne Quader. Ihre Eckpunkte
    # bleiben beim Export in Blender-Reihenfolge, unabhängig von der Triangulation.
    def check(start, centre):
        block = xyz[start:start+8]
        if not np.allclose(block.mean(axis=0), centre, atol=.001):
            raise ValueError(f'{name} bei {centre} neu zuordnen')

    if name.startswith('Freitreppe'):
        # Zwölf Auftritte à 28 cm lassen vor dem Trottoir Platz für den
        # Höhenausgleich. Nur den Lauf mit beiden Wangen und Handläufen
        # stauchen. Der erste Seitenabsatz markiert das Ende dieser Gruppe.
        end = np.flatnonzero(xyz[:, 0] < 4)[0]
        check(end, (2.12, -1.21, -.536))
        run = xyz[:end, 1]
        run[run < 0] *= 3.36 / 4.04
    # Die Strasse fällt im Spiel nach Osten ab. Nur die untersten Punkte
    # des Sockels verlängern. Die Oberkante der Stufen bleibt unverändert.
    if name.startswith(('Fundamente', 'Freitreppe', 'Esplanade')):
        xyz[xyz[:, 2] < -1.56, 2] = -3.65
    if name.startswith('Drei Fahnen'):
        xyz[xyz[:, 2] < -1.53, 2] = -3.7
    if name.startswith('Glasfassade'):
        # Das Metallprofil an den offenen Türen bodenbündig einlassen.
        xyz[np.isclose(xyz[:, 2], .0105), 2] = -.02
        xyz[np.isclose(xyz[:, 2], .0895), 2] = .008
    if name.startswith('Fundamente'):
        # Der geschlossene Platzhalter im Treppenhaus entfällt.
        check(24, (27.24, 45.75, 1.41))
        return (tri[:, 0] < 24) | (tri[:, 0] >= 32)
    if name.startswith('Galerie'):
        # Akustikdecke, Boden der Seitenlogen und Anschluss zur Rückgalerie
        # ohne überlappende Oberseiten. Hinter der 3. Loge liegt der Aufgang.
        for i in (0, 8):
            block = xyz[i:i+8]
            block[:, 0] = np.where(block[:, 0] > 27, 32, 22.755)
            block[:, 1] = np.where(block[:, 1] < 25, 10.6, 40.55)
        for i in (16, 24):
            block = xyz[i:i+8]
            block[:, 0] = np.where(block[:, 0] < 39, 32, 47.4)
            block[:, 1] = np.where(block[:, 1] > 5, 10.6, .08)
        check(len(xyz)-8, (27.35, 40.53, 5.01))
        return tri[:, 0] < len(xyz)-8
    if name.startswith('Akustikdecke'):
        xyz[4:8, 2] = 3.34
    if name == 'Beton und Einbauten':
        # Nach den beiden Saaltürgruppen folgen die Rückwand und 21
        # Entwurfsstufen. Die begehbare Treppe entsteht aus den Spielmassen.
        start = len(xyz)-(1+21+2+5)*8
        check(start, (27.53, 40.57, 1.56))
        check(start+8, (29.44, 40.73, .0806))
        return (tri[:, 0] < start) | (tri[:, 0] >= start+22*8)
    return slice(None)


def surfaces(name, mat, xyz, tri):
    pts = xyz[tri]
    q = pts.mean(axis=1)
    if name.startswith('Glasfassade'):
        if mat == 'Foyerglas':
            # Nur die kurze Stirnseite bleibt ganz. Der lange Glasstreifen
            # wird unten als drei durchgehende Scheiben ausgegeben.
            return tri[(pts[:, :, 1] < .106).all(axis=1)]
        keep = np.ones(len(tri), dtype=bool)
        for a, b in doors:
            keep &= (q[:, 1] < a+.05) | (q[:, 1] > b-.05)
        return tri[keep]
    if mat == 'Isolierglas':
        return tri[(pts[:, :, 0] > 47.57).all(axis=1)]
    if mat == 'Foyerglas':
        return tri[(pts[:, :, 0] < 28.81).all(axis=1) | (pts[:, :, 1] < -2.37).all(axis=1)]
    # Seiten und Unterseiten einzelner Täfelchen kosten mehr als die
    # sichtbaren Flächen. Die durchgehende Fugenplatte bleibt darunter.
    n = np.cross(pts[:, 1]-pts[:, 0], pts[:, 2]-pts[:, 0])
    if name.startswith('Parkett') or (name.startswith('Foyer  /') and mat.startswith('Schiefer')):
        return tri[n[:, 2] > 0]
    if name.startswith('Esplanade') and mat != 'Sichtbeton':
        return tri[n[:, 2] > 0]
    if name.startswith('Flachdach') and mat in ('Solarzellen', 'Eloxiertes Aluminium'):
        return tri[n[:, 2] > 0]
    if name.startswith('Deckenfelder') and mat.startswith(('Birke ', 'Einbauleuchten', 'Dunkel eloxiert')):
        return tri[(n[:, 2] < 0) & (q[:, 0] < 47.43)]
    if name.startswith('Akustikdecke') and mat.startswith(('Eloxiertes', 'Lichtleiste')):
        return tri[n[:, 2] < 0]
    return tri


def seat(emit):
    # Alle 460 Stühle verwenden ein gemeinsames Netz. Drei Punkte je
    # Profilhöhe reichen für die gewölbte Schale, drei Kanten pro Stahlbein.
    ob = bpy.data.objects['Schalenstuhl  /  Reihe 01']
    assert len(ob.users_collection[0].objects) == 460
    mesh = ob.data
    p = np.array([tuple(v.co) for v in mesh.vertices])*np.array(ob.scale)
    shell = np.array([9*j+i for j in (0, 2, 3, 5, 7, 9, 10) for i in (0, 4, 8)])
    tris = []
    for j in range(6):
        for i in range(2):
            k = 3*j+i
            tris.extend([(k, k+1, k+4), (k, k+4, k+3)])
    emit('Stuhl', 'Schale', mesh.materials[0], p[shell], np.array(tris))
    tris = []
    for start in [99, 127, 169, 197]:
        for i, j in [(0, 2), (2, 4), (4, 0)]:
            k, l = start+i, start+j
            tris.extend([(k, l, l+7), (k, l+7, k+7)])
        p[start:start+7, 2] -= .012
    emit('Stuhl', 'Beine', mesh.materials[1], p, np.array(tris))


def export():
    streams = []
    with (WORK/'model.bin').open('wb') as out:
        def emit(zone, name, mat, xyz, tri):
            if not len(tri):
                return
            points, indices = np.unique(xyz[tri.ravel()], axis=0, return_inverse=True)
            points = points[:, (0, 2, 1)].astype(np.float32)
            points[:, 2] *= -1
            color = list(mat.diffuse_color[:3])
            if mat.name in ('Foyerglas', 'Isolierglas'):
                zone = 'Glas'
            elif mat.name in ('Einbauleuchten', 'Lichtleiste', 'Fluchtweg'):
                zone = 'Licht'
            elif mat.name == 'Bühnenvelours':
                color = [.014, .024, .061]
            streams.append([zone, name, mat.name, color, len(points), len(indices)])
            out.write(points.tobytes())
            out.write(indices.astype(np.uint32).tobytes())

        seat(emit)
        for zone, ob in parts():
            mesh = ob.to_mesh() if ob.type == 'FONT' else ob.data
            xyz = np.empty((len(mesh.vertices), 3), dtype=np.float32)
            mesh.vertices.foreach_get('co', xyz.ravel())
            M = np.array(ob.matrix_world, dtype=np.float32)
            xyz = xyz @ M[:3, :3].T + M[:3, 3]
            triangles = mesh.loop_triangles
            tri = np.empty((len(triangles), 3), dtype=np.int32)
            triangles.foreach_get('vertices', tri.ravel())
            mid = np.empty(len(triangles), dtype=np.int32)
            triangles.foreach_get('material_index', mid)
            # Ausschnitte je Objekt und anschliessend pro Material verarbeiten.
            # Die Quader haben keine gemeinsam genutzten Eckpunkte.
            mask = architecture(ob.name, xyz, tri)
            kept, mid = tri[mask], mid[mask]
            for i, mat in enumerate(mesh.materials):
                part = surfaces(ob.name, mat.name, xyz, kept[mid == i])
                emit(zone, ob.name, mat, xyz, part)
            if ob.type == 'FONT':
                ob.to_mesh_clear()
        for a, b in [(.035, doors[0][0]), (doors[0][1], doors[1][0]), (doors[1][1], 45.685)]:
            p = np.array([[22.837, y, z] for y in (a, b) for z in (.008, 2.873)])
            emit('Glas', 'Front', bpy.data.materials['Foyerglas'], p, np.array([[0, 1, 2], [2, 1, 3]]))
    (WORK/'streams.json').write_text(json.dumps(streams), encoding='utf8')


export()
