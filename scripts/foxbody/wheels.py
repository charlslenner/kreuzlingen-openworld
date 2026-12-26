"""Fünfspeichenräder des offenen Foxbody. Alle Profilschnitte in Millimetern."""
from math import cos, sin, pi, tau

import bpy
import bmesh
from mathutils import Matrix


def _finish(name, rgb, metal, rough):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb, 1)
    mat.metallic, mat.roughness = metal, rough
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = mat.diffuse_color
    bsdf.inputs['Metallic'].default_value = metal
    bsdf.inputs['Roughness'].default_value = rough
    return mat


def _wheel():
    rubber, dark, silver, polish, steel, iron = range(6)
    materials = [
        _finish('Reifen · Flanke', (.021, .024, .028), 0, .65),
        _finish('Reifen · Rillen', (.005, .006, .008), 0, .84),
        _finish('Felge · Aluguss', (.61, .655, .712), .64, .27),
        _finish('Felge · Glanzgedreht', (.76, .805, .87), .88, .16),
        _finish('Felge · Innenbett', (.084, .099, .12), .66, .4),
        _finish('Bremsscheibe · Stahl', (.29, .32, .34), .75, .39),
    ]
    verts, faces, slots = [], [], []

    def point(x, r, angle, y=0, z=0):
        verts.append((x * .001, (y + r*cos(angle)) * .001, (z + r*sin(angle)) * .001))
        return len(verts)-1

    def face(slot, *indices):
        faces.append(indices)
        slots.append(slot)

    def lathe(profile, count, y=0, z=0, closed=True):
        # Aussenkontur von innen nach aussen entlang X. Die Materialnummer
        # jeder Stützstelle gehört zum jeweils folgenden Streifen.
        rows = [[point(x, r, tau*i/count, y, z) for i in range(count)]
                for x, r, _ in profile]
        if closed:
            rows.append(rows[0])
        else:
            face(profile[0][2], *reversed(rows[0]))
            face(profile[-1][2], *rows[-1])
        for (_, _, material), a, b in zip(profile, rows, rows[1:]):
            for i in range(count):
                face(material, a[i-1], a[i], b[i], b[i-1])

    # Aufstandsfläche mit echten Längsrillen und schrägen Querrillen.
    tyre = [(-96, 210, rubber), (-111.5, 260, rubber), (-104, 298, rubber),
            (-96, 311, rubber), (-81, 317, rubber)]
    for x in (-60, -20, 20, 60):
        tyre.extend([(x-4, 318, dark), (x, 312, dark), (x+4, 318, rubber)])
    tyre.extend([(81, 317, rubber), (96, 311, rubber), (104, 298, rubber),
                 (109, 282, dark), (108, 280, rubber), (111.5, 256, rubber),
                 (109, 237, rubber), (105, 232, rubber), (106, 228, rubber),
                 (101, 211, dark)])
    lathe(tyre, 40)
    # Die Querrillen folgen der Rundung beider Reifenschultern.
    for side in (-1, 1):
        for i in range(40):
            a = tau*i/40
            rows = [[point(side*x, radius, a + phase + d) for d in (-.0035, .0035)]
                    for x, radius, phase in [(64, 318, 0), (81, 317, .032),
                                             (96, 311, .044), (102, 301.25, .048)]]
            for p, q in zip(rows, rows[1:]):
                loop = p + q[::-1]
                face(dark, *(loop if side > 0 else loop[::-1]))

    # Felgenbett mit gerundeten Kanten und poliertem Aussenhorn.
    lathe([(-100, 215, steel), (98, 218, polish),
           (102, 217, polish), (104, 213, polish), (103, 209, silver),
           (98, 206, polish), (96, 199, polish), (90, 195, silver),
           (74, 191, silver), (44, 182, steel), (-100, 182, steel)], 40)
    # Scheibe mit klar abgesetztem Reibring hinter den Speichen.
    lathe([(-5, 143, steel), (15, 143, steel), (16, 139, iron),
           (16, 94, steel), (38, 82, steel)], 24, closed=False)
    # Jede Speiche hat ihre eigene Wölbung und abgerundete Schultern.
    for i in range(5):
        a = pi/2 + tau*i/5
        rows = []
        for r, width, x in [(74, .602, 77), (94, .496, 82),
                            (131, .281, 88), (165, .224, 88), (181, .242, 84),
                            (196, .297, 78)]:
            section = [(-width, x-9), (-width+.035, x-3), (-width+.079, x-1),
                       (0, x+1), (width-.079, x-1), (width-.035, x-3),
                       (width, x-9), (width, 38), (-width, 38)]
            rows.append([point(depth, r, a+angle) for angle, depth in section])
        for p, q in zip(rows, rows[1:]):
            for j in range(len(p)):
                face(steel if j == 8 else silver, p[j-1], q[j-1], q[j], p[j])
        face(steel, *rows[0])
        face(silver, *reversed(rows[-1]))
    # Nabe, vier eingelassene Sechskantmuttern und glatte Staubkappe.
    lathe([(30, 84, silver), (80, 84, polish), (84, 81, steel),
           (84, 78, polish), (87, 75, silver), (89, 35, polish),
           (93, 32, silver), (95, 27, silver)], 24, closed=False)
    for i in range(4):
        a = pi/4 + tau*i/4
        y, z = 54*cos(a), 54*sin(a)
        lathe([(85, 14, silver), (89, 14, steel), (90, 12, dark)], 8, y, z, False)
        lathe([(89, 10, polish), (95, 10, polish), (97, 8, iron)], 6, y, z, False)
    a = pi/2 - pi/5
    lathe([(76, 5, dark), (100, 4, dark), (108, 4, dark)],
          6, 191*cos(a), 191*sin(a), False)

    mesh = bpy.data.meshes.new('Fünfspeichenrad')
    mesh.from_pydata(verts, [], faces)
    for mat in materials:
        mesh.materials.append(mat)
    mesh.polygons.foreach_set('material_index', slots)
    mesh.update()
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.normal_update()
    for f in bm.faces:
        f.smooth = True
    for e in bm.edges:
        e.smooth = e.is_manifold and e.calc_face_angle() < .78
    bm.to_mesh(mesh)
    bm.free()
    return mesh


def build(root):
    # Die Drehung zur Fahrerseite im Gitter hinterlegen, damit sich
    # alle Räder um dasselbe lokale X drehen, auch beim Lenken.
    right = _wheel()
    left = right.copy()
    left.transform(Matrix.Rotation(pi, 4, 'Z'))
    right.name, left.name = 'Rad rechts', 'Rad links'
    for axle, y in [('F', 1.277), ('R', -1.277)]:
        for side, x, mesh in [('L', -.735, left), ('R', .735, right)]:
            wheel = bpy.data.objects.new('wheel' + axle + side, mesh)
            root.users_collection[0].objects.link(wheel)
            wheel.parent = root
            wheel.location = (x, y, .318)
