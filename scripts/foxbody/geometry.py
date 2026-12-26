"""Geometrie in Blender-Metern. X rechts, Y zur Front, Z nach oben."""
import bpy
import bmesh
from math import sin, cos, pi, tau
from mathutils import Vector

SIDES = (-1, 1)


def mix(a, b, t):
    return a + (b-a)*t


def steps(n, a=0, b=1):
    return [mix(a, b, i/n) for i in range(n+1)]


def sample(points, t):
    """Punkt auf einer stückweise linearen Kennlinie."""
    if t <= points[0][0]:
        return points[0][1]
    for (u, a), (v, b) in zip(points, points[1:]):
        if t <= v:
            return mix(a, b, (t-u)/(v-u))
    return points[-1][1]


def material(name, rgb, metal=0, rough=.4, coat=0, alpha=1):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    color = tuple(((int(rgb[k:k+2], 16)/255+.055)/1.055)**2.4 for k in (0, 2, 4))
    mat.diffuse_color = (*color, alpha)
    mat.metallic, mat.roughness = metal, rough
    node = mat.node_tree.nodes.get('Principled BSDF')
    for key, value in [('Base Color', (*color, 1)), ('Roughness', rough), ('Metallic', metal),
                       ('Coat Weight', coat), ('Coat Roughness', .124), ('Alpha', alpha)]:
        node.inputs[key].default_value = value
    if alpha < 1:
        mat.surface_render_method = 'BLENDED'
        mat.use_transparency_overlap = False
    return mat


paint = material('Titanium · Metallic', '7d8086', .795, .188, .62)
lip = material('Titanium · Kante', '5a5e66', .69, .204, .44)
black = material('Schattenfugen', '0a0c10', .04, .53)
rubber = material('Dichtung', '1b1d23', .04, .46)
satin = material('Zierleisten · Anthrazit', '272b32', .23, .31, .18)
top = material('Verdeck · Vinyl', '34363c', .04, .56)
card = material('Türtafeln · Graphit', '43464d', .02, .54)
pad = material('Armauflagen', '62646a', .05, .46)
chrome = material('Glanzchrom', 'e0e6eb', .85, .145, .25)
silver = material('Aluminium', 'abb2bb', .69, .28)
mirror = material('Spiegelglas', 'bbccdc', .94, .055)
glass = material('Windschutzscheibe', '71929d', .18, .077, .45, .183)


class Part:
    """Flächen eines Bauteils mit lokalen Drehpunkten und gemeinsamen Kanten."""
    def __init__(self):
        self.points, self.materials = {}, {}
        self.faces, self.indices = [], []

    def face(self, mat, pts, normal=None):
        pts = list(dict.fromkeys(tuple(round(x, 6) for x in p) for p in pts))
        if len(pts) < 3:
            return
        if normal is not None:
            v = Vector(pts[0])
            if (Vector(pts[1])-v).cross(Vector(pts[-1])-v).dot(Vector(normal)) < 0:
                pts.reverse()
        self.faces.append([self.points.setdefault(p, len(self.points)) for p in pts])
        self.indices.append(self.materials.setdefault(mat, len(self.materials)))

    def grid(self, mat, rows, normal=None, flip=False):
        rows = list(rows)
        if normal is not None:
            i, j = (len(rows)-1)//2, (len(rows[0])-1)//2
            r = Vector(rows[i][j])
            flip = (Vector(rows[i][j+1])-r).cross(Vector(rows[i+1][j])-r).dot(Vector(normal)) < 0
        for a, b in zip(rows, rows[1:]):
            for p, q, r, s in zip(a, a[1:], b[1:], b):
                self.face(mat, (s, r, q, p) if flip else (p, q, r, s))

    def loft(self, mat, loops, caps=True):
        """Geschlossene Ringe. Umlauf gegen den Uhrzeigersinn in Blickrichtung zum Anfang."""
        loops = list(loops)
        self.grid(mat, [row + row[:1] for row in loops])
        if caps:
            self.face(mat, reversed(loops[0]))
            self.face(mat, loops[-1])

    def pipe(self, mat, path, radius, n=6, closed=False):
        line = list(map(Vector, path))
        loops = []
        u = None
        for i, p in enumerate(line):
            a = line[i-1] if i or closed else p
            b = line[(i+1) % len(line)] if i+1 < len(line) or closed else p
            w = ((p-a).normalized()+(b-p).normalized()).normalized()
            if u is None:
                u = w.orthogonal()
            v = w.cross(u).normalized()
            u = v.cross(w)
            r = radius[i] if isinstance(radius, (tuple, list)) else radius
            loops.append([p + r*(cos(tau*j/n)*u + sin(tau*j/n)*v) for j in range(n)])
        if closed:
            loops.append(loops[0])
        self.loft(mat, loops, not closed)

    def box(self, mat, center, size, bevel=0, rot=None):
        x, y, z = [v*.5 for v in size]
        r = min(bevel, x*.94, y*.94, z*.94)
        k0 = min(r*.3, .001)
        profile = [(-z, k0, r), (-z+r, r, 0), (z-r, r, 0), (z, k0, r)] if r else [(-z, 0, 0), (z, 0, 0)]
        loops = []
        for h, k, d in profile:
            a, b = x-d, y-d
            loop = [(a-k, b), (-a+k, b), (-a, b-k), (-a, -b+k), (-a+k, -b), (a-k, -b), (a, -b+k), (a, b-k)]
            pts = [Vector((u, v, h)) for u,v in dict.fromkeys(loop)]
            loops.append([Vector(center)+(rot @ p if rot else p) for p in pts])
        self.loft(mat, loops)

    def build(self, parent, name, origin=(0, 0, 0), angle=.67):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([Vector(p)-Vector(origin) for p in self.points], [], self.faces)
        for m in self.materials:
            mesh.materials.append(m)
        mesh.polygons.foreach_set('material_index', self.indices)
        mesh.update()
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bm.normal_update()
        for f in bm.faces:
            f.smooth = True
        for e in bm.edges:
            e.smooth = e.is_manifold and e.calc_face_angle(pi) < angle
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        obj.parent = parent
        obj.location = origin
        return obj
