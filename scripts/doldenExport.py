"""Blender 5.3, aufgerufen von doldenExport.mjs. Das Original nur lesen."""
import json
import re
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

WORK = Path('.tools/dolden')
WORK.mkdir(parents=True, exist_ok=True)
LEVELS = {'U': -1, 'E': 0, '1': 1, '2': 2, 'A': 3, 'D': 4}


def collision_boxes(objects):
    # Nur feste, grosse Möbel. Der zusätzliche Nachttisch verbreitert die
    # Kontur des Betts bis in den Gang und zählt daher separat nicht mit.
    boxes = []
    for ob in objects:
        if not ob.name.startswith(('Sofa', 'Esstisch', 'Einbauschrank', 'Doppelbett', 'Bett',
                                   'Küchenzeile', 'Kochinsel', 'Lavabo', 'Badewanne',
                                   'Waschturm', 'Wand-WC')):
            continue
        pts = [Vector(corner) for corner in ob.bound_box]
        if ob.name.startswith(('Doppelbett', 'Bett')):
            for p in pts:
                p.x -= .46 if p.x > 0 else -.46
        world = [ob.matrix_world @ p for p in pts]
        x, y, z = [min(p[k] for p in world) for k in range(3)]
        X, Y, Z = [max(p[k] for p in world) for k in range(3)]
        if ob.name.startswith(('Lavabo', 'Wand-WC')):
            Z = z + (.70 if ob.name.startswith('Lavabo') else .35)
        if ob.name.startswith('Esstisch'):
            Z = z + .755
        boxes.append([x, -Y, X, -y, z, Z])
    # Die Technik ist im Original ein gemeinsames Mesh mit den Rohren an
    # der Decke. Nur Speicher und Wärmepumpen belegen den Boden.
    for x in (5.57, 6.981):
        boxes.append([x-.449, -9.146, x+.449, -8.248, -3.32, -1.412])
        boxes.append([x-.397, -6.794, x+.397, -6.011, -3.32, -1.861])
    boxes.append([14.26, -3.25, 16.135, 8.036, -3.32, -2.417])
    return [[round(t, 3) for t in a] for a in boxes]


def objects():
    for root in bpy.context.scene.collection.children:
        level = LEVELS.get(root.name.split()[0])
        if level is None and root.name != 'Umgebung':
            continue
        for ob in root.all_objects:
            if ob.type != 'MESH':
                continue
            name = ob.name
            section = ob.users_collection[0].name.split('  /  ')[-1]
            if level is None:
                if name.startswith('Zugang'):
                    yield 'Aussen', ob
                continue
            # Interaktive Teile liegen nur in der Spiellogik. Die festen
            # Zargen und Stürze der Innentüren bleiben im Modell.
            if any(t in name for t in ('Türflügel', 'Lift |', 'Aufzug |', 'Einfahrtstor',
                                       'Leinenvorhang')):
                continue
            if level == -1:
                group = 'Rampe' if section == 'Einfahrt' else 'Keller'
            elif 'Fenstertür' in name or 'Hebe-Schiebeelement' in name:
                group = 'Fern'
            elif section.startswith('Wohnung'):
                group = f'Wohnung{level}'
            elif section in ('Innenräume', 'Erschliessung'):
                group = f'Kern{level}'
            elif name.startswith(('Bistrotisch', 'Kübel', 'Liege', 'Pflanztrog',
                                  'Schaltafelfugen', 'Terrasse · Keramikplatten')):
                group = 'Terrasse'
            else:
                group = 'Aussen'
            yield group, ob


def cut(name, xyz, tri):
    # Die zusammengesetzten Originalmeshes bestehen aus einzelnen Bauteilen.
    # Diese Ausschnitte folgen den Konstruktionsgrenzen im Blender-Modell.
    if name.startswith('Zugang'):
        # Nur Hauseingang mit Pollern und Gartenstufen, keine Asphaltflächen.
        return tri[(xyz[tri, 1] < 12).all(axis=1) &
                   (xyz[tri, 0] > -15).all(axis=1) &
                   (xyz[tri, 1] < 12.08).any(axis=1)]
    if name.startswith('Hauseingang'):
        # Briefkastenwand, Klingeln, Poller, Teppich und Deckenleuchten.
        return tri[(xyz[tri, 0] >= 1.986).all(axis=1) |
                   (xyz[tri, 1] >= 6.179).all(axis=1) & (xyz[tri, 2] < .02).all(axis=1) |
                   (xyz[tri, 1] >= 6.6).all(axis=1)]
    if 'Keller | 14 Abteile' in name:
        # Dreizehn Trennwände aus jeweils zwei Pfosten, drei Riegeln und
        # 22 Lamellen (eine entfällt am seitlichen Zugang des 14. Abteils).
        return tri[(tri < (13 * (2 + 3 + 22) - 1) * 8).all(axis=1)]
    if 'Schiebetür | Schlafzimmer' in name:
        return tri[(tri < 4*8).all(axis=1)]
    return tri


def facade(ob, group, mat, xyz, part):
    # Ab der letzten Türdistanz genügen die Aussenseiten der Staketen und
    # Holzschirme. Bei der Nähe bleiben die vollständigen Querschnitte.
    name = ob.name
    if group == 'Fern':
        if mat.name.startswith('Isolierverglasung'):
            yield group, part, (.087, .134, .161)
        elif mat.name.startswith(('Fensterprofil', 'Weissputz')):
            p, q, r = xyz[part].transpose(1, 0, 2)
            n = np.cross(q-p, r-p)
            axis = int(name.startswith(('Nord', 'Süd')))
            sign = 1 if name.startswith(('Nord', 'Ost')) else -1
            yield group, part[n[:, axis]*sign > .023], mat.diffuse_color
        return
    if group == 'Aussen' and name.startswith(('Holzlamellen', 'Staketengeländer')):
        yield 'Details', part, mat.diffuse_color
        p, q, r = xyz[part].transpose(1, 0, 2)
        n = np.cross(q-p, r-p)
        if name.startswith('Holzlamellen'):
            axis = int('Längs' in name)
            mask = n[:, axis] * (1 if '+' in name else -1) > 0
        else:
            # Das Geländer verläuft entlang beider Gebäudeachsen.
            mask = np.where(np.abs((p[:, 1]+q[:, 1]+r[:, 1])/3+.3)>7.377,
                            n[:, 1]*p[:, 1], n[:, 0]*p[:, 0]) > 0
        yield 'Fern', part[mask], mat.diffuse_color
        return
    if group == 'Aussen' and (name.startswith(('Lamellensicherung', 'Rundstützen')) or
                              name.startswith('Photovoltaik') and not mat.name.startswith('PV') or
                              'Faserzement /' in name and mat.name.startswith('Rinne')):
        group = 'Details'
    yield group, part, mat.diffuse_color


def export():
    items = list(objects())
    boxes = collision_boxes(ob for _, ob in items)
    Path('src/doldenFurniture.json').write_text(json.dumps(boxes, separators=(',', ':'))+'\n')
    print('Möbel', len(boxes), flush=True)
    info = []
    with (WORK / 'model.bin').open('wb') as output:
        for group, ob in items:
            mesh = ob.data
            xyz = np.empty((len(mesh.vertices), 3), dtype=np.float32)
            mesh.vertices.foreach_get('co', xyz.ravel())
            M = np.array(ob.matrix_world, dtype=np.float32)
            xyz = (xyz @ M[:3, :3].T) + M[:3, 3]
            tris = mesh.loop_triangles
            tri = np.empty((len(tris), 3), dtype=np.int32)
            tris.foreach_get('vertices', tri.ravel())
            mids = np.empty(len(tris), dtype=np.int32)
            tris.foreach_get('material_index', mids)
            # Pro Material getrennte Inseln schützen dünne Farbflächen
            # (Griffe, Streben und Küchenfronten) bei der Vereinfachung.
            xyz3 = xyz[:, (0, 2, 1)].copy()
            xyz3[:, 2] *= -1
            for idx, mat in enumerate(mesh.materials):
                part = cut(ob.name, xyz, tri[mids == idx])
                for target, faces, color in facade(ob, group, mat, xyz, part):
                    if not len(faces):
                        continue
                    ids, flat = np.unique(faces.ravel(), return_inverse=True)
                    verts = xyz3[ids]
                    info.append([target, re.sub(r'\.\d+$', '', ob.name), mat.name,
                                 list(color)[:3], len(ids), len(flat)])
                    output.write(verts.tobytes())
                    output.write(flat.astype(np.uint32).tobytes())
    (WORK / 'streams.json').write_text(json.dumps(info))


export()
