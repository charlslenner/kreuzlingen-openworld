"""Haldenstrasse 7 in Blender 5.3 im Hintergrund lesen, Original unverändert lassen."""
import json
import re
from pathlib import Path
import bpy
import numpy as np

work = Path('.tools/halden')
work.mkdir(parents=True, exist_ok=True)
streams, walls, doors, furniture = [], [], [], []
levels = {'UG': -3.50, 'EG': 0, 'OG': 2.85, 'DG': 5.70}
structure = ('Trennwand', 'Zimmertrennung', 'Wohnungstrennwand', 'Schacht · ',
             'Treppenhaus · West', 'Treppenhaus · Ost', 'Treppenhaus · Süd',
             'Podestwand', 'Fundamentwand', 'Nordwand', 'Südwand', 'Einfahrt · Flanke',
             'Hauswart', 'Technik · unter Treppe', 'Technik · Speicher', 'Stütze · ',
             'Rundstütze Eiche', 'Drempel')
moving = ('Drücker · ', 'Türspion', 'Band · Eingangstür', 'Kabine · ', 'Lift · Schiebetür',
          'Einfahrt | Falttor', 'Einfahrt | Rahmen', 'Einfahrt | Entlüftung', 'Führung')
# Diese vier Glasfelder werden an der jeweiligen Laufschiene verschoben.
balconies = {'Glas.027', 'Glas.033', 'Glas.065', 'Glas.072'}
gable = {f'Giebelfeld.{i:03}' for i in (0, 2, 3, 8, 10, 11)} | {'Giebelfeld'}


def pieces(mesh, xyz, level):
    # Möbel sind pro Zimmer zu einem Netz zusammengefasst. Die grossen
    # zusammenhängenden Platten, Korpusse und Polster separat abtasten.
    n = len(xyz)
    parent = np.arange(n)
    edges = np.empty((len(mesh.edges), 2), dtype=np.int32)
    mesh.edges.foreach_get('vertices', edges.ravel())
    while True:
        a, b = parent[edges].T
        if (a == b).all():
            break
        np.minimum.at(parent, np.maximum(a, b), np.minimum(a, b))
        parent = parent[parent]
    for ids in np.split(parent.argsort(), np.unique(parent, return_index=False, return_counts=True)[1].cumsum()[:-1]):
        if len(ids) < 8:
            continue
        part = xyz[ids]
        x, y, z = part.min(0)
        u, v, h = part.max(0)
        if z > level + 1.10 or h < level + .30 or min(u-x, v-y) < .29 or (u-x)*(v-y) < .28:
            continue
        if h-z < .024 and z < level + .61:
            continue
        yield [x, y, level, u, v, h]


def save_box(target, bounds):
    target.append([round(float(x), 3) for x in bounds])


def export(ob, root, out):
    section = ob.users_collection[0].name
    name = re.sub(r'\.\d+$', '', ob.name)
    floor = section.split()[0]
    if root == 'Umgebung':
        if section.endswith('Tiefgaragenzufahrt') or (section.endswith('Strassen') and name in ('Zugang', 'Sockel', 'Fuge')):
            group = 'Rampe'
        elif section.endswith('Vegetation') and not name.startswith('Bodendecker'):
            group = 'Garten'
        elif section.endswith('Gärten und Spielplatz') and not name.startswith(('Garten | Terrain', 'Kiesstreifen')):
            group = 'Garten'
        else:
            return
    elif root == 'Möbel':
        group = 'Wohnung' + str(['EG', 'OG', 'DG'].index(floor))
    elif floor == 'UG':
        group = 'Keller'
    elif root == 'Innenräume':
        group = 'Kern'
    elif name.startswith(('Zellteilung', 'Zierring', 'Glasdichtung', 'Vierkant', 'Fenstergriff')):
        group = 'Details'
    else:
        group = 'Aussen'
    if name.startswith(moving) or ob.name in balconies or ob.name in gable:
        return
    if section.endswith('Hauseingang') and name in ('Portal', 'Füllung', 'Lichtausschnitt', 'Griffstange', 'Halter'):
        return
    mesh = ob.to_mesh() if ob.type == 'FONT' else ob.data
    xyz = np.empty((len(mesh.vertices), 3), dtype=np.float32)
    mesh.vertices.foreach_get('co', xyz.ravel())
    matrix = np.array(ob.matrix_world, dtype=np.float32)
    xyz = xyz @ matrix[:3, :3].T + matrix[:3, 3]
    # Die zwei Schränke der westlichen EG-Zimmer stehen im Standmodell
    # direkt vor der Tür. Unverändert an die angrenzende Seitenwand drehen.
    if section == 'EG · Schlafen und Arbeiten':
        for center, edge in ((7.534, 6.42), (10.674, 9.48)):
            select = (np.abs(xyz[:, 0]-center) < .80) & (xyz[:, 1] > 3.88)
            x, y = xyz[select, 0].copy(), xyz[select, 1].copy()
            xyz[select, 0] = edge - (y-4.241)
            xyz[select, 1] = 3.62 + (x-center)
    bounds = [*xyz.min(0), *xyz.max(0)]
    if name.startswith('Tür · '):
        save_box(doors, bounds)
        doors[-1].append(name[6:])
        return
    if name.startswith(structure):
        save_box(walls, bounds)
    if root == 'Möbel':
        for box in pieces(mesh, xyz, levels[floor]):
            save_box(furniture, box)
    tris = mesh.loop_triangles
    tri = np.empty((len(tris), 3), dtype=np.int32)
    tris.foreach_get('vertices', tri.ravel())
    mats = np.empty(len(tris), dtype=np.int32)
    tris.foreach_get('material_index', mats)
    xyz = xyz[:, (0, 2, 1)].copy()
    xyz[:, 2] *= -1
    for i, mat in enumerate(mesh.materials):
        faces = tri[mats == i]
        if not len(faces):
            continue
        target = 'Glas' if mat.diffuse_color[3] < .7 else group
        ids, indices = np.unique(faces.ravel(), return_inverse=True)
        streams.append([target, name, mat.name, list(mat.diffuse_color[:3]), len(ids), len(indices)])
        out.write(xyz[ids].tobytes())
        out.write(indices.astype(np.uint32).tobytes())
    if ob.type == 'FONT':
        ob.to_mesh_clear()


with (work / 'model.bin').open('wb') as stream:
    for root in bpy.context.scene.collection.children:
        if root.name in ('Geschosse', 'Fassade', 'Fenster', 'Dach', 'Innenräume', 'Möbel', 'Umgebung'):
            for item in root.all_objects:
                if item.type in ('MESH', 'FONT'):
                    export(item, root.name, stream)

assert len(doors) == 40
# Überlappende Platten eines Möbels nur einmal registrieren.
boxes = []
for x, y, z, u, v, h in sorted(furniture, key=lambda b: (b[0]-b[3])*(b[4]-b[1])):
    if not any(a-.06 <= x and b-.06 <= y and d+.06 >= u and e+.06 >= v and c == z and f+.10 >= h
               for a, b, c, d, e, f in boxes):
        boxes.append([x, y, z, u, v, h])
(work / 'streams.json').write_text(json.dumps(streams))
Path('src/haldenPlan.json').write_text(json.dumps(dict(walls=walls, doors=doors, furniture=boxes),
    ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf8')
print('Haldenstrasse 7', len(walls), len(doors), len(boxes))
