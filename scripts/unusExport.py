"""Schützenstrasse 34. Blender 5.3 nur im Speicher für das Spiel aufbereiten."""
import json
import math
import re
from collections import Counter
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix
from mathutils.bvhtree import BVHTree

work = Path('.tools/unus')
work.mkdir(parents=True, exist_ok=True)
streams = []
moving = {'Drücker', 'Klinke', 'Rosette', 'Badflügel', 'Fenstergriff · Rosette', 'Drehgriff',
          'Kern · Schliessblatt', 'Kern · Türdrücker', 'Lager', 'Türgriff', 'Lifttür', 'Nebenraum · Tür'}
far = {'Haustüre · Blatt', 'Kern · Türe', 'Rollgitter'}
detail = {'Sonnerie', 'Taster', 'Wandleuchte', 'Opalglas', 'Glasleiste', 'Storenführung',
          'Klemmhalter', 'Hausnummer · Tafel', 'Deckenleuchte · Laube', 'Deckenleuchte · Nordgang',
          'Streuscheibe', 'Balkongarnitur', 'Kübelpflanze', 'Leinenstore', 'Raffstore · Lamellen',
          'Endschiene', 'Staketen · verzinkt', 'Dachdurchführung', 'Rohrstutzen', 'Schutzkappe'}
omit = {'Niete', 'Schloss', 'Kontakt', 'Gleiter', 'Docht', 'Dielenfuge', 'Fugenbett'}
skip = moving | omit


def piece(ob, matrix):
    # Die nicht ausgewerteten Netze enthalten keine aufwendigen Kantenrundungen.
    if ob.type == 'FONT':
        ob.data.extrude = 0
        ob.data.resolution_u = 3
        mesh = ob.to_mesh()
    else:
        mesh = ob.data
    xyz = np.empty((len(mesh.vertices), 3), dtype=np.float32)
    mesh.vertices.foreach_get('co', xyz.ravel())
    transform = np.array(matrix)
    xyz = xyz @ transform[:3, :3].T + transform[:3, 3]
    faces = np.empty((len(mesh.loop_triangles), 3), dtype=np.uint32)
    mesh.loop_triangles.foreach_get('vertices', faces.ravel())
    assert len(mesh.materials) == 1, ob.name
    mat = mesh.materials[0]
    if ob.type == 'FONT':
        ob.to_mesh_clear()
    return xyz, faces, mat


def write(group, name, xyz, faces, mat, color=None):
    if color is None:
        color = list(mat.diffuse_color[:3])
    streams.append([group, name, mat.name, color, len(xyz), faces.size])
    points = xyz[:, (0, 2, 1)].astype('<f4')
    points[:, 2] *= -1
    out.write(points.tobytes())
    out.write(faces.astype('<u4').tobytes())


def floor(group, name, xyz, mat, geometry):
    # Umgebungsverdeckung an den Mobiliarfüssen und Lichtinseln unter den
    # Leisten der Garage als Eckpunktfarben. Keine zusätzlichen Spiellichter.
    vertices, indices = [], []
    for pts, faces in geometry:
        indices.extend((faces + len(vertices)).tolist())
        vertices.extend(pts.tolist())
    tree = BVHTree.FromPolygons(vertices, indices, all_triangles=True)
    garage = group == 'Keller'
    reach = 1.85 if garage else .84
    step = .80 if garage else .21
    x, y, _ = xyz.min(0)
    u, v, z = xyz.max(0)
    nx, ny = math.ceil((u-x)/step), math.ceil((v-y)/step)
    j, i = np.mgrid[0:ny+1, 0:nx+1]
    base = (j*(nx+1)+i)[:-1, :-1].reshape(-1, 1)
    tri = (base + [0, 1, nx+2, 0, nx+2, nx+1]).reshape(-1, 3)
    grid = np.stack((x+i*(u-x)/nx, y+j*(v-y)/ny, np.full_like(i, z, dtype=float)), axis=-1).reshape(-1, 3)
    rays = [(math.cos(t), math.sin(t), .45 + .68*(k % 2)) for k, t in enumerate(np.arange(12)*math.pi/6)]
    def illumination(a, b, h):
        origin = (a, b, h+.032)
        distances = (tree.ray_cast(origin, direction, reach)[3] for direction in rays)
        light = 1 - .93*sum((1-d/reach)**2 for d in distances if d is not None)/len(rays)
        if garage:
            dx = (a+2) % 6-3
            dy = min(abs(b-7.24), abs(b-23.73))
            return light * (.62 + .83*math.exp(-(.03*dx**2+.10*dy**2)))
        return light * (.82 + .18*min(1, b, 4.14-b))
    rgb = 255*np.array(mat.diffuse_color[:3])
    color = np.array([illumination(*pt) for pt in grid])[:, None] * rgb
    write(group, name, grid, tri, mat, np.round(color).astype(int).tolist())


def label(ob):
    return re.sub(r'\.\d+$', '', ob.name)


def interior(module, kind):
    # Beide vollständig eingerichteten Wohnungstypen liegen nur je einmal
    # im GLB. Im Spiel erhalten sie die Transformation der Wohnungsinstanz.
    solids = []
    for ob in module.all_objects:
        name = label(ob)
        if name in skip:
            continue
        xyz, faces, mat = piece(ob, ob.matrix_basis)
        if name == 'Wohnbelag':
            finish = xyz, mat
            continue
        if name == 'Bodenplatten':
            xyz[:, 2] = .003
        if name == 'Duschglas':
            write('Glas'+kind, name, xyz, faces, mat)
        else:
            solids.append((xyz, faces))
            write('Wohnung'+kind, name, xyz, faces, mat)
    floor('Wohnung'+kind, 'Wohnbelag', *finish, solids)


def collect(section, matrix, group, obstacles=None):
    for ob in section.all_objects:
        name = label(ob)
        if name in skip:
            continue
        frame = ob.matrix_basis.copy()
        target = group
        if name in far:
            target = 'Fern'
        elif name in detail or name.startswith(('Wohnung ', 'Staketengeländer', 'Briefkästen')):
            target = 'Details'
        elif 'Kern mit Aufzug' in ob.users_collection[0].name and (group == 'Keller' or
                name.startswith(('Treppenlauf', 'Liftschacht', 'Lift', 'Schwelle', 'Kernleuchte',
                                 'Wandhandlauf', 'Halter', 'Laibung Lift', 'Podest', 'Galerie'))):
            target = 'Kern'
        # Bistrotisch und Oleander in jeder Loggia neben den schmalen
        # Schiebeflügel stellen. Die helle Gardine rechts schmal raffen.
        if name in ('Balkongarnitur', 'Kübelpflanze', 'Leinenstore'):
            wing = section.name.split(' · ')[-1]
            pitch = {'Schützenstrasse': 4.42, 'Westhof': 4.428, 'Osthof': 4.448}[wing]
            mid = .21 + (int((frame[0][3]-.21)/pitch)+.5)*pitch
            if name == 'Balkongarnitur':
                frame[0][3], frame[1][3] = mid-.73, -.51
            if name == 'Kübelpflanze':
                frame[0][3], frame[1][3] = mid+1.74, -.37
            if name == 'Leinenstore' and frame[0][3] > mid:
                frame[0][3], frame[0][0] = mid+1.46, .45
        if ob.instance_collection:
            collect(ob.instance_collection, matrix @ frame, target, obstacles)
            continue
        if name == 'Verglasung Windfang' and ob.location.z < 3:
            target = 'Fern'
        if name == 'Glasleiste' and ob.location.y > 2.5:
            continue
        xyz, faces, mat = piece(ob, matrix @ frame)
        if name == 'Hartbeton':
            finish = xyz, mat
            continue
        if obstacles is not None:
            obstacles.append((xyz, faces))
        # Lamellen und Endschiene nur über dem feststehenden Fenster.
        if name in ('Raffstore · Lamellen', 'Endschiene'):
            local = np.array(matrix.inverted())
            xs = xyz @ local[0, :3] + local[0, 3]
            xyz -= np.maximum(0, xs-(xs.min()+1.81))[:, None] * local[0, :3]
        if name in ('Wärmeschutzglas', 'Verglasung Windfang'):
            write('Fern', name, xyz, faces, mat, [.077, .12, .156])
            if (name == 'Wärmeschutzglas' and ob.location.y > 2.5) or target == 'Fern':
                continue
            target = 'Glas'
        # Die dünnen Verkleidungen liegen auf massiven Wandkörpern. Von
        # jedem Stab in der Nähe zwei Seiten, in der Ferne nur eine zeichnen.
        if name == 'Tannenholz · Nut und Feder':
            faces = faces[10:12]
        elif name in ('Holzwerkstoff · Brüstung', 'Sturz · Holz'):
            faces = faces[6:8]
        elif name.startswith(('Staketengeländer', 'Staketen · verzinkt')):
            bars = faces.reshape(-1, 12, 3)
            side = 6 if name == 'Staketen · verzinkt' and np.ptp(xyz[:, 0]) < np.ptp(xyz[:, 1]) else 4
            write('Fern', name, xyz, bars[:, side:side+2], mat)
            faces = bars[:, 4:8]
        elif name == 'Trieb':
            faces = faces[:4]
        elif name in ('Raffstore · Lamellen', 'Sichtschutz · Leinwand'):
            faces = faces.reshape(-1, 12, 3)[:, 4:6]
        write(target, name, xyz, faces, mat)
    if obstacles is not None and section.name.startswith('04 '):
        floor('Keller', 'Hartbeton', *finish, obstacles)


scene = bpy.context.scene
assert scene['EGID'] == '191660695'
flats, shell, access, basement, site = list(scene.collection.children)[:5]
counts = Counter()
with (work/'model.bin').open('wb') as out:
    for instance in flats.all_objects:
        flat = instance.instance_collection
        kind = flat['Typ']
        shell_part, windows, rooms = flat.children
        if not counts[kind]:
            interior(rooms, kind)
        counts[kind] += 1
        for part in (shell_part, windows):
            collect(part, instance.matrix_world, 'Aussen')
    assert counts == {'Basic': 15, 'Grande': 45}
    collect(shell, Matrix.Identity(4), 'Aussen')
    collect(access, Matrix.Identity(4), 'Aussen')
    collect(basement, Matrix.Identity(4), 'Keller', [])
    # Die Kartenszene behält ihre eigene Nachbarschaft, Bäume und Wege.
    ramp = next(c for c in site.children if c.name.startswith('03 '))
    collect(ramp, Matrix.Identity(4), 'Rampe')
(work/'streams.json').write_text(json.dumps(streams), encoding='utf8')
