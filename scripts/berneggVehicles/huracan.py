"""Huracán Performante für die Garage Bernegg, von Hand gesetzte Profilschnitte.
Blender --background --factory-startup --python scripts/berneggVehicles/huracan.py -- --preview
Alle Punkte in Spielmetern. +Y ist oben und die Fahrzeugfront zeigt nach -Z.
"""
import sys
from collections import defaultdict
from math import sin, cos, tau, pi, sqrt
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector, Matrix

BASE = Path(__file__).resolve().parent
OUT = BASE.parents[1]/'.tools'/'BerneggVehicles'
OUT.mkdir(exist_ok=True, parents=True)
sys.path.insert(0, str(BASE.parent/'foxbody'))
from geometry import Part, mix, steps, sample, material

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.length_unit = 'METERS'
SIDES = ((-1, 'Left'), (1, 'Right'))
PAINT, EDGE, RECESS = 0x393a41, 0x454751, 0x2c2e35
DARK, RUBBER, BLACK = 0x1c2029, 0x16181e, 0x07090e
SILVER, GUN, ALU = 0xabb4c4, 0x383e49, 0x717885
LED, RED, ORANGE = 0xeef8ff, 0xff2031, 0xff6412
UP = (0, 1, 0)
FRONT = (0, 0, -1)
REAR = (0, 0, 1)


def lerp(a, b, t):
    return tuple(mix(x, y, t) for x, y in zip(a, b))


def xyz(v):
    return Vector((v[0], -v[2], v[1]))


def colour(rgb):
    def linear(v):
        return v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4
    return tuple(linear((rgb >> i & 255)/255) for i in (16, 8, 0)) + (1,)


def shader(kind):
    if kind in bpy.data.materials:
        return bpy.data.materials[kind]
    glass = kind == 'Glas'
    mat = material(kind, 'ffffff', .11 if glass else .27,
                   .095 if glass else .34, .14, .42 if glass else 1)
    nt = mat.node_tree
    attr = nt.nodes.new('ShaderNodeVertexColor')
    attr.layer_name = 'Farbe'
    nt.links.new(attr.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
    return mat


class Mesh(Part):
    pivot = (0, 0, 0)

    def build_game(self, name, parent, kind):
        mesh = bpy.data.meshes.new(name)
        origin = xyz(self.pivot)
        mesh.from_pydata([xyz(p)-origin for p in self.points], [], self.faces)
        colors = list(map(colour, self.materials))
        attr = mesh.color_attributes.new(name='Farbe', type='FLOAT_COLOR', domain='CORNER')
        attr.data.foreach_set('color', [channel for j, f in zip(self.indices, self.faces)
                                       for _ in f for channel in colors[j]])
        mesh.color_attributes.active_color_index = 0
        mesh.update()
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bm.normal_update()
        for f in bm.faces:
            f.smooth = True
        for e in bm.edges:
            e.smooth = e.is_manifold and e.calc_face_angle(pi) < .59
        bm.to_mesh(mesh)
        bm.free()
        if mesh.validate(verbose=True):
            raise ValueError('Ungültige Geometrie in '+name)
        mesh.materials.append(shader(kind))
        ob = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(ob)
        ob.location = origin
        ob.parent = parent
        return ob

    def studio(self, ob):
        """In Blender die Flächenfarben als einzeln bearbeitbare Materialien anbieten."""
        slots = ob.data.materials
        slots.clear()
        for rgb in self.materials:
            key = 'Farbton · %06x' % rgb
            if rgb == PAINT:
                key = 'Satin · Graphit'
            elif rgb == LED:
                key = 'Licht · Tagfahrlicht'
            elif rgb == RUBBER:
                key = 'Reifengummi'
            if key not in bpy.data.materials:
                metallic, rough, coat, alpha = .25, .36, .08, 1
                if rgb in (PAINT, EDGE, RECESS):
                    metallic, rough, coat = .49, .41, .066
                elif rgb in (SILVER, GUN, ALU, 0x151722):
                    metallic, rough = .72, .215
                elif rgb in (RUBBER, BLACK):
                    metallic, rough = .03, .58
                elif rgb == 0x35495a:
                    metallic, rough, coat, alpha = .22, .083, .32, .225
                mat = material(key, '%06x' % rgb, metallic, rough, coat, alpha)
                if rgb in (LED, RED):
                    node = mat.node_tree.nodes['Principled BSDF']
                    node.inputs['Emission Color'].default_value = colour(rgb)
                    node.inputs['Emission Strength'].default_value = 3 if rgb == LED else 1.2
            slots.append(bpy.data.materials[key])
        ob.data.polygons.foreach_set('material_index', self.indices)

    def sheet(self, col, face, delta, normal, trim=DARK):
        other = [tuple(a+b for a, b in zip(v, delta)) for v in face]
        self.face(col, face, normal)
        self.face(trim, other, tuple(-v for v in normal))
        # Die Längsmitte der gespiegelten Bleche bleibt offen.
        if face[0][0] == face[-1][0] == 0:
            self.grid(trim,[face,other])
        else:
            self.grid(trim, [face+[face[0]], other+[other[0]]])


parts = defaultdict(Mesh)
body, trim = parts['body'], parts['trim']
hood, nose, rear = parts['hood'], parts['frontBumper'], parts['rearBumper']
hood.pivot = (0, .761, -.955)
nose.pivot = (0, .306, -2.222)
rear.pivot = (0, .409, 2.226)

# Z, halbe Breite, Schulter, Windlauf, Höhe der inneren Kontur.
PROFILE = [
    (-2.20, .889, .478, .464, .489), (-2.065, .927, .542, .514, .536),
    (-1.91, .952, .615, .563, .585), (-1.77, .964, .677, .610, .635),
    (-1.62, .970, .738, .655, .674), (-1.46, .974, .775, .696, .713),
    (-1.31, .973, .786, .721, .738), (-1.135, .963, .782, .744, .757),
    (-.945, .95, .759, .759, .77), (-.712, .938, .731, .731, .756),
    (-.38, .934, .715, .715, .757), (-.22, .933, .729, .729, .761),
    (.155, .94, .784, .784, .811), (.483, .946, .831, .831, .84),
    (.635, .956, .858, .858, .878), (.84, .971, .896, .896, .917),
    (1.145, .986, .933, .933, .959), (1.36, .994, .942, .942, .934),
    (1.62, .99, .939, .939, .921), (1.88, .976, .921, .921, .915),
    (2.095, .934, .893, .893, .891), (2.212, .884, .853, .853, .854)
]
columns = [[(p[0], v) for p, v in zip(PROFILE, col)] for col in list(zip(*PROFILE))[1:]]


def at(z):
    return tuple(sample(c, z) for c in columns)


def bend(z, f=1):
    """Die Nase läuft in der Mitte spitz zu, das Heck endet an einer Abrisskante."""
    return z+max(0, -1.72-z)*.53*f*f-max(0, z-1.83)*.31*f*f


def section(z, s, edge):
    w, h, _, _ = at(z)
    dz = abs(z)-1.31
    arch = abs(dz) <= .382001
    y = .342 + sqrt(max(0, .382**2-dz**2)) if arch else (
        .195+.33*max(0,z-1.69))
    recess = .058*max(0, 1-abs(z-.17)/1.06)
    panel = [(w-.017, y), (w-.004, mix(y, h, .11)),
             (w-.017-recess, mix(y, h, .37)), (w-.002, mix(y, h, .76)),
             (w, mix(y, h, .91)), (w-.036, h-.009), (w-.105, h+.002)]
    if edge and abs(dz) < .461:
        # Den Kotflügel auch jenseits der Tangente sanft auslaufen lassen.
        blend = min(1,(.461-abs(dz))/.079)
        y = max(.342,y)
        lip = [(w-.013,y),(w-.002,mix(y,h,.115)),(w,mix(y,h,.28)),
               (w-.002,mix(y,h,.69)),(w-.009,mix(y,h,.89)),
               (w-.036,h-.009), (w-.105,h+.002)]
        panel = [lerp(a,b,blend) for a,b in zip(panel,lip)]
    return [(s*x, fy, bend(z)) for x, fy in panel]


def deck(z, s, u):
    """Haube mit zwei erhabenen Längsfalzen und versetzter Aussenkante."""
    w, h, base, centre = at(z)
    f = (w-.105)*u/w
    y = sample([(0, centre), (.37, centre-.005), (.5, base+.003),
                (.515, base+.013), (.535, base+.012), (.701, mix(base,h,.39)),
                (.912, h), (1, h+.002)], u)
    return (s*(w-.105)*u, y, bend(z, f))


def shell():
    cuts = set(p[0] for p in PROFILE)
    cuts.update((-.712, .635, -.945, -1.72, 1.83))
    for end, _ in SIDES:
        cuts.update(end*(1.31+.382*cos(t)) for t in steps(20, 0, pi))
        cuts.update(end*(1.31+d) for d in (-.461, -.417, .417, .461))
    cuts = sorted(cuts)
    for s, label in SIDES:
        n = (s, 0, 0)
        door = parts['door'+label]
        door.pivot = (s*.923, 0, -.712)
        for z0, z1 in zip(cuts, cuts[1:]):
            z = (z0+z1)*.5
            dest = door if -.712 < z < .635 else body
            a, b = [section(t, s, True) for t in (z0,z1)]
            dest.grid(PAINT, [a,b], n)
            if z < -.945:
                u = [0, .37, .5, .515, .535, .701, .912, 1]
                for p, q in zip(u, u[1:]):
                    mesh = hood if q<=.701 and z0>=-2.065 else body
                    mesh.grid(PAINT, [[deck(t, s, i) for i in (p,q)] for t in (z0,z1)], UP)
                body.grid(PAINT, [[section(t,s,True)[-1], deck(t,s,1)] for t in (z0,z1)], UP)
            if abs(abs(z)-1.31) < .383:
                # Die Innenkante folgt jedem Radlauf bis zur Unterseite.
                edge = [a[0], b[0]]
                trim.grid(DARK, [edge, [(s*.929,y-.013,k) for x,y,k in edge],
                                 [(s*.594,y-.015,k) for x,y,k in edge]], (0,-1,0))
            elif dest == door:
                door.grid(RECESS, [[a[0],b[0]], [(s*.741,.195,k) for k in (z0,z1)]])
            else:
                body.grid(RECESS, [[a[0],b[0]], [(0,.169,bend(k)) for k in (z0,z1)]])
        for end, _ in SIDES:
            axle = end*1.31
            trim.face(BLACK, [(s*.602,.147,axle-.39),(s*.602,.147,axle+.39)] +
                      [(s*.602,.345+.406*sin(t),axle+.406*cos(t)) for t in steps(14,0,pi)], n)
        # Abgesetzte Kanten der Frontklappe, Haubenfang und Kofferraum.
        line = [deck(-2.065,s,u) for u in (0,.08,.136,.37,.5,.515,.535,.568)]
        line.extend(deck(z,s,min(.701,.568+(2.065+z)*.34)) for z in cuts if -2.065 < z <= -.945)
        body.pipe(BLACK, line, .0035, 5)
        door_details(s,label,door)
        front_light(s,label)
    trim.box(BLACK, (0,.145,.014), (1.297,.058,3.86), .016)
    trim.box(BLACK, (0,.277,-1.421), (1.204,.234,1.10), .06)
    trim.box(GUN, (0,.401,-1.356), (1.057,.081,.863), .035)


def door_details(s,label,door):
    n = (s,0,0)
    for z in (-.712,.635):
        outer = section(z,s,True)
        inner = [(s*.748,y,k) for _,y,k in outer]
        door.grid(RECESS,[outer,inner],(0,0,z))
        door.pipe(BLACK, outer, .004, 5)
        trim.box(DARK,(s*.749,.417,z+(.044 if z>0 else -.044)),(.163,.48,.085),.012)
    sill = [section(z, s, True)[-1] for z in (-.712,-.38,-.22,.155,.483,.635)]
    door.grid(DARK,[sill,[(s*.738,y-.023,z) for _,y,z in sill]])
    door.face(DARK, [(s*.745,y-.015,z) for _,y,z in sill]+[(s*.745,.195,.635),(s*.745,.195,-.712)])
    door.pipe(GUN,[(s*.747,.558,-.57),(s*.731,.484,-.183),(s*.731,.488,.438)],.031,7)
    door.pipe(ALU, [(s*.744,.678,-.389),(s*.737,.678,-.274)], .012)
    door.box(RECESS,(s*.751,.666,-.327),(.038,.061,.19),.009)
    door.box(BLACK,(s*.941,.758,.483),(.008,.046,.165),.003)
    door.box(EDGE,(s*.946,.761,.483),(.007,.028,.14),.003)
    # Tricolore im ansteigenden Schweller. Die Streifen liegen auf der Tür.
    for j, col in enumerate((0xb71b27,0xeae9e8,0x138043)):
        door.grid(col, [[(s*x, y+height*k,z) for z,x,y,height in
                         [(-.644,.925,.241,.003),(-.264,.925,.267,.011),
                          (.185,.928,.299,.017),(.568,.945,.34,.021)]]
                        for k in (j,j+1)], n)
    trim.box(DARK,(s*.817,.16,0),(.221,.074,1.79),.02)
    lip = [(.929,.11,-.92),(.964,.134,.378),(.985,.236,.889),
           (.981,.322,.906),(.943,.223,.527),(.904,.185,-.922)]
    body.sheet(RECESS,[(s*x,y,z) for x,y,z in lip],(-s*.135,0,0),n)
    # Tief in die hintere Flanke eingeschnittene Kühlluftführung.
    aperture = [(s*x,y,z) for x,y,z in [(.954,.269,.638),(.955,.464,.639),
                                         (.987,.39,.844),(.977,.271,.75)]]
    trim.face(BLACK,aperture,n)
    outer = [(s*x,y,z) for x,y,z in [(.949,.216,.638),(.95,.523,.638),
                                      (1.005,.383,.913),(.997,.233,.783)]]
    body.grid(RECESS,[aperture,outer],n)
    body.face(EDGE,[outer[0],outer[3],aperture[3],aperture[0]],n)
    trim.pipe(BLACK,aperture,.004,5,True)
    for t in (.25,.44,.63,.82):
        trim.pipe(RUBBER,[lerp(aperture[0],aperture[1],t),lerp(aperture[3],aperture[2],t)],.003,4)
    body.sheet(PAINT,[outer[1],outer[2],outer[3],(s*.972,.222,.887),
                      (s*.979,.395,.92)],(-s*.057,0,0),n)
    mirror = parts['mirror'+label]
    mirror.pivot = (s*.85,.75,-.508)
    mirror.pipe(BLACK,[(s*.859,.715,-.506),(s*.908,.833,-.513),
                     (s*.984,.856,-.498)],[.04,.031,.028],6)
    loops = [[(s*(.979+x*k),.868+y*k,z) for x,y in
              [(-.105,.016),(-.088,.049),(-.048,.06),(.074,.056),(.109,.022),
               (.098,-.023),(.076,-.039),(-.071,-.04)]] for k,z in
             [(.47,-.585),(.94,-.548),(1,-.49),(.94,-.461)]]
    mirror.loft(PAINT,loops)
    mirror.pipe(DARK,loops[-1],.006,4,True)
    mirror.face(0xa3b9cb,[(x,y,z+.003) for x,y,z in loops[-1]], REAR)


def front_light(s, label):
    lamp = parts['head'+label]
    def panel(t,u,dh=0):
        z = mix(-2.071+.326*t, sample([(0,-2.191),(.51,-2.158),(.78,-2.061),(1,-1.745)],t),u)
        x,y,k = deck(z,s,mix(.557+.073*u, .987, t))
        return (x,y+.005+dh,k-.004)
    line = [panel(t,u) for u in (0,1) for t in (steps(12) if not u else steps(12,1,0)[1:])]
    body.pipe(BLACK,line,.0055,5,True)
    body.grid(0x242936,[[panel(t,u) for u in (0,.5,1)] for t in steps(12)], UP)
    outline = line + [line[0]]
    body.grid(GUN,[outline,[(x,y-.027,z+.007) for x,y,z in outline]])
    # Zwei Y-Lichtleiter je Leuchte über einer dunkel gerahmten Linse.
    for j in (0,.368):
        node = panel(j+.167,.669,.006)
        lamp.pipe(LED,[panel(j+.083,.14,.006),node,panel(j+.391,.12,.006)],.0095,6)
        lamp.pipe(LED,[node,panel(j+.154,.924,.006)],.009,6)
    lamp.pipe(LED,[panel(t,.926,.005) for t in steps(12,.026,.927)],.0055,5)
    parts['signal'+label].pipe(0xff9f12,[panel(t,.06,.009) for t in steps(6,.43,.951)],.009,5)
    trim.pipe(0xe4e7ef,[(s*.957,.418,-1.786),(s*.967,.44,-1.709)],.009,4)


def bumper():
    # Der obere Stossfänger zieht sich über drei separate Lufteinlässe.
    for s,label in SIDES:
        n = (s,0,0)
        top = [deck(-2.20,s,u) for u in (0,.37,.5,.515,.535,.701,.912,1)]
        def row(points):
            return [(s*x,y,z) for x,y,z in points]
        mid = row([(0,.391,-2.228),(.29,.398,-2.209),(.396,.408,-2.192),
                   (.411,.41,-2.189),(.427,.411,-2.187),(.555,.431,-2.15),
                   (.728,.45,-2.067),(.8,.448,-2.014)])
        nose.grid(PAINT,[top,mid],FRONT)
        nose.grid(RECESS,[mid,[(x,y-.022,z+.015) for x,y,z in mid]],FRONT)
        arc = section(-2.20,s,True)
        nose.grid(PAINT,[[top[-1],mid[-1]], [arc[-1], arc[3]]],FRONT)
        nose.face(PAINT,[arc[3],arc[4],arc[5],arc[6]],FRONT)
        # Schwarze Grills sitzen hinter einem echten, seitlich geöffneten Rahmen.
        outline = row([(0,.39,-2.185),(.379,.397,-2.155),(.471,.16,-2.147),
                       (.306,.156,-2.182),(.222,.224,-2.201),(0,.224,-2.208)])
        wall = [(x*.95,y,z+.136) for x,y,z in outline]
        nose.face(BLACK,wall,FRONT)
        nose.grid(DARK,[outline,wall])
        nose.grid(BLACK,[mid[:3],[outline[0],lerp(*outline[:2],.76),outline[1]]])
        for j in range(4):
            nose.box(DARK,(s*.195,.242+.036*j,-2.073),(.389,.01,.031))
        channel = row([(.382,.392,-2.161),(.705,.433,-2.058),
                       (.833,.2,-2.07),(.777,.15,-2.109),(.524,.126,-2.174)])
        wall = [(x*.941,y,z+.16) for x,y,z in channel]
        nose.grid(DARK,[channel+[channel[0]],wall+[wall[0]]])
        nose.face(BLACK,wall,FRONT)
        nose.grid(RECESS,[[channel[0],lerp(channel[0],channel[1],.55),channel[1]],
                           [mid[2],mid[5],mid[6]]])
        nose.face(BLACK,[outline[1],outline[2],channel[4],channel[0]],FRONT)
        nose.sheet(GUN,row([(.361,.381,-2.179),(.408,.389,-2.178),(.571,.131,-2.184),
                    (.509,.118,-2.189)]),(0,0,.121),FRONT)
        for j in range(3):
            nose.box(DARK,(s*.58,.209+.052*j,-1.974),(.242,.008,.035))
        nose.face(PAINT,[channel[1],mid[6],mid[7],arc[3],arc[2],arc[1],arc[0],
                         channel[3],channel[2]],(s,0,-1))
        # Splitter mit seitlichen Leitflächen und hochgezogenem Mittelsteg.
        blade = row([(0,.111,-2.27),(.366,.111,-2.234),(.571,.111,-2.211),
                     (.809,.126,-2.137),(.918,.125,-2.003),(.951,.143,-1.728)])
        inner = row([(0,.109,-1.791),(.35,.109,-1.799),(.568,.106,-1.803),
                     (.718,.112,-1.823),(.803,.125,-1.81),(.852,.143,-1.728)])
        nose.grid(DARK,[blade,inner],UP)
        nose.grid(BLACK,[blade,[(x,y-.023,z+.006) for x,y,z in blade]],FRONT)
        nose.pipe(GUN,blade,.006,4)
        nose.sheet(DARK,row([(0,.216,-2.236),(.235,.215,-2.224),(.327,.135,-2.237),
                            (.395,.108,-2.225),(.284,.111,-2.221),(.199,.182,-2.22),
                            (0,.182,-2.23)]),(0,0,.196),FRONT)
        nose.sheet(DARK,[blade[2],blade[3],blade[4],blade[5],arc[0],
                         channel[2],channel[3],channel[4]],(0,0,.037),n)
        trim.face(BLACK,[arc[0],blade[-1],(s*.92,.19,-1.691),(s*.92,.368,-1.71)],n)
    nose.box(BLACK,(0,.306,-2.196),(.357,.118,.047),.008)


def cockpit():
    # Die Frontscheibe und die dünne Dachhaut nutzen dieselbe gewölbte Abschlusslinie.
    windshield, glass = parts['windshield'], parts['glass']
    screen = parts['frameGlass']
    def roof(t,u):
        width = sample([(0,.624),(.28,.64),(.74,.646),(1,.627)],t)
        height = sample([(0,1.19),(.22,1.223),(.49,1.235),(.76,1.228),(1,1.193)],t)
        return (u*width,height-.038*u*u-.013*u**8,mix(-.161,.65,t)+(.093-.155*t)*u*u)
    def pane(t,u):
        base = (u*.845,.769+.001*u*u,-.955+.225*u*u)
        x,y,z = lerp(base,roof(0,u),t)
        return (x,y+.044*sin(pi*t),z-.022*sin(pi*t))
    us = steps(16,-1,1)
    ts = steps(8)
    windshield.grid(0x35495a, [[pane(t,u) for u in us] for t in ts], (0,1,-1))
    body.grid(PAINT,[[roof(t,u) for u in us] for t in ts],UP)
    screen.pipe(DARK,[pane(0,u) for u in us],.019,6)
    screen.pipe(BLACK,[pane(.026,u) for u in us],.012,5)
    screen.pipe(BLACK,[(x,y-.006,z) for x,y,z in (pane(1,u) for u in us)],.011,6)
    body.pipe(PAINT,[roof(0,u) for u in us],.009,6)
    body.pipe(PAINT,[roof(1,u) for u in us],.015,6)
    for s,label in SIDES:
        side = (s,0,0)
        window = parts['window'+label]
        door = parts['door'+label]
        belt = [section(k,s,True)[-1] for k in (-.712,-.38,-.22,.155,.483,.635)]
        body.face(PAINT,[section(t,s,True)[-1] for t in (-.945,-.712)]+[pane(0,s)],UP)
        body.face(PAINT,[section(-.945,s,True)[-1],pane(0,s),deck(-.945,s,1)],UP)
        hood.grid(PAINT,[[deck(-.945,s,u) for u in steps(8)],
                          [pane(0,s*u) for u in steps(8)]],UP)
        pillar = [pane(t,s) for t in ts]+[roof(t,s) for t in ts[1:]]
        screen.pipe(BLACK,[(x,y-.016,k) for x,y,k in pillar],.032,7)
        body.pipe(PAINT,[(x+s*.008,y,k) for x,y,k in pillar],.027,8)
        # Getöntes rahmenloses Glas folgt beim Öffnen dem Türblatt.
        cap = pillar[:12]+[(s*.655,1.163,.389),(s*.663,1.123,.477),
                           (s*.745,.977,.579),(s*.852,.86,.634)]
        def arch(t):
            return tuple(sample([(i/(len(cap)-1),p[j]) for i,p in enumerate(cap)],t) for j in range(3))
        def sill(t):
            return tuple(sample([(i/(len(belt)-1),p[j]) for i,p in enumerate(belt)],t) for j in range(3))
        def window_at(t,k):
            x,y,z = lerp(arch(t),sill(t),k)
            return (x+s*.016*sin(pi*k)*sin(pi*t),y,z)
        window.grid(0x35495a,[[window_at(t,k) for t in steps(15)] for k in steps(3)],side)
        door.pipe(BLACK, cap, .011, 6)
        door.pipe(BLACK, belt, .013, 5)
        door.pipe(DARK,[window_at(.244,k) for k in steps(4)],.011,6)
        # Transparente Flanke hinter der schrägen B-Säule und tiefe obere Luftführung.
        body.pipe(PAINT,cap[-5:],.029,7)
        frame = [(s*.641,1.15,.408),(s*.639,1.157,.604),(s*.738,1.006,1.176),
                 (s*.808,.933,1.34),(s*.846,.848,.64)]
        trim.face(BLACK,frame,side)
        body.grid(PAINT,[[roof(.61,s),roof(.81,s),roof(1,s)],
                         [frame[0],(s*.638,1.152,.513),frame[1]]],side)
        glass.face(0x35495a,[cap[-5],cap[-1],frame[2],frame[1]],side)
        body.pipe(PAINT,frame[1:4],[.047,.05,.038],7)
        trim.pipe(GUN,[frame[4],frame[3]],.013,5)
        trim.pipe(BLACK,[pane(.044,s*u) for u in steps(7,.04,.84)],.008,5)
        trim.pipe(DARK,[pane(.01,s*.156),pane(.044,s*.633)],.009,5)
    body.grid(RECESS, [[roof(1,u) for u in us],[(u*.621,.93,.749) for u in us]], REAR)
    glass.grid(0x35495a,[[(s*.618,1.149,.53) for s in (-1,1)],
                          [(s*.641,.821,.589) for s in (-1,1)]],REAR)


def cabin():
    m, steering = parts['interior'], parts['steering']
    m.box(BLACK, (0,.155,0), (1.56,.036,1.548))
    m.box(DARK, (0,.423,.631), (1.555,.614,.099), .028)
    m.box(DARK, (0,.538,-.712), (1.537,.273,.416), .054)
    m.box(GUN, (0,.663,-.795), (1.597,.088,.253), .032)
    m.box(BLACK, (-.389,.695,-.563), (.431,.121,.264), .047)
    m.box(0x172530, (-.389,.649,-.424), (.354,.128,.015), .006)
    m.box(GUN,(0,.328,-.143),(.206,.279,.963),.044)
    m.box(0x1e2f35,(0,.52,-.433),(.217,.244,.068),.019)
    m.box(RED,(0,.488,-.256),(.07,.029,.069),.005)
    for s,label in SIDES:
        x = s*.389
        for j in range(3):
            m.box(ALU,(s*(.031+.042*j),.614,-.392),(.026,.021,.015),.005)
        m.box(DARK,(x,.235,.006),(.47,.101,.512),.036)
        m.box(GUN,(x,.275,.023),(.357,.041,.445),.019)
        m.box(RUBBER,(x,.623,.302),(.439,.715,.116),.051,Matrix.Rotation(.22,3,'X'))
        m.box(DARK,(x,.957,.381),(.273,.216,.11),.045)
        for side in (-1,1):
            line=[(x+side*w,y,z) for w,y,z in
                  [(.21,.331,-.192),(.192,.337,.108),(.18,.492,.167),
                   (.194,.689,.195),(.177,.779,.212),(.113,1.001,.328)]]
            m.pipe(DARK,line,[.039,.067,.072,.077,.066,.047],7)
            m.pipe(0xab561c,[(u-side*.021,y,z-.055) for u,y,z in line],.005,5)
        for j in range(5):
            m.box(GUN,(x,.402+.069*j,.185+.015*j),(.283,.053,.046),.014)
    steering.pivot = (-.389,.605,-.325)
    x,y,z=steering.pivot
    ring = [(x+.157*cos(a),y+max(-.142,.157*sin(a)),z) for a in steps(31,0,tau*31/32)]
    steering.pipe(BLACK,ring,.018,7,True)
    steering.box(DARK,(x,y,z),(.154,.112,.075),.025)
    steering.box(ORANGE,(x,y+.157,z),(.009,.036,.036),.003)
    for s,label in SIDES:
        steering.pipe(GUN,[(x+s*.139,y,z),(x,y-.032,z),(x+s*.03,y-.142,z)],.017,6)
        m.pipe(ALU,[(x+s*.119,y-.038,z-.049),(x+s*.119,y+.078,z-.072)],.013,5)
    m.pipe(BLACK,[(x,y,z),(x,y-.03,z-.194)],.039,9)


def back():
    # Trapezförmige Motorabdeckung. Die Zylinderbänke bleiben unter den Lamellen sichtbar.
    engine = parts['engine']
    engine.box(BLACK,(0,.594,1.317),(1.342,.395,1.255),.042)
    engine.box(GUN,(0,.803,1.318),(.273,.099,.826),.028)
    sections = [(.63,.622,1.185),(.769,.618,1.127),(1.22,.582,.997),
                (1.47,.572,.947),(1.74,.568,.921),(1.923,.553,.903),(2.212,.487,.842)]
    for s,label in SIDES:
        side = (s,0,0)
        def cover(z):
            w,y = [sample([(r[0],r[i]) for r in sections],z) for i in (1,2)]
            return (s*w,y,bend(z,w))
        cuts = [.635,.769,.84,1.145,1.22,1.36,1.47,1.62,1.74,1.88,1.923,2.095,2.212]
        body.grid(PAINT,[[cover(z),lerp(cover(z),section(z,s,True)[-1],.45),
                          section(z,s,True)[-1]] for z in cuts],UP)
        body.pipe(RECESS,[cover(z) for z in cuts],.012,5)
        trim.pipe(DARK,[(s*.409,.848,.774),(s*.409,.847,1.881)],.037,7)
        for i in range(5):
            z=.984+.155*i
            engine.pipe(ALU,[(s*.041,.858,z),(s*.22,.886,z),(s*.366,.804,z)],.043,7)
        for i in range(6):
            z=1.357+.065*i
            trim.box(DARK,(s*.717,.948-.034*(z-1.35),z),(.199,.021,.038),.009)
    parts['glass'].grid(0x35495a, [[(s*w,y-.012,z) for s in (-1,1)] for z,w,y in sections[:-1]],UP)
    for z in (.756,.928,1.114,1.302,1.5,1.71):
        y = sample([(r[0],r[2]) for r in sections],z)
        trim.box(DARK,(0,y,z),(1.143,.037,.078),.01,Matrix.Rotation(.165,3,'X'))
    body.grid(PAINT, [[(s*w,y,bend(z,w)) for s in (-1,1)] for z,w,y in sections[-2:]],UP)
    # Profilierter Flügel auf zwei nach hinten verjüngten Konsolen.
    for s,label in SIDES:
        n = (s,0,0)
        body.sheet(DARK,[(s*.521,y,z) for y,z in
                   [(.906,1.67),(.924,1.883),(1.118,2.031),(1.118,1.903)]],(-s*.048,0,0),n)
        body.box(RECESS,(s*.496,.916,1.769),(.121,.047,.247),.018)
        body.sheet(DARK,[(s*.886,y,z) for y,z in
                   [(1.086,1.806),(1.124,1.762),(1.185,2.081),
                    (1.177,2.137),(1.082,2.129)]],(-s*.019,0,0),n)
        body.grid(DARK, [[(s*w,y+d,z-.095*w*w) for y,z in
                        [(1.118,1.858),(1.142,1.907),(1.151,2.114),(1.154,2.171),
                         (1.135,2.171),(1.1,1.97),(1.118,1.858)]]
                         for w,d in [(0,0),(.521,0),(.879,.012)]])
        # Weit nach aussen gezogene Heckleuchten und Y-Lichtleiter.
        tail = parts['tail'+label]
        def line(coords):
            return [(s*x,y,2.219-.145*x*x) for x,y in coords]
        zone = line([(.274,.784),(.762,.802),(.885,.743),(.761,.655),(.365,.659)])
        body.face(BLACK,zone,REAR)
        body.pipe(DARK,zone,.011,5,True)
        tail.pipe(RED,line([(.324,.766),(.535,.717),(.751,.766),(.829,.751)]),.013,6)
        tail.pipe(RED,line([(.535,.717),(.423,.684)]),.013,6)
        tail.pipe(RED,line([(.391,.678),(.746,.678),(.806,.718)]),.008,5)
        parts['signal'+label].pipe(0xff9911,line([(.653,.724),(.801,.724)]),.013,5)
        parts['reverse'].box(LED,(s*.239,.596,2.216),(.098,.027,.017),.005)
        edge = section(2.212,s,True)
        body.sheet(PAINT,[(0,.855,2.211),cover(2.212),edge[-1],edge[-2],
                   (s*.897,.736,2.064),(s*.762,.799,2.132),(0,.772,2.205)],(0,0,-.09),REAR)
        body.face(RECESS,[edge[3],edge[4],edge[5],(s*.897,.736,2.064)],n)
        rear.face(PAINT,edge[:4]+[(s*.861,.645,2.112),(s*.769,.463,2.137),
                       (s*.663,.392,2.159),(s*.798,.319,2.126)],n)
        rear.sheet(PAINT,[(s*x,y,z) for x,y,z in [(.375,.652,2.189),(.876,.661,2.103),
                   (.844,.579,2.122),(.572,.539,2.181),(.534,.429,2.186),
                   (.322,.429,2.199)]],(0,0,-.058),REAR)
        rear.sheet(RECESS,[(s*x,y,z) for x,y,z in [(.585,.516,2.162),(.844,.571,2.109),
                   (.802,.35,2.162),(.695,.294,2.168)]],(0,0,-.057),REAR)
        # Zwei hochliegende Endrohre mit gerolltem Edelstahlrand.
        def circle(z,r):
            return [(s*.441+r*cos(t),.548+r*sin(t),z) for t in steps(18,0,tau)]
        rear.grid(ALU,[circle(2.119,.112),circle(2.233,.104),circle(2.242,.095)])
        rear.grid(DARK,[circle(2.242,.095),circle(2.226,.087),circle(2.125,.087)])
        rear.face(BLACK,circle(2.13,.087),REAR)
        rear.box(0x97121b,(s*.707,.394,2.17),(.139,.031,.009),.004)
        for x in (.113,.281,.463,.637):
            rear.sheet(DARK,[(s*x,y,z) for y,z in
                       [(.113,1.713),(.29,2.201),(.154,2.237),(.091,1.826)]],(-s*.023,0,0),n)
    trim.box(BLACK,(0,.506,2.038),(1.699,.583,.092),.035)
    body.box(DARK,(0,.71,2.176),(.79,.144,.047),.018)
    parts['tailCentre'].box(RED,(0,.826,2.223),(.326,.021,.014),.005)
    rear.box(BLACK,(0,.409,2.195),(.508,.131,.055),.014)
    rear.box(DARK,(0,.312,2.092),(1.319,.05,.16),.021)
    for x in steps(24,-.687,.687):
        rear.box(GUN,(x,.457,2.1),(.009,.341,.024))
    for y in steps(6,.321,.615):
        rear.box(DARK,(0,y,2.107),(1.45,.012,.035))
    rear.grid(DARK,[[(s*w,y,z) for s in (-1,1)] for y,z,w in
                    [(.105,1.671,.827),(.158,1.922,.818),(.274,2.189,.691)]])


def wheels():
    wheel,brake = Mesh(),Mesh()
    def lathe(points, count=36, y=0, z=0):
        def ring(x,r):
            return [(x,r*cos(t)+y,r*sin(t)+z) for t in steps(count,0,tau)]
        for (x,r,col),(u,v,_) in zip(points,points[1:]):
            wheel.grid(col,[ring(x,r),ring(u,v)],flip=True)
    # Gummiflanke, Rillen und ein flaches Felgenhorn.
    profile=[(-.114,.267,RUBBER),(-.133,.314,RUBBER),(-.111,.34,RUBBER)]
    for x in (-.072,0,.072):
        profile.extend([(x-.006,.342,BLACK),(x,.334,BLACK),(x+.006,.342,RUBBER)])
    profile += [(.103,.342,RUBBER),(.124,.331,RUBBER),(.134,.306,RUBBER),
                (.132,.285,RUBBER),(.126,.273,BLACK),(.116,.264,DARK),(-.114,.267,DARK)]
    lathe(profile,40)
    alloy = 0x151722
    lathe([(-.11,.255,DARK),(.124,.272,alloy),(.13,.264,GUN),(.124,.254,alloy),
           (.114,.248,alloy),(.094,.243,DARK),(-.11,.242,DARK),(-.11,.255,DARK)],40)
    lathe([(-.011,.02,GUN),(-.011,.198,ALU),(.02,.198,0x61626a),(.02,.124,GUN),
           (.054,.096,GUN),(.058,.025,DARK)],28)
    # Durchbrochene Y-Speichen mit gefrästen Kanten.
    for i in range(5):
        angle = tau*i/5+.05
        for k in (-1,1):
            rows=[]
            for x,r,w,a in [(.072,.048,.57,.28),(.095,.109,.189,.12),
                           (.118,.155,.101,.147),(.125,.215,.063,.25),(.121,.261,.105,.336)]:
                rows.append([(x+dx,r*cos(angle+k*a+dt),r*sin(angle+k*a+dt)) for dx,dt in
                             [(-.037,-w),(-.003,-w),(0,-.71*w),(0,.71*w),(-.003,w),(-.037,w),(-.037,-w)]])
            wheel.grid(alloy,rows)
        y,z = .056*cos(angle),.056*sin(angle)
        lathe([(.067,.019,BLACK),(.096,.019,GUN),(.096,.012,SILVER),(.099,.01,ALU),
               (.099,0,ALU)],6,y,z)
    lathe([(.021,.077,DARK),(.082,.078,alloy),(.091,.069,GUN),(.091,.041,DARK),
           (.098,.037,GUN),(.1,.029,alloy),(.1,0,DARK)],24)
    for i in range(24):
        for r in (.153,.181):
            a = tau*i/24+r*4
            wheel.face(DARK,[(.021,r*cos(a)+.004*cos(t),r*sin(a)+.004*sin(t))
                             for t in steps(5,0,tau)],(1,0,0))
    # Der Festsattel lenkt mit, dreht sich aber nicht mit der Nabe.
    brake.grid(ORANGE,[[(x,r*sin(t),r*cos(t)) for x,r in
                       [(-.037,.173),(-.01,.224),(.039,.221),(.067,.196),
                        (.064,.152),(.056,.137),(.035,.136),(.026,.186)]]
                       for t in steps(8,-.61,.61)])
    for y in (-.064,0,.064):
        brake.box(ORANGE,(.066,y,.171-.352*abs(y)),(.016,.054,.063),.006)
    return wheel,brake


def distant():
    """Ein gemeinsames Netz für die Fernansicht, ein zweites für das Bremslicht."""
    m = parts['distant']
    cuts = [-2.20,-1.91,-1.46,-.945,-.38,.155,.635,1.145,1.62,2.095,2.212]
    for s,label in SIDES:
        n = (s,0,0)
        rows = []
        for z in cuts:
            w,h,_,y = at(z)
            rows.append([(s*(w-.025),.142,bend(z)),(s*w,h-.078,bend(z)),
                         (s*(w-.105),h,bend(z)),(0,y,z)])
        m.grid(PAINT,rows,n)
        for row in (rows[0],rows[-1]):
            m.face(RECESS,row+[(0,.142,row[-1][2])])
        a,b,c,d = [(s*x,y,z) for x,y,z in
                   [(.85,.743,-.91),(.617,1.18,-.103),(.632,1.194,.629),(.847,.93,1.385)]]
        m.face(DARK,[a,b,c,d],n)
        m.pipe(PAINT,[a,b,c,d],.031,4)
        for p,q,mat in [(a,b,DARK),(b,c,PAINT),(c,d,RECESS)]:
            m.face(mat,[p,q,(0,q[1]+.031,q[2]),(0,p[1]+.031,p[2])],UP)
        for end,_ in SIDES:
            m.pipe(RUBBER,[(s*x,.342,end*1.31) for x in (.701,.985)],.342,12)
            m.pipe(GUN,[(s*x,.342,end*1.31) for x in (.984,.988)],.244,10)
        m.box(DARK,(s*.983,.869,-.5),(.205,.089,.113))
        m.box(DARK,(s*.512,.983,1.915),(.048,.223,.152))
        m.box(0x951c1d,(s*.57,.737,2.204),(.483,.072,.076))
        m.box(0xafd3ed,(s*.69,.534,-2.061),(.229,.078,.082))
        parts['distantBrake'].box(RED,(s*.57,.735,2.244),(.47,.067,.011))
    m.box(DARK,(0,1.12,1.969),(1.76,.049,.261))
    m.box(BLACK,(0,.268,-2.152),(1.569,.248,.145))
    m.box(BLACK,(0,.434,2.123),(1.593,.438,.168))
    m.box(SILVER,(0,.408,2.216),(.47,.1,.038))


def assemble():
    shell()
    bumper()
    cockpit()
    cabin()
    back()
    distant()
    root = bpy.data.objects.new('Huracan',None)
    root.empty_display_size=.1
    bpy.context.collection.objects.link(root)
    meshes = {}
    for key,part in parts.items():
        kind = 'Glas' if key in ('glass','windshield','windowLeft','windowRight') else (
               'Technik' if key in ('trim','steering','interior','frameGlass','engine') else 'Lack')
        meshes[part] = part.build_game('Huracan_'+key,root,kind)
    wheel,brake = wheels()
    meshes[wheel] = wheel.build_game('Teile_wheelhuracan',None,'Technik')
    meshes[brake] = brake.build_game('Teile_brakehuracan',None,'Technik')
    bpy.context.view_layer.update()
    print('Dreiecke der Spielvorlage',sum(len(ob.data.loop_triangles) for ob in meshes.values()),flush=True)
    bpy.ops.export_scene.gltf(filepath=str(OUT/'huracan.glb'), export_format='GLB',
                               export_animations=False, export_vertex_color='ACTIVE',
                               export_materials='EXPORT', export_texcoords=False, export_normals=True)
    # Nur in der .blend die vier Räder platzieren und die Scharniere verbinden.
    for part,ob in meshes.items():
        part.studio(ob)
    for key in ('distant','distantBrake'):
        bpy.data.objects.remove(meshes[parts[key]],do_unlink=True)
    for s,label in SIDES:
        door = meshes[parts['door'+label]]
        for key in ('window','mirror'):
            child = meshes[parts[key+label]]
            child.parent = door
            child.location -= door.location
        for end,axle in ((-1,'Vorne'),(1,'Hinten')):
            for template,name in ((wheel,'Rad'),(brake,'Bremse')):
                ob = meshes[template].copy()
                ob.name = name+' · '+axle+' '+label
                ob.location = xyz((s*.82,.342,end*1.31))
                ob.scale.x = s
                ob.parent = root
                bpy.context.collection.objects.link(ob)
    meshes[parts['steering']].rotation_euler.x = -.2
    for key in ('signalLeft','signalRight','reverse'):
        meshes[parts[key]].hide_render = meshes[parts[key]].hide_viewport = True
    for part in (wheel,brake):
        bpy.data.objects.remove(meshes[part],do_unlink=True)
    return root


def studio(root):
    col = bpy.data.collections.new('Studio · nur für Aufnahmen')
    scene.collection.children.link(col)
    def put():
        ob=bpy.context.object
        for c in list(ob.users_collection):
            c.objects.unlink(ob)
        col.objects.link(ob)
        return ob
    def aim(ob,target):
        ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()
    scene.world=bpy.data.worlds.new('Studiohimmel')
    scene.world.use_nodes=True
    sky=scene.world.node_tree.nodes['Background']
    sky.inputs['Color'].default_value=(.54,.64,.81,1)
    sky.inputs['Strength'].default_value=.48
    bpy.ops.mesh.primitive_plane_add(size=80)
    floor=put()
    floor.data.materials.append(material('Studio · Boden','b0aeae',.05,.38))
    wall = Part()
    wall.grid(floor.data.materials[0], [[(r*cos(t),r*sin(t),z) for t in steps(80,0,tau)]
              for r,z in [(9+3*sin(a),3-3*cos(a)) for a in steps(16,0,pi/2)]+[(12,14)]],flip=True)
    sweep = wall.build(None,'Studio · Hohlkehle')
    for c in list(sweep.users_collection):
        c.objects.unlink(sweep)
    col.objects.link(sweep)
    for x,y,z,w,h,power,tint in [
        (-4,3.2,4,5.8,2,610,(1,.97,.94)),(3.9,.1,4.3,6.2,1.5,520,(.87,.92,1)),
        (-2,-4.3,2.6,5.2,1.3,740,(.76,.87,1)),(2,5,2.1,3.1,2,268,(1,1,1)),
        (-4,-1,1.25,4,.47,129,(1,1,1)),(-.5,0,6.55,4.5,2,420,(1,1,1))]:
        bpy.ops.object.light_add(type='AREA',location=(x,y,z))
        ob = put()
        ob.data.shape='RECTANGLE'
        ob.data.energy=power
        ob.data.size=w
        ob.data.size_y=h
        ob.data.color=tint
        aim(ob,(0,0,.52))
    bpy.ops.object.camera_add()
    cam=put()
    scene.camera=cam
    scene.render.engine='CYCLES'
    draft='--draft' in sys.argv
    scene.cycles.samples=4 if draft else 10
    scene.cycles.max_bounces=5
    scene.cycles.use_denoising=True
    scene.render.resolution_percentage=52 if draft else 80
    scene.render.image_settings.file_format='PNG'
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.view_settings.exposure=-.79
    views = {'Front':((-4.95,8.2,1.38),(0,.26,.596),81,1860,1040),
             'Seite':((-11.5,0,1.32),(0,0,.57),75,1860,810),
             'Heck':((4.67,-7.8,2.61),(0,-.19,.625),74,1860,1050),
             'Einstieg':((-5.51,3.58,3.45),(-.234,.08,.62),50,1740,1020)}
    def setup(key):
        pos,target,lens,w,h = views[key]
        cam.location=pos
        aim(cam,target)
        cam.data.lens=lens
        scene.render.resolution_x=w
        scene.render.resolution_y=h
        scene.render.filepath='//Huracan-'+key+'.png'
    setup('Front')
    col.hide_viewport=True
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active=root
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active
                space.overlay.show_overlays=False
                space.clip_start=.01
                space.shading.color_type='MATERIAL'
                space.shading.show_cavity=True
                if screen.name=='Layout':
                    space.shading.type='MATERIAL'
                    space.shading.studio_light='studio.exr'
                    space.shading.studiolight_background_alpha=.39
                    space.shading.studiolight_background_blur=.97
                space.region_3d.view_rotation=Vector((-5.3,7.8,2.55)).to_track_quat('Z','Y')
                space.region_3d.view_location=(0,0,.625)
                space.region_3d.view_distance=6.32
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'Huracan.blend'),compress=True)
    for key in views:
        if '--preview' in sys.argv or key in sys.argv:
            setup(key)
            bpy.data.objects['Huracan_doorLeft'].rotation_euler.z=-1.065 if key=='Einstieg' else 0
            bpy.ops.render.render(write_still=True)


studio(assemble())

