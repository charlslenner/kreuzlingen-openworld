"""Schloss Bernegg, Blender 5.3. Die lokale Filmstudie bleibt unverändert."""
import json
from pathlib import Path

import bpy
import numpy as np

work = Path('.tools/Bernegg/export')
work.mkdir(parents=True, exist_ok=True)
streams = []
areas = {'01': 'Aussen', '02': 'Halle', '03': 'Wohnen', '04': 'Suite',
         '06': 'Terrasse', '07': 'Garten', '08': 'Hof'}


def write(group, name, mat, xyz, tri):
    if not len(tri):
        return
    ids, ii = np.unique(tri.ravel(), return_inverse=True)
    vertices = xyz[ids][:, [0, 2, 1]]
    vertices[:, 2] *= -1
    out.write(vertices.astype('<f4').tobytes())
    out.write(ii.astype('<u4').tobytes())
    colour = list(mat.diffuse_color[:3])
    streams.append([group, name, mat.name, colour, len(ids), len(ii)])


def block(group, paint, x, X, y, Y, z, Z):
    pts = np.array([(a, b, h) for h in (z, Z) for a, b in [(x, y), (X, y), (X, Y), (x, Y)]])
    quads = np.array([(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4),
                      (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    write(group, 'Anschluss', bpy.data.materials[paint], pts, quads[:, [0, 1, 2, 0, 2, 3]])


def deck():
    # Den geschlossenen Unterbau durch vier Randstreifen ersetzen.
    # Wasser, Beckenwände und Boden kommen aus berneggPool.js.
    for x, X, y, Y in [(-14.06, -10.095, 10.325, 29.675), (10.095, 14.06, 10.325, 29.675),
                       (-10.095, 10.095, 10.325, 14.9165), (-10.095, 10.095, 25.0835, 29.675)]:
        block('Garten', 'Garten · Teak', x, X, y, Y, -.21, -.068)
    # Die Westhecke steht über der Böschung zur Strasse. Den Sockel bis
    # unter das tiefste Geländedreieck ziehen und mit Rasen abschliessen.
    for X, y, Y in [(-30.6, 7, 22), (-25.6, 22, 42.6)]:
        block('Garten', 'Villa · Sandstein', -32.16, X, y, Y, -6, -.24)
        block('Garten', 'Park · Rasen', -32.16, X, y, Y, -.24, -.17)


def stairs():
    # Neues Antrittspodest zwischen den beiden gleichgerichteten Läufen.
    block('Halle', 'Villa · Stuck', -1.54, 1.54, -2.3, -.8, 4, 4.3)
    for vertical, axis, a, b, z in [(True, -1.46, -.8, 4.5, 4.3), (True, 1.46, -.8, 4.5, 4.3),
                                     (False, -2.3, -1.46, 1.46, 4.3), (False, -.8, -1.46, 1.46, 8.6)]:
        def bar(lo, hi, r, h, H, mat):
            xy = (axis-r, axis+r, lo, hi) if vertical else (lo, hi, axis-r, axis+r)
            block('Halle', 'Villa · '+mat, *xy, z+h, z+H)
        for p in np.linspace(a, b, int(np.ceil((b-a)/.22))+1):
            bar(p-.021, p+.021, .021, 0, 1.02, 'Schmiedeeisen')
        for height in (.08, .84):
            bar(a, b, .023, height-.02, height+.02, 'Schmiedeeisen')
        bar(a, b, .046, .98, 1.06, 'Messing')


def cut(name, mat, xyz, tri):
    if name == 'Park | Terrassen und Wege' and mat.name == 'Garten · Fuge':
        # Die Mörtelplatte endet im Filmmodell bündig mit dem Kalkstein.
        # Nur ihre Oberseite zurücksetzen, damit die 32 Platten auch bei
        # flachem Blickwinkel vor dem Mörtel liegen. Die Gehfläche bleibt.
        ids = np.unique(tri)
        top = ids[np.isclose(xyz[ids, 2], -.039)]
        if len(top) != 4:
            raise ValueError('Unterbau der Bernegg-Terrasse prüfen')
        xyz[top, 2] -= .018
    if name == 'Park | Wasser und Chrom' and mat.name in (
            'Garten · Wasser Adriablau', 'Garten · Keramik', 'Garten · Lichtreflex'):
        return tri[:0]
    if name == 'Park | Terrassen und Wege' and mat.name == 'Garten · Teak':
        # Nur die Platte hat Eckpunkte bei x = ±14.06.
        return tri[~np.isclose(np.abs(xyz[tri, 0]), 14.06).all(axis=1)]
    if name == 'Park | Einfahrt' and mat.name == 'Park · Kies':
        # Ab dem Ende des Kiesplatzes übernimmt die modellierte Zufahrt.
        return tri[~np.isclose(np.abs(xyz[tri, 0]), 5).all(axis=1)]
    if name.startswith('Entrée') and mat.name == 'Villa · Nussbaum':
        # Die Holzkerne schliessen ursprünglich bündig mit den Marmorplatten
        # ab. Die obere Fläche knapp unter die Platten absenken.
        steps = np.isclose(abs(xyz[:, 0]), 1.5)
        tops = np.isclose(xyz[:, 2]*23/4.3, np.round(xyz[:, 2]*23/4.3), atol=.0001)
        xyz[steps & tops, 2] -= .064
    if mat.name.startswith('Salon · Berg '):
        # Auf dem Fernsehbild sind nur die Vorderseiten der Farbspalten
        # sichtbar. So bleiben die vier Schichten der Landschaft geschlossen.
        return tri[np.isclose(xyz[tri, 0], 13.865-.014*int(mat.name[-1])).all(axis=1)]
    if name.startswith('Entrée') and mat.name in ('Villa · Messing', 'Villa · Schmiedeeisen'):
        # Der bisherige Handlauf sperrt den Zugang zum oberen Treppenlauf.
        x, y, z = xyz.T
        side = (np.abs(np.abs(x)-1.46) < .06) & (z > 4.29) & (z < 5.38) & (y < -.73)
        tri = tri[~(side & (y > -2.29))[tri].all(axis=1)]
        spans = tri[side[tri].all(axis=1) & (y[tri].min(axis=1) < -5.4)]
        xyz[spans.ravel(), 1] = np.minimum(y[spans.ravel()], -2.3)
    return tri


def west(name, xyz, tri):
    # Im Film war die Wiese westlich des Schlosses frei. Im Spiel stehen
    # dort das Ökonomiegebäude und die Strasse. Ganze Pflanzkübel, Wege
    # und Pflanzen nach ihrer Mitte filtern, nie einzelne Blätter.
    if name not in ('Park | Alleen und Blüten', 'Park | Terrassen und Wege'):
        return np.ones(len(tri), dtype=bool)
    # Das Sammelmesh speichert jede zusammenhängende Insel fortlaufend.
    indices = np.arange(len(xyz))
    end = indices.copy()
    np.maximum.at(end, tri.min(axis=1), tri.max(axis=1))
    start = np.r_[0, np.where(np.maximum.accumulate(end) == indices)[0][:-1]+1]
    centres = (np.minimum.reduceat(xyz, start) + np.maximum.reduceat(xyz, start))/2
    x, y = centres[:, :2].T
    keep = (x >= -17) | (x < -35.5) | (y >= 21)
    if name == 'Park | Terrassen und Wege':
        xyz[np.isclose(xyz[:, 0], -17.42), 0] = -16.98
    xyz[:, 0] -= .28*np.minimum(xyz[:, 0]+17, 0)
    return keep[np.searchsorted(start, tri[:, 0], side='right')-1]


def export(ob, section):
    name = ob.name
    if name in ('Park | Bodensee und Hügelland', 'Park | Baumkronen'):
        return
    group = areas.get(section)
    if section == '05':
        group = 'Fitness' if name.startswith('Fitness') else 'Spa'
    if name.startswith('Garage'):
        group = 'Garage'
    if name.startswith('Salon Privé'):
        group = 'Billard'
    if name.startswith('Torflügel'):
        group = 'Tor'+name.split()[-1]
    if name in ('Park | Sonnenlogen', 'Park | Wasser und Chrom'):
        group = 'Pool'
    if name == 'Park | Helikopterlandeplatz':
        group = 'Landeplatz'
    assert group, name
    mesh = ob.data
    xyz = np.empty((len(mesh.vertices), 3), dtype=np.float32)
    mesh.vertices.foreach_get('co', xyz.ravel())
    M = np.array(ob.matrix_world)
    xyz = xyz @ M[:3, :3].T + M[:3, 3]
    tri = np.empty((len(mesh.loop_triangles), 3), dtype=np.int32)
    mesh.loop_triangles.foreach_get('vertices', tri.ravel())
    mats = np.empty(len(tri), dtype=np.int32)
    mesh.loop_triangles.foreach_get('material_index', mats)
    mats[~west(name, xyz, tri)] = -1
    for i, mat in enumerate(mesh.materials):
        points = xyz.copy() if name.startswith('Entrée') else xyz
        faces = cut(name, mat, points, tri[mats == i])
        if not len(faces):
            continue
        strength = mat.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value
        if mat.diffuse_color[3] < .99:
            write('Glas'+group, name, mat, xyz, faces)
        elif strength > .2:
            write('Licht'+group, name, mat, xyz, faces)
        elif group in ('Aussen', 'Hof', 'Garten', 'Terrasse', 'Landeplatz'):
            # Kleine Beschläge, Geländer, Blüten und Fensterlamellen nur in
            # der Nähe zeichnen. Die Deckflächen bleiben in allen Stufen dicht.
            a, b, c = xyz[faces].transpose(1, 0, 2)
            fine = np.linalg.norm(np.cross(b-a, c-a), axis=1) < (.18 if group in ('Aussen', 'Garten') else .043)
            write('Fein'+group, name, mat, xyz, faces[fine])
            write(group, name, mat, xyz, faces[~fine])
        else:
            write(group, name, mat, points, faces)


bpy.context.scene.frame_set(1)
with (work/'model.bin').open('wb') as out:
    for col in bpy.context.scene.collection.children:
        section = col.name[:2]
        if section in ('09', '10'):
            continue
        for ob in col.all_objects:
            if ob.type == 'MESH':
                export(ob, section)
    deck()
    stairs()
(work/'streams.json').write_text(json.dumps(streams))
