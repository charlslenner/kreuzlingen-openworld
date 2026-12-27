"""Bad Egelsee, Blender 5.3. Nur im Speicher für die begehbare Fassung bearbeiten."""
import json
import math
import re
from pathlib import Path
import bpy
import numpy as np
from mathutils import Euler
from mathutils.bvhtree import BVHTree

work = Path('.tools/egelsee')
work.mkdir(parents=True, exist_ok=True)
streams = []
floors, obstacles = [], []
floor_names = {'Garderobenboden', 'Beckenumgang', 'Barfussbereich', 'Podestbelag', 'Foyerbelag',
               'Windfangbelag', 'Ruhepodest', 'Laufgang', 'Schulzugang', 'Garderobensockel', 'Theorieboden'}
# Die generische Stadt bleibt bestehen. Keine Strassen, Kulissenhäuser,
# Velos, Bäume, Kameras oder Leuchten der Kamerafahrt übernehmen.
wings = {'01': 'Sport', '02': 'Familie', '03': 'Sport', '04': 'Hof'}
moving = {'Schiebeflügel', 'Kontrastmarkierung', 'Türrahmen', 'Gerätezugang',
          'Drücker', 'Rettungstür', 'Türschlitz', 'Nebentür', 'Schulportal'}
replace = {'Treppenwange', 'Treppenlauf', 'Handlauf', 'Nordpodest', 'Theorieunterbau',
           'Innenfenster', 'Kammer', 'Umgang', 'Glas', 'Griff', 'Portalrahmen'}
# Schrauben, einzelne Roststäbe und Zellverbinder verschwinden schon
# bei kurzer Distanz im Pixelraster. Die Umlaufrinne bleibt durchgehend.
omit = {'Verschraubung', 'Rost', 'Rinnenrost', 'Kontaktfinger', 'Auflager', 'Sohlenfugen', 'Stirnfugen',
        'Lüfterabdeckung', 'Wandanker', 'Schloss', 'Fachstege', 'Treibarbeit'}
detail = {'Startanlage', 'Photovoltaik und Rückkühler', 'Akustikdecke',
          'Regeneration · Holzliegen und Garten', 'Kleinkindbereich', 'Erlebnisbecken'}
shell = {'Titanzink und Attika', 'Bekleidung und Öffnungen', 'Hallentragwerk und Glas',
         'Stehfalz und Akustikdecke', 'Eingangshof · Titanzink und Platz',
         'Hof und Verbindungspavillon', 'Röhrenrutsche und Wendeltreppe',
         'Ruheraum, Schulzugang und Duschen'}
cos, sin = math.cos(math.pi/18), math.sin(math.pi/18)


def write(group, name, paint, xyz, indices, color=None):
    if color is None:
        color = list(bpy.data.materials[paint].diffuse_color[:3])
        if group.startswith(('Innen', 'Aussen', 'Fein')):
            obstacles.append((xyz, indices))
    streams.append([group, name, paint, color, len(xyz), indices.size])
    out.write(xyz.astype('<f4').tobytes())
    out.write(indices.astype('<u4').tobytes())


def bake_floors():
    # Kurze Sichtstrahlen zu Wänden, Stützen und Möbeln. Der weiche
    # Kontakt bleibt als Punktfarbe im GLB und kostet kein Schattenbild.
    vertices, indices = [], []
    for xyz, tri in obstacles:
        indices.extend((tri+len(vertices)).tolist())
        vertices.extend(xyz.tolist())
    tree = BVHTree.FromPolygons(vertices, indices, all_triangles=True)
    directions = [(math.sin(t), .45+(i%2)*.68, math.cos(t))
                  for i, t in enumerate(np.arange(12)*math.pi/6)]

    def visibility(p):
        origin = (p[0], p[1]+.038, p[2])
        distances = (tree.ray_cast(origin, direction, 1.18)[3] for direction in directions)
        return 1-.90*sum((1-d/1.18)**2 for d in distances if d is not None)/len(directions)

    for group, paint, corners in floors:
        start, end, _, side = corners
        nx = math.ceil(np.linalg.norm(end-start)/.44)
        nz = math.ceil(np.linalg.norm(side-start)/.44)
        v, u = np.mgrid[0:nz+1,0:nx+1]
        xyz = start + (u.ravel()/nx)[:,None]*(end-start) + (v.ravel()/nz)[:,None]*(side-start)
        j = (v*(nx+1)+u)[:-1,:-1].reshape(-1,1)
        tri = (j+np.array([0,1,nx+2,0,nx+2,nx+1])).reshape(-1,3)
        rgb = np.array(bpy.data.materials[paint].diffuse_color[:3])*255
        color = np.array([visibility(p) for p in xyz])[:,None]*rgb
        write(group, 'Belag', paint, xyz, tri, np.round(color).astype(int).tolist())


def export(ob, section, wing):
    name = re.sub(r'\.\d+$', '', ob.name)
    if name in omit or name in moving or ob.name in replace:
        return
    if ob.type == 'FONT':
        ob.data.extrude = 0
        ob.data.resolution_u = 3
        mesh = ob.to_mesh()
    else:
        mesh = ob.data
    points = np.empty((len(mesh.vertices), 3), dtype=np.float32)
    mesh.vertices.foreach_get('co', points.ravel())
    matrix = np.array(ob.matrix_world)
    xyz = (points @ matrix[:3, :3].T + matrix[:3, 3])[:, (0, 2, 1)]
    xyz[:, 2] *= -1
    # Die Stirnwand des Altbaus erhält unten einen Durchlass zur
    # Nebentür. Nur den betroffenen Wandblock im Sammelnetz entfernen.
    tri = np.empty((len(mesh.loop_triangles), 3), dtype=np.int32)
    mesh.loop_triangles.foreach_get('vertices', tri.ravel())
    if ob.name == 'Schalbeton':
        tri = tri[(tri < 8).all(1) | (tri >= 16).all(1)]
    if not len(tri):
        return
    assert len(mesh.materials) == 1, ob.name
    paint = mesh.materials[0].name
    if section == 'Weg':
        group = 'Weg'
    elif name in ('Spannseil', 'Bahntrenner', 'Trennschwimmer', 'Trennleine'):
        group = 'Leinen'
        # Auch die langen, geraden Seile müssen lokal unter der Figur
        # nachgeben können. Zwischenpunkte entlang der Beckenachse setzen.
        if name in ('Spannseil', 'Trennleine'):
            axis = np.array([cos, 0, -sin])
            along = xyz @ axis
            length = np.ptp(along)
            n = math.ceil(length/.25)
            sides = tri[np.ptp(along[tri], axis=1)>.1]
            for i in range(n):
                shift = (i*length-(along-along.min())*(n-1))/n
                write(group+wing, name, paint, xyz+shift[:,None]*axis, sides)
            return
    elif paint == 'Wasser':
        group = 'Wasser'
    elif paint == 'Glas':
        group = 'Glas'
    elif paint in ('Licht', 'Sp_Licht', 'Sp_Led', 'Sp_Not'):
        group = 'Licht'
    elif name in ('Schalbeton', 'Abdeckung', 'Rückwand', 'Westlicher Sockel', 'Dachhaut'):
        group = 'Aussen'
    elif name in ('Fichtenlamellen', 'Akustikleisten', 'Velobügel', 'Brettschichtträger',
                  'Staketengeländer', 'Handläufe', 'Unterwasserleuchten', 'Sprunggeländer') or section in detail:
        group = 'Fein'
    elif section in shell:
        group = 'Aussen'
    else:
        group = 'Innen'
    if name in floor_names:
        polygons = np.empty(len(tri), dtype=np.int32)
        mesh.loop_triangles.foreach_get('polygon_index', polygons)
        for face in mesh.polygons:
            corners = xyz[list(face.vertices)]
            if len(corners)==4 and np.allclose(corners[:,1], xyz[:,1].max(), atol=.001):
                floors.append(('Innen'+wing, paint, corners))
                tri = tri[polygons != face.index]
                polygons = polygons[polygons != face.index]
    # Frontal sichtbare Tafeln, Instrumente und Türen haben im Original
    # teilweise nur Millimeterabstand zur Wand. Im Spiel leicht absetzen.
    if ob.name in ('Leitsystem.002', 'Leitsystem.003', 'Info'):
        xyz[:, 2] += .012
    write(group+wing, name, paint, xyz, tri)
    if ob.type == 'FONT':
        ob.to_mesh_clear()


faces = np.array([(0,1,2), (0,2,3), (4,7,6), (4,6,5),
                  (0,4,5), (0,5,1), (1,5,6), (1,6,2),
                  (2,6,7), (2,7,3), (3,7,4), (3,4,0)])


def box(group, paint, x, z, u, v, y, top):
    xyz = np.array([(i, h(i) if callable(h) else h, j)
                    for h in (y, top) for i, j in ((x,z), (u,z), (u,v), (x,v))], dtype=float)
    if group.endswith('Familie'):
        X, Z = xyz[:, 0].copy(), xyz[:, 2].copy()
        xyz[:, 0] = -96/5.82 + cos*X + sin*Z
        xyz[:, 2] = 536/5.82 - sin*X + cos*Z
    write(group, 'Anschluss', paint, xyz, faces)


def sign(text, x, z, height, yaw, size, paint='Weiss'):
    data = bpy.data.curves.new('Beschriftung', 'FONT')
    data.body = text
    data.align_x = data.align_y = 'CENTER'
    data.size, data.resolution_u = size, 3
    ob = bpy.data.objects.new('Hinweis', data)
    bpy.context.scene.collection.objects.link(ob)
    data.materials.append(bpy.data.materials[paint])
    ob.location = (x, -z, height)
    ob.rotation_euler = Euler((math.pi/2, 0, yaw))
    bpy.context.view_layer.update()
    export(ob, 'Weg' if z < -30 else '', 'Sport')


def access():
    # Die ursprünglichen Blenden der beiden Geräteräume liegen auf
    # Vollkörpern. Nischen mit seitlichen Wänden und Sturz ausbilden.
    def sport(x,z,u,v,y,h,paint='Beton'):
        box('InnenSport', paint, x,z,u,v,y,h)
    for z,v,lo,hi in ((-3.3,.65,-1.42,-.17), (25.45,31.07,26.24,27.52)):
        sport(-9,z,-8.70,v,0,3.77)
        sport(-8.7,z,-3.15,z+.21,0,3.77)
        sport(-8.7,v-.21,-3.15,v,0,3.77)
        sport(-8.7,z+.21,-3.15,v-.21,2.50,3.77)
        sport(-3.36,z+.21,-3.15,lo,0,2.50)
        sport(-3.36,hi,-3.15,v-.21,0,2.50)
        sport(-3.36,lo,-3.15,hi,2.24,2.50)
        for level in (.44, 1.02, 1.60):
            sport(-8.72,z+.23,-8.14,v-.23,level,level+.055,'Eiche')
            for j in range(5):
                p=z+.37+.51*j
                sport(-8.59,p,-8.20,p+.38,level+.06,level+.19,'Sp_Wasser' if j%2 else 'Dunkelrot')
    for x,u,y in ((-13.56,-12.74,3.8),(-12.74,-11.40,6.08),(-11.40,-3.20,3.8)):
        box('GlasSport','Glas',x,25.55,u,25.58,y,6.58)
    # Die Standbildtreppe endet nur 45 cm vor der Rückwand. Den Lauf
    # etwas verkürzen und auf der Garderobenseite ein Podest öffnen.
    for i in range(21):
        z=-6.99-i*.27
        sport(-11.94,z-.27,-9.86,z,0,3.8*(21-i)/22,'Estrich')
        sport(-11.94,z-.026,-9.86,z,3.8*(21-i)/22,3.8*(21-i)/22+.004,'Alu')
    sport(-12.08,-14.1,-11.92,-6.94,-.05,4.7)
    sport(-9.88,-11.54,-9.72,-6.94,-.05,4.7)
    sport(-9.88,-14.05,-9.72,-11.54,2.66,4.7)
    sport(-12.08,-14.29,-9.72,-14,3.385,3.80)
    for x in (-12,-9.8):
        sport(x-.038,-14.04,x+.038,-6.94,4.70,4.78,'Anthrazit')
    # Rinnenstreifen anstelle von 2828 einzelnen Gitterstäben.
    for x,z,u,v in ((-.17,-.38,25.17,-.17),(-.17,33.17,25.17,33.38),
                    (-.38,-.17,-.17,33.17),(25.17,-.17,25.38,33.17)):
        sport(x,z,u,v,-.01,.005,'Sp_Sand')
    # Dampfbad und Nebenraum an der Sprungbucht.
    box('InnenHof','Rost',-29.99,62.66,-25.77,62.84,0,2.95)
    box('InnenHof','Rost',-25.77,62.66,-24.16,62.84,2.43,2.95)
    for x,u,y in ((1.65,2.17,0),(2.17,3.33,2.32),(3.33,13.8,0)):
        box('AussenFamilie','Beton',x,-18,u,-17.68,y,lambda t: 6.55-.072*t)
    for x,u,y in ((-3.12,-2.7,0),(-2.7,1.65,2.65),(1.65,2.17,0),(2.17,3.33,2.32),(3.33,3.48,0)):
        box('InnenFamilie','Fb Weisszement',x,-17.71,u,-17.12,y,3.04)
    # Wegweiser am Anfang des Zugangs und am Eingang.
    box('WegSport','Anthrazit',-33.1,-38.32,-32.98,-38.20,3.35,6.72)
    box('WegSport','Anthrazit',-33.13,-39.68,-32.96,-36.84,5.74,6.85)
    box('WegSport','Sp_Wasser',-33.14,-39.69,-32.95,-36.83,6.71,6.86)
    sign('Bad Egelsee',-33.15,-38.26,6.39,-math.pi/2,.38)
    sign('in 40 m rechts',-33.15,-38.26,5.99,-math.pi/2,.256)
    box('WegSport','Anthrazit',1.68,-35.52,4.36,-35.34,3.58,6.25)
    box('WegSport','Sp_Wasser',1.66,-35.54,4.38,-35.32,5.97,6.26)
    sign('Bad Egelsee',3.02,-35.531,5.47,math.pi,.365)
    sign('88a',3.02,-35.531,4.67,math.pi,.70)
    sign('Bad Egelsee',5.94,-6.39,6.98,math.pi/2,.68,'Anthrazit')
    sign('Garderoben',-11,-13.85,5.40,0,.31,'Anthrazit')
    sport(-11.83,-14.01,-9.96,-13.95,2.03,2.49,'Anthrazit')
    sign('Sportbad  >',-10.90,-13.936,2.25,0,.24)
    for x in (1,12):
        sport(x-.91,-3.24,x+.91,-3.19,2.34,2.59,'Anthrazit')
        sign('Sportbad',x,-3.253,2.46,math.pi,.227)
        sport(x-.91,-3.05,x+.91,-3.01,2.34,2.59,'Anthrazit')
        sign('Garderoben',x,-2.998,2.46,0,.185)
    sport(-13.1,36.09,-10.9,36.15,2.50,2.91,'Anthrazit')
    sign('Familienbad',-12,36.074,2.69,math.pi,.265)
    sign('Sportbad',-12,36.165,2.69,0,.265)
    sport(-8.95,-3.26,-4.04,-3.09,6.04,6.60,'Holz')
    sign('Sportbad',-6.50,-3.272,6.29,math.pi,.33,'Anthrazit')


with (work/'model.bin').open('wb') as out:
    for col in list(bpy.context.scene.collection.children):
        wing = wings.get(col.name[:2])
        for obj in col.objects:
            if (wing or obj.name == 'Velobügel') and obj.type in ('MESH','FONT'):
                export(obj, col.name.split('| ')[-1], wing or 'Sport')
    access()
    bake_floors()
assert sum(g.startswith('Wasser') for g,*_ in streams) == 3
(work/'streams.json').write_text(json.dumps(streams, ensure_ascii=False), encoding='utf8')
