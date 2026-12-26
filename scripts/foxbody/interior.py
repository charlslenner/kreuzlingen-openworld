"""Eigener Cabriolet-Innenraum. Alle Masse in Metern, Blender-Y zeigt nach vorn."""

from math import cos, sin, pi, tau

import bmesh
import bpy
from mathutils import Vector


def _material(name, rgb, roughness, metallic=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    mat.diffuse_color = tuple(((c/255+.055)/1.055)**2.4 for c in bytes.fromhex(rgb)) + (1,)
    shader.inputs['Base Color'].default_value = mat.diffuse_color
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metallic
    return mat


def _rectangle(width, height, radius, steps=2):
    """Umlauf mit abgerundeten Ecken um den Ursprung."""
    x, y = width/2, height/2
    if not radius:
        return [(-x, -y), (x, -y), (x, y), (-x, y)]
    r = min(radius, x*.999, y*.999)
    return [(sx*(x-r) + r*cos((i+j/steps)*pi/2),
             sy*(y-r) + r*sin((i+j/steps)*pi/2))
            for i, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1)))
            for j in range(steps+1)]


class _Mesh:
    """Jede Baugruppe bleibt als eigenes bearbeitbares Blender-Objekt erhalten."""

    def __init__(self):
        self.vertices = []
        self.faces = []
        self.indices = []
        self.materials = []

    def loft(self, material, rings, loop=False):
        if material not in self.materials:
            self.materials.append(material)
        count = len(self.faces)
        rows = []
        for ring in rings:
            n = len(self.vertices)
            self.vertices.extend(ring)
            rows.append(list(range(n, len(self.vertices))))
        if loop:
            rows.append(rows[0])
        else:
            self.faces.extend((rows[0][::-1], rows[-1]))
        for a, b in zip(rows, rows[1:]):
            for i in range(len(a)):
                self.faces.append((a[i-1], a[i], b[i], b[i-1]))
        self.indices.extend([self.materials.index(material)]*(len(self.faces)-count))

    def block(self, mat, x, y, z, w, d, h, r=0, bevel=0, pitch=0):
        """Weiche Quader mit abgeschrägter Vorder- und Rückseite."""
        rings = []
        b = min(bevel, w*.42, d*.42, h*.42)
        layers = [(-d/2, b), (-d/2+b, 0), (d/2-b, 0), (d/2, b)] if b else [(-d/2, 0), (d/2, 0)]
        for v, t in layers:
            rings.append([(x+u, y+v*cos(pitch)+a*sin(pitch), z+a*cos(pitch)-v*sin(pitch))
                          for u, a in _rectangle(w-2*t, h-2*t, max(r-t, r*.2), 1)])
        self.loft(mat, rings)

    def rod(self, mat, a, b, r, sides=8, tip=None):
        axis = (Vector(b)-Vector(a)).normalized()
        u = axis.orthogonal().normalized()
        v = axis.cross(u)
        unit = [u*cos(tau*i/sides) + v*sin(tau*i/sides) for i in range(sides)]
        self.loft(mat, [[Vector(p)+q*size for q in unit] for p, size in ((a, r), (b, tip or r))])

    def pipe(self, mat, path, r, loop=False, sides=5):
        rings = []
        n = len(path)
        for i, point in enumerate(path):
            a = path[(i-1) % n if i or loop else i]
            b = path[(i+1) % n if i < n-1 or loop else i]
            axis = (Vector(b)-Vector(a)).normalized()
            if not i:
                u = axis.orthogonal().normalized()
            v = axis.cross(u).normalized()
            u = v.cross(axis)
            rings.append([Vector(point) + r*(u*cos(tau*j/sides) + v*sin(tau*j/sides))
                          for j in range(sides)])
        self.loft(mat, rings, loop)

    def finish(self, name, root, origin=(0, 0, 0), local=False):
        mesh = bpy.data.meshes.new(name)
        verts = self.vertices if local else [Vector(p)-Vector(origin) for p in self.vertices]
        mesh.from_pydata(verts, [], self.faces)
        for m in self.materials:
            mesh.materials.append(m)
        mesh.polygons.foreach_set('material_index', self.indices)
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.normal_update()
        for face in bm.faces:
            face.smooth = True
        for edge in bm.edges:
            edge.smooth = edge.is_manifold and edge.calc_face_angle(pi) < 1.06
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        obj.parent = root
        obj.location = origin
        return obj


def _pleats(w, depth, n=6):
    # Polsterbahnen mit eingesenkten Nähten und gerundetem, leicht gewölbtem Profil.
    points = [(-w, -.026), (-w, depth-.012)]
    for i in range(n):
        for t, d in ((.1, -.003), (.5, 0), (.9, -.003), (1, -.011)):
            x = ((i+t)*2/n-1)*w
            points.append((x, depth+d+.007*(x/w)**2))
    return points + [(w, -.026)]


def _front_seat(root, p, side):
    x = .371*side
    seat = _Mesh()
    for s in (-1, 1):
        seat.block(p['rubber'], x+s*.167, -.108, .272, .044, .493, .088, .005)
    seat.block(p['dash'], x, -.111, .320, .508, .48, .070, .022, .012)
    # Die Aussenwangen laufen vorne flach aus und gehen hinten in die Lehne über.
    seat.loft(p['hide'], [[(x+u, y, z+v) for u, v in _rectangle(w, h, .040)]
                          for y, z, w, h in [(-.405, .36, .418, .058), (-.37, .373, .532, .101),
                                             (-.15, .363, .55, .104), (.102, .377, .544, .112),
                                             (.146, .377, .524, .095), (.168, .377, .48, .045)]])
    seat.loft(p['insert'], [[(x+u, y, z+v) for u, v in _pleats(.169, d)]
                            for y, z, d in [(-.347, .386, .04), (-.231, .388, .036),
                                            (-.048, .399, .037), (.096, .409, .04),
                                            (.132, .405, .036), (.151, .391, .023)]])
    for s in (-1, 1):
        layers = [(-.374, .389, .073, .038), (-.26, .422, .108, .076),
                  (-.053, .428, .126, .072), (.105, .423, .114, .052),
                  (.141, .415, .089, .032)]
        seat.loft(p['hide'], [[(x+s*(.212+u), y, z+v-.22*u)
                               for u, v in _rectangle(w, 2*h, .042)] for y, z, w, h in layers])
        seat.pipe(p['welt'], [(x+s*(.212+w*.16), y, z+h-.004) for y, z, w, h in layers], .0026)
    # Oberhalb des Beckens neigt sich der Sitz leicht nach hinten.
    back = [(.372, -.37, .44, .104), (.435, -.379, .513, .134),
            (.615, -.425, .514, .132), (.779, -.475, .515, .126),
            (.902, -.505, .466, .111), (.95, -.51, .419, .105),
            (.966, -.511, .36, .070)]
    seat.loft(p['hide'], [[(x+u, y+v, z) for u, v in _rectangle(w, d, .052)]
                          for z, y, w, d in back])
    seat.loft(p['insert'], [[(x+u, y+v, z) for u, v in _pleats(w, d)]
                            for z, y, w, d in [(.418, -.326, .167, .039), (.49, -.35, .157, .066),
                                               (.568, -.37, .156, .071), (.677, -.405, .161, .052),
                                               (.788, -.433, .167, .045), (.846, -.449, .179, .036),
                                               (.862, -.457, .179, .02)]])
    seat.loft(p['insert'], [[(x+u, y+v, z) for u, v in _rectangle(w, d, .03)]
                            for z, y, w, d in [(.85, -.451, .348, .042), (.864, -.447, .373, .073),
                                               (.927, -.47, .364, .065), (.947, -.486, .331, .045)]])
    for s in (-1, 1):
        wing = [(.416, -.333, .207, .078, .109), (.49, -.314, .205, .105, .173),
                (.604, -.341, .206, .105, .193), (.733, -.386, .207, .108, .182),
                (.82, -.438, .215, .106, .136), (.9, -.482, .204, .06, .09),
                (.923, -.49, .195, .042, .073)]
        seat.loft(p['hide'], [[(x+s*(offset+u), y+v-u*.34, z)
                               for u, v in _rectangle(w, d, .056)] for z, y, offset, w, d in wing])
        seat.pipe(p['welt'], [(x+s*(offset-.009), y+d/2+.002, z)
                              for z, y, offset, w, d in wing], .0026)
        seat.rod(p['metal'], (x+s*.067, -.51, .954), (x+s*.067, -.519, 1.016), .007)
        seat.rod(p['rubber'], (x+s*.067, -.51, .96), (x+s*.067, -.51, .973), .015)
    head = [(.989, -.512, .225, .077), (1.003, -.513, .283, .119),
            (1.054, -.517, .302, .146), (1.109, -.528, .293, .128),
            (1.135, -.535, .246, .089), (1.14, -.536, .186, .055)]
    seat.loft(p['hide'], [[(x+u, y+v, z) for u, v in _rectangle(w, d, .061)]
                          for z, y, w, d in head])
    # Die Naht folgt genau dem Querschnitt der Kopfstütze.
    seat.pipe(p['welt'], [(x+s*w/2, y, z) for s in (1, -1)
                          for z, y, w, d in (head if s > 0 else reversed(head))], .0021, loop=True)
    seat.rod(p['rubber'], (x-side*.254, -.247, .344), (x-side*.271, -.174, .461), .012)
    seat.block(p['rubber'], x-side*.272, -.169, .455, .031, .065, .05, .006, .006, .33)
    seat.block(p['red'], x-side*.272, -.16, .480, .023, .041, .012, .002, .002, .33)
    seat.finish('Sitz_L' if side < 0 else 'Sitz_R', root, (x, -.215, .424))


def _bench(root, p):
    bench = _Mesh()
    # Der hintere Teil der Polster liegt zwischen den beiden Radhäusern.
    bench.loft(p['hide'], [[(u, y, z+v) for u, v in _rectangle(w, d, .057)]
                           for y, z, w, d in [(-1.119, .341, 1.13, .22), (-.909, .347, 1.13, .235),
                                              (-.865, .35, 1.373, .238),
                                              (-.734, .369, 1.358, .265), (-.686, .363, 1.321, .234),
                                              (-.666, .35, 1.25, .185)]])
    bench.loft(p['hide'], [[(u, y+v, z) for u, v in _rectangle(w, d, .058)]
                           for z, y, w, d in [(.422, -.983, 1.13, .231), (.529, -.999, 1.13, .23),
                                              (.66, -1.03, 1.132, .17),
                                              (.744, -1.046, 1.351, .155), (.813, -1.058, 1.306, .125),
                                              (.839, -1.068, 1.229, .086)]])
    for s in (-1, 1):
        x = .303*s
        bench.loft(p['dash'], [[(s*x, y, z) for y, z in [
            (-.786, .446), (-.846, .59), (-.96, .669), (-1.004, .746), (-1.136, .753),
            (-1.136, .675), (-1.05, .631), (-.978, .562), (-.929, .489), (-.892, .404)]]
            for x in (.546, .705)])
        bench.loft(p['insert'], [[(x+u, y+v, z) for u, v in _pleats(.219, d, 7)]
                                for z, y, d in [(.461, -.896, .045), (.558, -.892, .037),
                                                (.704, -.952, .041), (.779, -.981, .027)]])
        bench.loft(p['insert'], [[(x+u, y, z+v) for u, v in _pleats(.219, .033, 7)]
                                for y, z in [(-.902, .455), (-.815, .465), (-.746, .482), (-.697, .451)]])
        for j in (-1, 1):
            bench.pipe(p['welt'], [(x+j*.218, -.697, .48), (x+j*.218, -.746, .512),
                                   (x+j*.218, -.815, .495), (x+j*.218, -.851, .489),
                                   (x+j*.218, -.86, .558), (x+j*.218, -.915, .704),
                                   (x+j*.218, -.959, .779)], .0027)
        bench.block(p['rubber'], s*.082, -.861, .5, .041, .044, .051, .006, .005, -.32)
        bench.block(p['red'], s*.082, -.867, .524, .034, .025, .008)
    bench.finish('Rückbank', root, (0, -.923, .473))


def _console(root, p):
    m = _Mesh()
    m.loft(p['dash'], [[(u, y, z+v) for u, v in _rectangle(w, h, .016)]
                       for y, z, w, h in [(-.562, .292, .143, .134), (-.518, .336, .161, .211),
                                          (-.154, .336, .172, .214), (.193, .336, .201, .218),
                                          (.351, .362, .248, .275), (.512, .391, .269, .342)]])
    # Gepolsterte Armauflage, mechanische Handbremse und Schalthebel mit Faltenbalg.
    m.block(p['rubber'], 0, -.361, .45, .157, .344, .026, .012, .012)
    m.block(p['hide'], 0, -.36, .486, .164, .343, .065, .022, .018)
    m.block(p['rubber'], .047, -.072, .447, .051, .244, .020, .008)
    m.rod(p['rubber'], (.05, -.172, .445), (.055, -.056, .474), .016, 8, .011)
    m.rod(p['dash'], (.055, -.056, .474), (.057, .066, .496), .016, 10)
    m.rod(p['metal'], (.057, .066, .496), (.057, .077, .498), .009)
    m.block(p['rubber'], -.022, .158, .449, .142, .164, .024, .006, .006)
    m.block(p['metal'], -.022, .158, .46, .131, .15, .006, .002)
    m.loft(p['rubber'], [[(-.022+u, .158+v, z) for u, v in _rectangle(w, w*1.16, .015, 1)]
                         for w, z in [(.124, .462), (.112, .473), (.088, .48), (.092, .485),
                                      (.055, .50), (.061, .505), (.026, .524)]])
    m.rod(p['metal'], (-.022, .158, .511), (-.022, .128, .584), .009)
    m.loft(p['rubber'], [[(-.022+r*cos(i*tau/12), .127+r*sin(i*tau/12), z) for i in range(12)]
                         for z, r in [(.557, .014), (.573, .028), (.598, .028), (.605, .019)]])
    m.rod(p['dash'], (-.022, .127, .603), (-.022, .127, .606), .016, 12)
    for i in (-1, 0, 1):
        m.block(p['dial'], -.022+i*.006, .127, .606, .0011, .013, .0008)
    m.block(p['dial'], -.022, .127, .6061, .012, .0011, .0008)
    m.finish('Mittelkonsole', root, (0, 0, .33))


def _gauge(m, p, x, z, r, needle):
    """Teilstriche und Zeiger als Geometrie, ohne externe Bilddateien."""
    n = 24 if r > .03 else 12
    m.rod(p['dash'], (x, .34, z), (x, .326, z), r, n)
    m.rod(p['rubber'], (x, .328, z), (x, .324, z), r*.89, n)
    for i in range(n+1):
        a = (i/n-.5)*4.6
        f = .61 if not i % 3 else .726
        color = p['red'] if i > n*.84 else p['dial']
        # Die Striche liegen auf der Skala und benötigen keine eigenen Rückseiten.
        pts = [(x+r*(sin(a)*v+cos(a)*u), .3237, z+r*(cos(a)*v-sin(a)*u))
               for u, v in [(-.023, f), (.023, f), (.023, .822), (-.023, .822)]]
        k = len(m.vertices)
        m.vertices.extend(pts)
        m.faces.append((k, k+1, k+2, k+3))
        if color not in m.materials:
            m.materials.append(color)
        m.indices.append(m.materials.index(color))
    m.rod(p['red'], (x, .3225, z), (x+r*.74*sin(needle), .3225, z+r*.74*cos(needle)), .0017, 4, .0007)
    m.rod(p['metal'], (x, .324, z), (x, .32, z), r*.1, 8)


def _dashboard(root, p):
    m = _Mesh()
    m.loft(p['dash'], [[(u, y, z+v) for u, v in _rectangle(w, d, .045)]
                       for y, z, w, d in [(.349, .716, 1.317, .164), (.365, .716, 1.354, .207),
                                          (.423, .712, 1.36, .232), (.532, .723, 1.361, .245),
                                          (.611, .729, 1.35, .231), (.644, .736, 1.122, .218)]])
    m.block(p['dash'], .366, .445, .576, .47, .15, .152, .018, .015)
    m.block(p['rubber'], .366, .37, .575, .43, .011, .121, .009)
    m.block(p['dash'], .366, .364, .575, .421, .01, .113, .008)
    m.block(p['rubber'], .366, .354, .606, .079, .017, .022, .005)
    m.block(p['metal'], .366, .344, .612, .063, .006, .006)
    m.block(p['rubber'], .363, .349, .681, .454, .015, .022, .004)
    m.block(p['metal'], .363, .341, .689, .45, .003, .002)
    for x in (-.619, -.059, .059, .619):
        m.block(p['rubber'], x, .343, .741, .096, .02, .086, .009)
        for i in range(5):
            m.block(p['dash'], x, .332, .712+.014*i, .086, .009, .005)
        m.block(p['welt'], x-.015, .328, .741, .017, .007, .009)
    for x in (-.35, .35):
        for i in range(4):
            m.block(p['rubber'], x, .507+i*.01, .841+i*.00145, .392, .004, .006)
    # Tief liegende Analoginstrumente unter der vorspringenden, eckigen Hutze.
    m.block(p['dash'], -.37, .446, .768, .463, .211, .216, .052, .018)
    m.block(p['rubber'], -.37, .342, .766, .434, .014, .162, .032)
    m.block(p['dash'], -.37, .355, .853, .449, .096, .028, .013, .009)
    for side in (-1, 1):
        _gauge(m, p, -.371+side*.071, .774, .065, -2.06 if side > 0 else -1.57)
        _gauge(m, p, -.371+side*.17, .803, .027, side*.65)
        _gauge(m, p, -.371+side*.17, .735, .027, -side*.36)
    # Mittelteil mit Radio, Display und mechanischen Lüftungsreglern.
    m.block(p['dash'], 0, .401, .553, .254, .18, .309, .018, .012)
    m.block(p['rubber'], 0, .31, .57, .212, .017, .199, .008)
    m.block(p['dash'], 0, .301, .563, .211, .011, .008)
    for x in (-.084, .084):
        m.rod(p['dash'], (x, .302, .522), (x, .285, .522), .015, 10)
    m.block(p['dash'], 0, .299, .539, .123, .011, .019)
    for i in range(9):
        m.block(p['dial'], -.052+i*.012, .293, .539, .002, .002, .008 if i % 2 else .004)
    for i in range(6):
        m.block(p['dash'], -.051+i*.02, .297, .504, .015, .016, .014)
    for i in range(3):
        m.block(p['dash'], 0, .302, .587+i*.026, .171, .006, .006)
        m.block(p['welt'], (i-1)*.051, .294, .587+i*.026, .018, .018, .011)
    m.block(p['red'], .075, .298, .649, .029, .003, .004)
    for x in (-.497, -.399, -.286):
        m.rod(p['metal'], (x, .583, .627), (x, .458, .342), .009, 6)
        m.block(p['rubber'], x, .452, .341, .057, .019, .093, .011, .005, .26)
        for j in range(3):
            m.block(p['dash'], x, .441+j*.004, .319+j*.016, .045, .005, .005)
    m.rod(p['dash'], (-.371, .362, .707), (-.371, .211, .738), .049, 16, .034)
    m.rod(p['rubber'], (-.371, .284, .733), (-.551, .263, .765), .006)
    m.rod(p['dash'], (-.492, .27, .754), (-.554, .262, .765), .011, 8, .015)
    m.finish('Armaturenbrett', root, (0, .45, .69))


def _steering(root, p):
    m = _Mesh()
    # Das Lenkrad dreht um seine lokale Y-Achse, die Lenksäule bleibt fest.
    m.loft(p['rubber'], [[((.157+.014*cos(b))*cos(a), .014*sin(b), (.157+.014*cos(b))*sin(a))
                          for b in [i*tau/10 for i in range(10)]] for a in [i*tau/40 for i in range(40)]],
           loop=True)
    m.rod(p['rubber'], (0, .037, 0), (0, -.006, 0), .051, 16)
    for s in (-1, 1):
        for outline in [[(.061, -.026), (.154, -.009), (.154, .032), (.054, .027)],
                        [(.032, -.027), (.06, -.15), (.083, -.129), (.064, -.023)]]:
            m.loft(p['rubber'], [[(s*u, v, w) for u, w in outline] for v in (-.009, .012)])
        m.block(p['dash'], s*.11, -.01, .008, .046, .015, .031, .005, .004)
        for i in range(2):
            m.block(p['rubber'], s*.11, -.018, i*.013+.001, .034, .009, .010, .002)
    m.block(p['rubber'], 0, -.006, -.002, .162, .052, .103, .025, .011)
    m.block(p['dash'], 0, -.032, -.002, .135, .012, .077, .016, .005)
    obj = m.finish('steering', root, (-.371, .205, .739), local=True)
    obj.rotation_euler.x = -.2


def build(root):
    p = {'hide': _material('Sitzleder • Graphit', '666971', .47),
         'insert': _material('Leder • Mittelbahn', '747780', .53),
         'welt': _material('Keder • Silbergrau', '93959B', .52),
         'dash': _material('Cockpit • Anthrazit', '383A41', .51),
         'rubber': _material('Cockpit • Schwarz', '15161A', .54),
         'metal': _material('Cockpit • Chrom', 'B6BEC4', .24, .77),
         'red': _material('Cockpit • Signalrot', 'DD4022', .43),
         'dial': _material('Cockpit • Skala', 'F1F3DA', .46)}
    for s in (-1, 1):
        _front_seat(root, p, s)
    _bench(root, p)
    _console(root, p)
    _dashboard(root, p)
    _steering(root, p)
