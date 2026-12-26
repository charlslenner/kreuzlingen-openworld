"""Die Blender-Studie für das gemeinsame Fahrzeugmodell aufbereiten."""
from collections import defaultdict
from pathlib import Path
import sys
import bpy
import bmesh

sys.path.insert(0,str(Path(__file__).resolve().parent))
import body
import deck
import fascia
import wheels
import interior


def motor(m):
    """Motorraum und Abschlussbleche bleiben bei verlorener Haube sichtbar."""
    black,steel,iron = 0x191c21,0x999fa7,0x474e55
    # Kühler und Träger hinter dem Verformungsweg der Front anordnen.
    m.box(black,0,.38,-1.26,1.246,.29,1.10,.04)
    m.box(iron,0,.5,-1.827,1.055,.37,.055,.023)
    m.box(black,0,.496,-1.86,.938,.288,.019,.009)
    for i in range(13):
        m.box(iron,0,.37+.021*i,-1.874,.91,.006,.013)
    m.box(iron,0,.57,-1.27,.58,.21,.734,.037)
    for s in (-1,1):
        m.box(iron,s*.591,.641,-1.27,.188,.124,1.12,.022)
        m.box(steel,s*.252,.68,-1.285,.149,.118,.61,.021)
        for i in range(4):
            z=-1.017-.144*i
            m.rod(steel,(0,.763,z),(s*.207,.684,z),.036,7)
            m.rod(black,(s*.239,.74,z),(s*.13,.752,-1.62),.008,5)
        m.box(black,s*.478,.629,-1.647,.247,.196,.264,.016)
        m.box(steel,s*.497,.736,-1.648,.155,.029,.047)
        m.rod(iron,(s*.55,.6,-1.258),(s*.55,.755,-1.258),.105,10)
    m.box(steel,0,.768,-1.273,.257,.078,.572,.014)
    m.box(black,0,.81,-1.262,.161,.014,.427)
    for i in range(8):
        m.box(steel,0,.819,-1.435+i*.049,.146,.005,.014)
    m.box(black,0,.467,1.85,1.32,.342,.185,.022)


def prepare(obj):
    # Nur nahezu koplanare Facetten derselben Farbe zusammenfassen. Öffnungen
    # und die Stützpunkte der verformbaren Bleche bleiben erhalten.
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.normal_update()
    if obj.name not in ('Kotflügel und Schweller','Haube und Windlauf','Frontschürze',
                        'Heckschürze','doorLeft','doorRight','windshield'):
        bmesh.ops.dissolve_limit(bm,angle_limit=.027,verts=bm.verts[:],edges=bm.edges[:],
                                 delimit={'MATERIAL','SHARP'})
    bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>4])
    bm.to_mesh(obj.data)
    bm.free()


def target(name,x,y,z):
    side='Left' if x<0 else 'Right'
    if name=='Frontschürze':
        return 'frontBumper' if y<.531 else 'body'
    if name=='Grill und Lufteinlass':
        return 'frontBumper' if y<.52 else 'body'
    if name=='Heckschürze':
        return 'rearBumper' if y<.55 else 'body'
    if name=='Scheinwerfer und Blinker':
        return 'head'+side
    if name=='brake':
        return 'tailCentre' if abs(x)<.17 else 'tail'+side
    if name=='Haube und Windlauf':
        return 'hood' if z<-.87 and abs(x)<.629 else 'body'
    return {'Kotflügel und Schweller':'body','Kofferraum und Gepäckträger':'body',
            'Kennzeichenmulde und Heckblende':'body','Scheibenrahmen und Wischer':'frameGlass',
            'Unterboden und Radhäuser':'trim','Seitenleisten und Fond':'trim',
            'Verdeck · gefaltet':'trim','Sitz_L':'interior','Sitz_R':'interior',
            'Mittelkonsole':'interior','Rückbank':'interior','Armaturenbrett':'interior'}.get(name,name)


def build_parts(Mesh, spec):
    study=bpy.data.objects.new('Studie',None)
    bpy.context.collection.objects.link(study)
    body.assemble(study)
    fascia.front(study)
    fascia.rear(study)
    deck.deck(study)
    deck.windshield(study)
    deck.boot(study)
    interior.build(study)
    wheels.build(study)
    bpy.context.view_layer.update()
    parts=defaultdict(Mesh)
    motor(parts['engine'])
    parts['hood'].pivot=(0,.878,-.87)
    parts['frontBumper'].pivot=(0,.443,-2.238)
    parts['rearBumper'].pivot=(0,.443,2.331)
    # Die Neigung des Lenkrads und die Drehungen der Räder setzt das Spiel.
    # Das rechte Rad wird für die linke Seite an der X-Achse gespiegelt.
    wheel=Mesh()
    objects=list(study.children_recursive)
    for obj in objects:
        name=obj.name
        if name.startswith('wheel') and name!='wheelFR':
            continue
        prepare(obj)
        if name in ('doorLeft','doorRight'):
            parts[name].pivot=(obj.location.x,0,-obj.location.y)
        if name=='steering':
            parts[name].pivot=(spec['seatX'],.739,-.205)
        matrix=obj.matrix_world.copy()
        if name=='steering':
            matrix.identity()
            matrix.translation=obj.location
        if name=='wheelFR':
            matrix.identity()
        coords=[(p.x,p.z,-p.y) for p in (matrix@v.co for v in obj.data.vertices)]
        colors=[tuple(m.diffuse_color[:3]) for m in obj.data.materials]
        for poly in obj.data.polygons:
            # Im Spiel zeigen die Leuchten die Prismen direkt. Die zusätzliche
            # transparente Deckschicht der Studiofassung wäre hier opak.
            if obj.data.materials[poly.material_index]==fascia.smoke:
                continue
            pts=[coords[i] for i in poly.vertices]
            x,y,z=(sum(col)/len(pts) for col in zip(*pts))
            key=target(name,x,y,z)
            color=colors[poly.material_index]
            mesh=wheel if name=='wheelFR' else parts[key]
            mesh.face(color,*pts)
            # Für den Blinktakt nur die Streulinsen nochmals etwas vorziehen.
            if key.startswith('head') and abs(x)>.67 and color[0]>color[2]*2:
                parts['signal'+key[4:]].face(0xff9a16,*[(u*1.003,h,v-.003) for u,h,v in pts])
            if key.startswith('tail') and abs(x)>.57 and .711<y<.79:
                parts['signal'+key[4:]].face(0xff7310,*[(u*1.002,h,v+.003) for u,h,v in pts])
    for obj in reversed(objects):
        bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.objects.remove(study,do_unlink=True)
    return parts,wheel
