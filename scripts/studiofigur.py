"""Blender 5.3, im Hintergrund mit der lokalen Studiofigur.blend aufrufen."""
from pathlib import Path
from math import sin, cos
import bpy
from mathutils import Vector
from mathutils.kdtree import KDTree


OUT = Path(__file__).resolve().parents[1] / 'src/models/studiofigur.glb'
SOURCE = bpy.data.collections['Studiofigur']
PARTS = {
    'Gesicht': .039, 'Ohren': .084, 'Augen': .38, 'Hals': .047, 'Wimpern': .20,
    'T-Shirt': .068, 'Arm und Hand': .088, 'Uhr': .095, 'Jeans': .088,
    'Laufsohle': .39, 'Schaft': .64, 'Lederbesatz und Zunge': .089, 'Flachsenkel und Ösen': .080
}
HAIR = ('Vollbart', 'Oberlippenbart', 'Kurzhaarschnitt', 'Nacken', 'Augenbrauen')


def smooth(lo, hi, x):
    t = max(0, min(1, (x-lo)/(hi-lo)))
    return t*t*(3-2*t)


def hair_roots():
    # Die Haarfasern machen weit über die Hälfte der Punkte aus. Dichte und
    # Länge als Pigment und Versatz auf Gesicht und Nacken übertragen.
    objects = [o for o in SOURCE.all_objects if o.name.startswith(HAIR)]
    tree = KDTree(sum(len(o.data.vertices) for o in objects))
    for ob in objects:
        step = 10 if ob.name.startswith('Vollbart') else 8
        vertices = ob.data.vertices
        for i in range(0, len(vertices), step):
            root = ob.matrix_world @ vertices[i].co
            tip = ob.matrix_world @ vertices[i+step-2].co
            tree.insert(root, round((tip-root).length*10000))
    tree.balance()
    return tree


def tint(tree, point, normal, color):
    fibres = tree.find_range(point, .003)
    if not fibres:
        return
    density = sum(1-(d/.003)**2 for _, _, d in fibres)
    coverage = 1 - .73**density
    point += normal * (sum(length for _, length, _ in fibres) * .000035 * coverage / len(fibres))
    color[:] = color.lerp(Vector((.014, .010, .009)), coverage)


def rig():
    data = bpy.data.armatures.new('Studiofigur')
    obj = bpy.data.objects.new('Skelett', data)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode='EDIT')

    def bone(name, x, height, parent=None):
        b = data.edit_bones.new(name)
        b.head, b.tail = (x, 0, height), (x, 0, height+.07)
        if parent:
            b.parent = data.edit_bones[parent]

    # Gleiche lokalen Achsen wie in employeeModel.js. Das Standmodell ist
    # grösser als die Ersatzfigur, deshalb eigene Schulter- und Halshöhe.
    bone('Body', 0, .920)
    bone('Head', 0, 1.619, 'Body')
    for s, side in ((-1, 'R'), (1, 'L')):
        bone('Thigh'+side, s*.092, .908, 'Body')
        bone('Shin'+side, s*.092, .483, 'Thigh'+side)
        bone('Arm'+side, s*.198, 1.441, 'Body')
        bone('Elbow'+side, s*.198, 1.158, 'Arm'+side)
    bpy.ops.object.mode_set(mode='OBJECT')
    return obj


def blend(a, b, w):
    return {a: 1-w, b: w}


def pose(part, point):
    x, y, h = point
    side, s = ('L', 1) if x > 0 else ('R', -1)
    if part == 'Hals':
        return blend('Body', 'Head', smooth(1.559, 1.654, h))
    if part == 'T-Shirt':
        # Der Ärmelsaum liegt sehr nahe an der Seitennaht. Die Punkte des
        # Rumpfs unter der Achsel müssen beim Ausholen am Rumpf bleiben.
        sleeve = smooth(.163, .217, abs(x)) * smooth(1.214, 1.256, h)
        return blend('Body', 'Arm'+side, sleeve)
    if part in ('Arm und Hand', 'Uhr'):
        # Die Standvorlage hat leicht angewinkelte Arme. Vor dem Binden
        # auf den Gelenkachsen ausrichten, einschliesslich der Armbanduhr.
        upper = smooth(1.355, 1.165, h)
        fore = smooth(1.165, .918, h)
        point.x -= s*(.009+.030*upper+.019*fore)
        point.y += -.019*upper+.073*fore
        return blend('Arm'+side, 'Elbow'+side, smooth(1.218, 1.098, h))
    if part == 'Jeans':
        if h > .67:
            return blend('Body', 'Thigh'+side, smooth(.935, .753, h))
        return blend('Thigh'+side, 'Shin'+side, smooth(.565, .405, h))
    if h < .22:
        return {'Shin'+side: 1}
    return {'Head': 1}


def fist(point):
    # Gemeinsamer Formschlüssel. Die vier Finger rollen in einem Bogen
    # zur Handfläche ein, der Daumen schliesst von aussen darüber.
    x, y, h = point
    s = 1 if x > 0 else -1
    lateral = abs(x)-.202
    depth = y+.005
    across = lateral*.848 - depth*.530
    along = lateral*.530 + depth*.848
    if along < -.047 and across < -.014:
        w = smooth(.891, .805, h)
        return point.lerp(Vector((s*.162, -.006, .874)), .67*w)
    t = smooth(.870, .826, h)
    d = max(0, .844-h)
    # Den im Stand bereits vorhandenen Fingerknick vor dem Biegen ausgleichen.
    knuckle = across + .038*smooth(.812, .758, h)
    radius = .021 + knuckle
    angle = 3.35*smooth(0, .088, d)
    lateral = (radius*cos(angle)-.021)*.848 + along*.530
    depth = along*.848 - (radius*cos(angle)-.021)*.530
    return point.lerp(Vector((s*(.213+lateral), depth-.012, .861-radius*sin(angle))), t)


def game_mesh():
    points, colors, faces, weights, closed = [], [], [], [], []
    tree = hair_roots()
    selected = []
    for obj in SOURCE.all_objects:
        kind = obj.name.split('·')[0].split('|')[0].strip()
        if kind not in PARTS:
            continue
        ratio = PARTS[kind]
        if 'Doppelnähte' in obj.name:
            continue  # Lose Einzelfäden würden beim Beugen über das Knie spannen.
        if 'Lichtpunkte' in obj.name:
            ratio = 1
        if kind == 'T-Shirt':
            obj.modifiers.clear()  # Keine zweite Innenlage aus Stoff
        mod = obj.modifiers.new('Spieldetails', 'DECIMATE')
        mod.ratio = ratio
        selected.append((kind, obj))
    graph = bpy.context.evaluated_depsgraph_get()
    for kind, obj in selected:
        mesh = obj.evaluated_get(graph).data
        pigment = mesh.color_attributes['Pigment']
        matrix = obj.matrix_world
        offset = len(points)
        for v in mesh.vertices:
            point = matrix @ v.co
            if kind in ('Gesicht', 'Hals'):
                color = Vector(pigment.data[v.index].color[:3])
                if kind == 'Gesicht':
                    # Den hellen Studioschein für die Spielsonne reduzieren.
                    tone = mesh.color_attributes['Hautton'].data[v.index].color
                    color = color.lerp(Vector(tone[:3]), .45)
                tint(tree, point, v.normal, color)
                pigment.data[v.index].color = (*color, 1)
            weights.append(pose(kind, point))
            points.append(point)
            closed.append(fist(point) if kind == 'Arm und Hand' and point.z < .89 else point)
        mesh.calc_loop_triangles()
        seen = set()
        for tri in mesh.loop_triangles:
            # Sehr feine Nähte können beim Vereinfachen auf eine andere
            # Fläche desselben Fadens zurückfallen.
            key = tuple(sorted(tri.vertices))
            if key in seen or tri.area < 1e-13:
                continue
            seen.add(key)
            faces.append(tuple(offset+i for i in tri.vertices))
            for i in tri.loops:
                index = mesh.loops[i].vertex_index
                if pigment.domain == 'POINT':
                    color = Vector(pigment.data[index].color[:3])
                else:
                    color = Vector(mesh.materials[tri.material_index].diffuse_color[:3])
                colors.extend((*color, 1))
        print(obj.name, len(mesh.loop_triangles))

    mesh = bpy.data.meshes.new('Studiocharakter')
    mesh.from_pydata(points, [], faces)
    mesh.update()
    if mesh.validate(verbose=True):
        raise ValueError('Ungültige Dreiecke in der Studiofigur')
    mesh.polygons.foreach_set('use_smooth', [True]*len(faces))
    paint = mesh.color_attributes.new(name='Pigment', type='FLOAT_COLOR', domain='CORNER')
    paint.data.foreach_set('color', colors)
    mesh.color_attributes.active_color = paint
    material = bpy.data.materials.new('Studiofigur')
    material.use_nodes = True
    nodes = material.node_tree
    shader = nodes.nodes.get('Principled BSDF')
    nodes.links.new(nodes.nodes.new('ShaderNodeVertexColor').outputs['Color'], shader.inputs['Base Color'])
    shader.inputs['Roughness'].default_value = .83
    mesh.materials.append(material)
    character = bpy.data.objects.new('Studiocharakter', mesh)
    bpy.context.collection.objects.link(character)
    character.shape_key_add(name='Stand')
    pose_key = character.shape_key_add(name='Faust')
    pose_key.value = 0
    for key, position in zip(pose_key.data, closed):
        key.co = position
    character.parent = armature = rig()
    groups = {b.name: character.vertex_groups.new(name=b.name) for b in armature.data.bones}
    for i, links in enumerate(weights):
        for name, weight in links.items():
            if weight:
                groups[name].add([i], weight, 'REPLACE')
    character.modifiers.new('Skelett', 'ARMATURE').object = armature
    bpy.ops.object.select_all(action='DESELECT')
    armature.select_set(True)
    character.select_set(True)
    result = bpy.ops.export_scene.gltf(filepath=str(OUT), export_format='GLB', use_selection=True,
        export_animations=False, export_vertex_color='ACTIVE', export_texcoords=False,
        export_meshopt_compression_enable=True, export_meshopt_extension='EXT_meshopt_compression')
    if 'FINISHED' not in result:
        raise RuntimeError(result)
    print(OUT, OUT.stat().st_size, len(faces), 'Dreiecke')


game_mesh()
