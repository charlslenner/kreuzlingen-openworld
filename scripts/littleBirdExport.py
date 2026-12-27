"""Die lokale MH-6M-Studie in Modellkoordinaten mit +Z zum Bug zerlegen."""
import json
from pathlib import Path

import bpy
import numpy as np

work = Path('.tools/MH-6/Spiel')
work.mkdir(parents=True, exist_ok=True)
streams = []
scene = bpy.context.scene
graph = bpy.context.evaluated_depsgraph_get()
root = next(o for o in scene.objects if o.name.startswith('MH-6M'))
main = next(o for o in root.children if o.name.startswith('Hauptrotor •'))
tail = next(o for o in root.children if o.name.startswith('Heckrotor •'))


def export(obj, out):
    evaluated = obj.evaluated_get(graph)
    mesh = evaluated.to_mesh()
    coords = np.empty((len(mesh.vertices), 3), dtype=np.float32)
    mesh.vertices.foreach_get('co', coords.ravel())
    transform = np.array(evaluated.matrix_world)
    coords = (coords @ transform[:3, :3].T + transform[:3, 3])[:, [0, 2, 1]]
    coords[:, 2] *= -1
    tri = np.empty((len(mesh.loop_triangles), 3), dtype=np.int32)
    mesh.loop_triangles.foreach_get('vertices', tri.ravel())
    mats = np.empty(len(tri), dtype=np.int32)
    mesh.loop_triangles.foreach_get('material_index', mats)
    span = np.ptp(coords, axis=0)
    for i, mat in enumerate(mesh.materials):
        rgb = list(mat.diffuse_color[:3])
        if obj.parent == main:
            part = 'Hauptrotor'
        elif obj.parent == tail:
            part = 'Heckrotor'
        elif mat.diffuse_color[3] < .99:
            part = 'Kanzel'
        elif mat.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value > .4:
            part = 'Licht'
        elif obj.users_collection[0].name.startswith('04'):
            part = 'Cockpit'
        elif max(span) < .12 or any(k in obj.name.lower() for k in (
                'nieten', 'bolzen', 'verschraubung', 'randschrauben', 'gewindeköpfe',
                'blindnieten', 'kennnummer', 'heck.', 'u.s. army', '25318')):
            # Sehr kleine Beschläge bleiben in der Blender-Studie.
            continue
        else:
            part = 'Zelle'
        faces = tri[mats == i]
        if not len(faces):
            continue
        ids, indices = np.unique(faces.ravel(), return_inverse=True)
        out.write(coords[ids].astype('<f4').tobytes())
        out.write(indices.astype('<u4').tobytes())
        streams.append([part, obj.name, mat.name, rgb, len(ids), len(indices)])
    evaluated.to_mesh_clear()


with (work / 'model.bin').open('wb') as output:
    for ob in root.children_recursive:
        if ob.type == 'MESH':
            export(ob, output)
(work / 'streams.json').write_text(json.dumps(streams), encoding='utf-8')
