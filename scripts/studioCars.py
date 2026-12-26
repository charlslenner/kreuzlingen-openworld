"""Lokale S6- und GT-Studien in die gemeinsame Fahrzeugdatei übernehmen.

Die Werkstattdateien bleiben unverändert. Beide schauen im Blender-Studio
nach -Y, links liegt bei +X. Im Spiel liegt der Ursprung zwischen den Achsen.
"""
from collections import defaultdict
from pathlib import Path
import bmesh
import bpy
from mathutils import Vector


def load(avant):
    path = ('S6_Avant/S6_Avant.blend' if avant else 'AMG_GT/AMG_GT_Black_Series.blend')
    with bpy.data.libraries.load(str(Path('.tools', path).resolve())) as (source, dest):
        dest.collections = [n for n in source.collections if n.startswith('S6 ' if avant else 'AMG GT ')]
    group, = dest.collections
    bpy.context.scene.collection.children.link(group)
    bpy.context.view_layer.update()
    return group


def prepare(group):
    # Die Werkstatt hat pro Karosserieteil eigene Lacke und dünne
    # Materialstärken. Im Spiel zeichnen die Bleche bereits beidseitig.
    objects = []
    for obj in group.all_objects:
        col = obj.users_collection[0].name
        name = ' '.join(obj.name.split())
        if obj.type not in ('MESH', 'CURVE') or not obj.active_material:
            continue
        if name.startswith(('Kontrollschild', 'Länderkennung', 'Zulassungsbezirk', 'Plakette',
                            'Zierplakette', 'EU', 'Heizleiter', 'Schulterlamellen', 'Scheuerleiste',
                            'Reifen /', 'Reibfläche', 'Kühlernetz', 'Wabengitter', 'Luftleitsteg',
                            'Heckgitter / Waben','Kühlluftauslass / Sieb')):
            continue
        if col.startswith(('Vorderrad', 'Hinterrad')):
            # Eine gemeinsame Radgeometrie je Auto. Die Drehung aus dem
            # Standbild und der Lenkeinschlag werden nicht übernommen.
            if not col.startswith('Vorderrad') or '·  R' in col:
                continue
            col = 'Rad'
        if obj.type=='CURVE':
            if obj.data.bevel_depth<.0018:
                continue
            obj.data.bevel_resolution=0
        obj.modifiers.clear()
        if obj.type=='MESH':
            count = len(obj.data.polygons)
            if count>32:
                decimate = obj.modifiers.new('Spiel', 'DECIMATE')
                budget = 650 if name.startswith(('Seitenwand', 'Motorhaube', 'Sportreifen')) else 290
                decimate.ratio = min(.42, max(.065, 18/count), budget/count)
        material = obj.active_material
        color = tuple(material.diffuse_color[:3])
        if material.name.startswith('Lack'):
            color = tuple(material.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value[:3])
        objects.append((obj, col[:2], name, color))
    return objects


def target(col, name, x, y, z, start, end):
    side = 'Left' if x<0 else 'Right'
    if col=='Ra':
        return 'brake' if name.startswith(('Festsattel', 'Bremssattel', 'Sattelsteg', 'Abdeckung am Bremssattel')) else 'wheel'
    if col=='01':
        if name.startswith(('Motorhaube','Kühlluftauslass','Gitterrahmen','Powerdom','Abluftschacht','Lamelle')):
            return 'hood'
        if name.startswith(('Seitenwand', 'Einstieg')) and start<z<end and y>.235:
            return 'door'+side
    if col=='02':
        if name in ('Frontscheibe', 'Windschutzscheibe'):
            return 'windshield'
        if name.startswith(('Vordertürglas','Türscheibe')):
            return 'window'+side
        if name=='Heckscheibe' or name.startswith(('Fondtürglas','Dreiecksfenster','Seitenglas')):
            return 'glass'
        if name.startswith(('Fensterrahmen','Seitenscheibe / Einfassung')) and start<z<end and y<1.055:
            return 'door'+side
        if name.startswith(('Brüstung','Schachtleiste','Untere Fensterleiste','Innenverkleidung',
                            'Türleiste','Türöffner','Armlehne')) and start<z<end:
            return 'door'+side
        if name.startswith(('Dachhimmel','Innenverkleidung','Trennwand')):
            return 'interior'
    if col=='03':
        if name.startswith(('Matrixlicht','Tagfahrlicht / Lichtleiter','Projektor','Lichtleiter','Linsenreflektor')):
            return 'head'+side
        if y<.55:
            return 'frontBumper'
    if col=='04':
        if name.startswith(('Heckleuchte / Segment','Rückleuchte / Segment','Rücklicht / Lichtleiter',
                            'Rücklicht / Umlenkung','Lichtkante','Lichtband')):
            return 'tailCentre' if abs(x)<.33 else 'tail'+side
        if name.startswith('Mittleres Bremslicht'):
            return 'tailCentre'
        if y<.55:
            return 'rearBumper'
    if col=='05':
        if name.startswith(('Aussenspiegel','Spiegelfuss','Spiegelarm','Spiegelglas','Gehäuserand')):
            return 'mirror'+side
        if name.startswith(('Griff','Tür','Komfortzugang','Dreiecksfenster','Schweller / Ansatz')) and start-.02<z<end+.02:
            return 'door'+side
    if col=='07':
        if name.startswith(('Sportlenkrad','Lenkrad','Airbag','Multifunktionstasten','Fahrprogramm','Wahlschalter')):
            return 'steering'
        if name.startswith(('Tür','Armlehne','Innenleiste')) and start<z<end:
            return 'door'+side
        return 'interior'
    if name.startswith('Dritte Bremsleuchte'):
        return 'tailCentre'
    return 'body'


def cut(mesh, start, end):
    # Quer über die ursprünglichen, durchgehenden Seitenwände und
    # Innenverkleidungen schneiden, damit beim Öffnen ein Durchgang bleibt.
    for normal, distance in [((0,0,1),start),((0,0,1),end),((0,1,0),.235)]:
        bmesh.ops.bisect_plane(mesh,geom=[*mesh.verts,*mesh.edges,*mesh.faces],
                               plane_co=Vector(normal)*distance,plane_no=normal,dist=.00002)


def door_edges(parts, mesh, start, end, avant):
    # Den Schnitt vom lackierten Blech zur Innenverkleidung schliessen.
    # Der zweite Falz liegt an der feststehenden B-Säule.
    for edge in mesh.edges:
        p,q = [v.co for v in edge.verts]
        at_end = abs(p.z-end)+abs(q.z-end)<.00005
        at_start = abs(p.z-start)+abs(q.z-start)<.00005
        if not (at_end or at_start) or min(p.y,q.y)<.2349:
            continue
        sign = 1 if p.x>0 else -1
        x = sign*(.795 if avant else .737)
        door = parts['doorRight' if sign>0 else 'doorLeft']
        door.face(0x34363c,p,q,(x,q.y,q.z),(x,p.y,p.z))
        dz = .003 if at_end else -.003
        parts['body'].face(0x1c1d22, (p.x,p.y,p.z+dz),(x,p.y,p.z+dz),
                           (x,q.y,q.z+dz),(q.x,q.y,q.z+dz))


def mirror_x(x):
    # Spiegel leicht anlegen. Die äussere Kante bleibt innerhalb der
    # auf dem Strassennetz geprüften Breite, auch im Fernmodell.
    return x if abs(x)<=.9 else (.9+(abs(x)-.9)*.70)*(1 if x>0 else -1)


def build_parts(Mesh, spec, cabin):
    avant = spec['model']=='avant'
    origin = .013 if avant else .005
    start, end = cabin['hingeZ'], .287 if avant else .923
    group = load(avant)
    objects = prepare(group)
    parts = defaultdict(Mesh)
    for s, label in [(-1,'Left'), (1,'Right')]:
        parts['door'+label].pivot = (s*cabin['hingeX'],0,start)
    parts['hood'].pivot = (0,.96,-.912) if avant else (0,.86,-.865)
    parts['frontBumper'].pivot = (0,.419,-2.548) if avant else (0,.219,-2.409)
    parts['rearBumper'].pivot = (0,.612,2.505) if avant else (0,.518,2.318)
    parts['steering'].pivot = (spec['seatX'],spec['seatY']+.315,spec['seatZ']-.42)
    deps = bpy.context.evaluated_depsgraph_get()
    for obj,col,name,color in objects:
        mesh = bmesh.new()
        model = obj.evaluated_get(deps)
        mesh.from_mesh(model.to_mesh())
        model.to_mesh_clear()
        if obj.type=='CURVE':
            mesh.normal_update()
            bmesh.ops.dissolve_limit(mesh,angle_limit=.215,verts=mesh.verts[:],edges=mesh.edges[:])
        if col=='Ra':
            mesh.transform(obj.matrix_local)
            # Die Studioreifen liegen unten flach auf. Die Spielfassung
            # rollt um die Achse und braucht einen runden Querschnitt.
            if name.startswith('Sportreifen'):
                scale = spec['tyreRadius']/max(-v.co.z for v in mesh.verts)
            else:
                scale = spec['tyreRadius']/(.3595 if avant else .350)
            for v in mesh.verts:
                x,y,z = v.co
                v.co = (x,z*scale,-y*scale)
        else:
            mesh.transform(obj.matrix_world)
            for v in mesh.verts:
                x,z,y = v.co
                if col=='05' and ('spiegel' in name.lower() or name.startswith('Gehäuserand')):
                    x = mirror_x(x)
                if name.startswith(('Fahrgastzelle / Boden','Bodenplatte','Unterboden','Teppich')):
                    y = .131+.095*y
                if col=='07' and name.startswith(('Sitz','Rücken','Seitenpolster','Oberschenkel','Torsoführung',
                                                  'Kopfpolster','Kopfstütze','Schulter','Gurt')):
                    y -= .136 if avant else .109
                v.co = (-x,y,z+origin)
            if name.startswith(('Seitenwand','Einstieg','Brüstung','Schachtleiste','Untere Fensterleiste',
                                'Fensterrahmen','Seitenscheibe / Einfassung','Schweller / Ansatz',
                                'Innenverkleidung','Türverkleidung','Türbrüstung','Innenleiste','Türfuge')):
                cut(mesh,start,end)
                if name.startswith(('Seitenwand','Einstieg','Brüstung')):
                    door_edges(parts,mesh,start,end,avant)
        bmesh.ops.triangulate(mesh, faces=[f for f in mesh.faces if len(f.verts)>4])
        for face in mesh.faces:
            x,y,z = face.calc_center_median()
            part = target(col,name,x,y,z,start,end)
            pts = [v.co for v in face.verts]
            if part=='steering':
                centre = Vector((-.418,.924,-.468) if avant else (-.38,.794,.049))
                pts = [Vector(parts[part].pivot)+(p-centre)*.88 for p in pts]
            parts[part].face(color,*pts)
            # Die äusseren Segmente der originalen Leuchten blinken.
            if (part.startswith('head') and abs(x)>.72 or part.startswith('tail') and abs(x)>.66):
                lamp = parts['signalLeft' if x<0 else 'signalRight']
                lamp.face(0xff9419,*[(a*1.004,b,c*1.002) for a,b,c in pts])
            if part.startswith('tail') and .44<abs(x)<.53:
                parts['reverse'].face(0xeaf5ff,*[(a,b,c+.004) for a,b,c in pts])
        mesh.free()
    # Profil, Lack und Flügel auch in der Ferne aus der Studie ableiten.
    # Nur die grossen Flächen und Leuchten bleiben, Glas wird undurchsichtig.
    far = parts['distant']
    exterior = []
    for obj,col,name,color in objects:
        if obj.type!='MESH' or col not in ('01','02','03','04','05','08'):
            continue
        if max(obj.dimensions)<.24 or name.startswith(('Innen','Radhausschale','Gepäck','Trenn','Boden','Unter','Armlehne')):
            continue
        if obj.modifiers:
            obj.modifiers[0].ratio = min(.065, max(.004, 18/len(obj.data.polygons)))
        if obj.active_material.name.startswith('Glas'):
            color = 0x344652
        exterior.append((obj,name,color))
    deps = bpy.context.evaluated_depsgraph_get()
    for obj,name,color in exterior:
        model = obj.evaluated_get(deps)
        mirror = 'spiegel' in name.lower() or name.startswith('Gehäuserand')
        coords = [(-mirror_x(p.x) if mirror else -p.x,p.z,p.y+origin)
                  for p in (model.matrix_world@v.co for v in model.data.vertices)]
        for face in model.data.polygons:
            pts = [coords[i] for i in face.vertices]
            far.face(color,*pts)
            if name.startswith(('Heckleuchte / Glas','Rückleuchte / Glas')):
                parts['distantBrake'].face(0xff3326,*[(a*1.003,b,c+.012) for a,b,c in pts])
    for side in (-1,1):
        x = spec['halfTrack']*side
        y = spec['tyreRadius']
        for end in (-1,1):
            z = spec['wheelbase']/2*end
            far.rod(0x18191e,(x-.122,y,z),(x+.122,y,z),y,16)
            far.rod(0xc5c8cd if avant else 0x424348,(x+side*.122,y,z),(x+side*.13,y,z),y*.76,12)
    bpy.context.scene.collection.children.unlink(group)
    return parts
