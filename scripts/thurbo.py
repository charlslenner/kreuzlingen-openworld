"""Das lokale Blender-Mastermodell in ortsfeste, gebündelte Spielgeometrie umsetzen."""
from collections import Counter
from math import pi, sin, cos
import bpy
import json
import re
from mathutils import Vector

# Alle Eingaben in Blender-Metern. -Y ist die Perronseite, im Spiel +Z.
DOORS = (8.28, 31.65, 46.167)
LENGTH = 54.447
CARS = ((3.72, 17.18), (22.20, 36.64), (37.267, 50.727))
train = next(c for c in bpy.context.scene.collection.children if 'THURBO' in c.name)
graph = bpy.context.evaluated_depsgraph_get()

def rgb(h):
    return tuple(((int(h[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))

dark, grey, trim, white = map(rgb, ('151d27','63717d','afb9c2','f2f4f6'))
fabric, ivory, yellow = map(rgb, ('38445c','eadfcf','ffbe21'))
tints = tuple(map(rgb, ('009fdc','ffb400','ed0037')))

def bounds(points):
    cols = list(zip(*points))
    lo = Vector(tuple(map(min, cols)))
    hi = Vector(tuple(map(max, cols)))
    return (lo+hi)*.5, hi-lo

def components(mesh):
    """Teile zusammengefasster Baugruppen über die gemeinsamen Kanten finden."""
    neighbours=[[] for _ in mesh.vertices]
    for edge in mesh.edges:
        a,b=edge.vertices
        neighbours[a].append(b)
        neighbours[b].append(a)
    ids={}
    groups=[]
    for i in range(len(neighbours)):
        if i in ids:continue
        stack=[i]
        ids[i]=len(groups)
        for j in stack:
            for k in neighbours[j]:
                if k not in ids:
                    stack.append(k)
                    ids[k]=len(groups)
        groups.append((stack,[]))
    for p in mesh.polygons:
        groups[ids[p.vertices[0]]][1].append(p)
    return groups

def coord(p):
    return (p[0],p[2],-p[1])

class Batch:
    def __init__(self, room=False):
        self.lookup={}
        self.faces=[]
        self.stats=Counter()
        self.room=room
        self.tag=''

    def polygon(self,points,col,normals=None):
        pts=list(map(Vector,points))
        n=(pts[1]-pts[0]).cross(pts[2]-pts[0]).normalized()
        ids=[]
        for i,p in enumerate(pts):
            normal=normals[i] if normals is not None else n
            # Einfache feste Helligkeitsabstufung statt einer Lichtquelle je Abteil.
            shade=1.
            if self.room:
                shade=(.80+.13*normal[2]+.09*normal[0]-.04*normal[1])*min(1.,.59+p[2]*.22)
                if self.tag=='Beleuchtung':shade=1.35
            vertex=tuple(round(v*4096) for v in coord(p))+tuple(round(v*1000) for v in coord(normal))+tuple(
                min(255,round(v*255*shade)) for v in col[:3])
            if self.room:
                # Im rechten Rand des Musters liegt der neutrale Farbwert
                # für alle Bauteile ohne Stoffbezug.
                u,v=.92,.5
                if col is fabric:
                    x,y,z=self.seat@p
                    u=.4+.74*(x if abs(normal.y)>.7 else y)
                    v=.14+.95*(x if abs(normal.z)>.7 else z-.32)
                vertex+=round(u*65535),round(v*65535)
            ids.append(self.lookup.setdefault(vertex,len(self.lookup)))
        for i in range(1,len(pts)-1):
            if len({ids[0],ids[i],ids[i+1]})==3:
                self.faces.extend((ids[0],ids[i],ids[i+1]))
                self.stats[self.tag]+=1

    def box(self,p,d,col):
        pts=[(p[0]+i*d[0]/2,p[1]+j*d[1]/2,p[2]+k*d[2]/2)
             for k in (-1,1) for j in (-1,1) for i in (-1,1)]
        for f in ((0,2,3,1),(4,5,7,6),(0,1,5,4),(1,3,7,5),(3,2,6,7),(2,0,4,6)):
            self.polygon([pts[i] for i in f],col)

    def strip(self,a,b,col,closed=True):
        for i in range(0 if closed else 1,len(a)):
            self.polygon((a[i-1],a[i],b[i],b[i-1]),col)

    def rod(self,a,b,r,col,steps=6):
        a,b=Vector(a),Vector(b)
        q=(b-a).to_track_quat('Z','Y')
        ring=[q@Vector((cos(2*pi*i/steps)*r,sin(2*pi*i/steps)*r,0)) for i in range(steps)]
        low=[a+p for p in ring]
        high=[b+p for p in ring]
        self.strip(low,high,col)
        self.polygon(low[::-1],col)
        self.polygon(high,col)

    def panel(self,x,y,z,w,h,col):
        pts=[(x+i*w*.5,y,z+j*h*.5) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]
        self.polygon(pts if y<0 else pts[::-1],col)

    def original(self,mesh,points,normals=None,override=None):
        for tri in mesh.loop_triangles:
            col=override if override is not None else mesh.materials[tri.material_index].diffuse_color
            self.polygon([points[j] for j in tri.vertices],col,
                         [normals[j] for j in tri.vertices] if normals is not None and tri.use_smooth else None)

near, glass, medium, far = [Batch() for _ in range(4)]
rooms=[Batch(True) for _ in CARS]

def seating(batch,obj):
    # Bezüge und Reihenposition aus dem Master. Die Rundungen werden auf wenige Ringe reduziert.
    mat=obj.matrix_world
    batch.seat=mat.inverted()
    colors=[]
    for ids,polys in components(obj.data):
        material=obj.data.materials[polys[0].material_index]
        if 'Kopfstütze' in material.name:
            colors.append(material.diffuse_color)
    assert len(colors)==2
    def ring(x,y,z,d,w):
        return [mat@Vector((x+i*d*.5,y+j*w*.5,z)) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]
    def pad(color,rows):
        low=ring(*rows[0])
        batch.polygon(low[::-1],color)
        for row in rows[1:]:
            high=ring(*row)
            batch.strip(low,high,color)
            low=high
        batch.polygon(low,color)
    batch.tag='Sitze'
    batch.box(mat@Vector((.19,0,.17)),(.145,.76,.34),dark)
    batch.box(mat@Vector((.18,0,.345)),(.40,.96,.086),dark)
    for y,c in zip((-.246,.246),colors):
        pad(fabric,[(.23,y,.38,.496,.48),(.23,y,.465,.496,.48),(.23,y,.486,.432,.443)])
        pad(fabric,[(.103,y,.397,.135,.475),(.077,y,.666,.132,.475),(.009,y,1.058,.089,.456)])
        pad(c,[(.016,y,.982,.132,.321),(-.012,y,1.21,.132,.32),(-.012,y,1.239,.10,.283)])
    for y in (-.477,.477):
        batch.box(mat@Vector((.244,y,.667)),(.334,.036,.043),dark)
        batch.box(mat@Vector((.39,y,.529)),(.037,.034,.25),grey)

def interior(obj,name):
    if 'Sitzpaar' in name:
        car=1 if obj.matrix_world.translation.x<20 else 2 if obj.matrix_world.translation.x<37 else 3
        seating(rooms[car-1],obj)
        return
    item=obj.evaluated_get(graph)
    mesh=item.to_mesh()
    points=[obj.matrix_world@v.co for v in mesh.vertices]
    if obj.type=='FONT':
        if obj.data.body=='WC':
            for p in points:p.y=1.4-(1.4-p.y)*.65
        if obj.data.body.startswith('nach') and 6.9<points[0].x<7.3:
            for p in points:p.x+=.454
        x=points[0].x
        room=rooms[0 if x<20 else 1 if x<37 else 2]
        room.tag='Schrift'
        if obj.data.body not in ('i','Thurbo','SOS','Kreuzlingen'):
            room.original(mesh,points)
        item.to_mesh_clear()
        return
    for ids,faces in components(mesh):
        pos,d=bounds([points[i] for i in ids])
        room=rooms[0 if pos.x<20 else 1 if pos.x<37 else 2]
        material=mesh.materials[faces[0].material_index]
        color=material.diffuse_color
        if 'WC' in name and pos.y>-.37:
            pos.y=1.4-(1.4-pos.y)*.65
            d.y*=.65
        # Nur die Anzeige am ersten Aufgang rückt um 45 cm von der Stufenkante weg.
        if 'Decke' in name and 6.99<pos.x<7.4 and pos.z<3:
            pos.x+=.454
        room.tag=name
        if 'Lichtleiter' in material.name:
            room.tag='Beleuchtung'
            color=rgb('ffe2aa')
        if 'Decke' in name and d.x>4.0 and d.y<.01:continue
        if min(d)<.002 and max(d)<.15:continue
        if max(d)<.065:continue
        if 'WC' in name and pos.z<.62 and pos.y<-.36 and len(ids)>8:
            # Das Rollstuhlsymbol bleibt als flache Bodenmarkierung sichtbar.
            if len(ids)==40:
                room.polygon([(pos.x+.046*cos(i*pi/5),pos.y+.046*sin(i*pi/5),.595) for i in range(10)],color)
            elif len(ids)%12==0:
                verts=[points[i] for i in sorted(ids)]
                path=[sum(verts[k:k+12],Vector())/12 for k in range(0,len(verts),12)]
                for a,b in zip(path,path[1:]):
                    off=(b-a).cross(Vector((0,0,1))).normalized()*.02
                    a.z=b.z=.595
                    room.polygon((a+off,b+off,b-off,a-off),color)
            else:room.box(pos,d,color)
            continue
        # Handläufe inkl. abgewinkelter Enden als kantige Rohre erhalten.
        if len(ids)>16 and 'Chromstahl' in material.name and max(d)>.25 and min(d)<.051 and len(ids)%12==0:
            vecs=[points[i] for i in sorted(ids)]
            centres=[sum(vecs[k:k+12],Vector())/12 for k in range(0,len(vecs),12)]
            if len(centres)>2 and 'WC' not in name:
                for a,b in zip(centres,centres[1:]):
                    if (a-b).length>.02:room.rod(a,b,.015,color,4)
                continue
        room.box(pos,d,color)
    item.to_mesh_clear()

def chassis(obj,name):
    mat=obj.matrix_world
    if name.startswith('Radsatz'):
        x,_,z=mat.translation
        for b in (near,medium):
            b.tag='Räder'
            for s in (-1,1):
                b.rod((x,s*.68,z),(x,s*.81,z),z,dark,12 if b is near else 8)
                if b is near:
                    b.rod((x,s*.809,z),(x,s*.815,z),z*.84,grey,10)
                    b.rod((x,s*.815,z),(x,s*.91,z),.105,dark,8)
        far.box((x,0,z),(.68,1.64,z*1.83),dark)
    elif 'Rahmen' in name:
        x=mat.translation.x
        for b in (near,medium):
            for s in (-1,1):
                b.box((x,s*.993,.403),(2.74,.192,.28),dark)
                if b is near:
                    for u in (x-1.05,x+1.05):
                        b.rod((u,s*1.083,.368),(u,s*1.138,.368),.122,grey,8)
    elif 'Kupplung' in name:
        for ids,faces in components(obj.data):
            pos,d=bounds([mat@obj.data.vertices[j].co for j in ids])
            if max(d)<.113:continue
            c=obj.data.materials[faces[0].material_index].diffuse_color
            if min(d)>.011:
                near.box(pos,d,c)
                if min(d)>.065:medium.box(pos,d,c)

def pantograph():
    for b in (near,medium):
        b.tag='Stromabnehmer'
        b.box((19.7,0,3.895),(3.54,1.48,.095),grey)
        for x in (18.11,19.46,20.65,21.3):
            for y in (-.63,.63):b.rod((x,y,3.94),(x,y,4.105),.083,rgb('833722'),6)
        b.rod((18.11,-.63,4.108),(21.29,-.63,4.108),.023,rgb('c95922'),5)
        b.rod((18.23,0,4.008),(20.77,0,4.12),.055,dark)
        for s in (-1,1):
            b.rod((20.77,.11*s,4.12),(18.97,.375*s,4.224),.032,dark)
            b.box((18.97,.375*s,4.233),(.45,.057,.045),grey)
        for x in (18.784,19.164):
            b.box((x,0,4.274),(.058,1.112,.048),dark)
            for s in (-1,1):b.rod((x,.55*s,4.26),(x,.74*s,4.162),.022,dark,4)

def window(pos,d):
    x,y,z=pos
    s=1 if y>0 else -1
    def rim(y,w,h,r):
        return [(x+u*w*.5-dx*r,y*s,z+v*h*.5-dz*r)
                for u,v,dx,dz in [(1,1,0,1),(1,1,1,0),(-1,1,-1,0),(-1,1,0,1),
                                  (-1,-1,0,-1),(-1,-1,-1,0),(1,-1,1,0),(1,-1,0,-1)]]
    for a,c in ((1.401,ivory),(1.499,dark)):
        r=rim(a,d.x,d.z,.087)
        q=[(u,v,2.196+(.894 if w>z else -.894)) for u,v,w in rim(a,d.x+.112,1.788,0)]
        near.strip(r,q,c)
    near.strip(rim(1.401,d.x,d.z,.087),rim(1.499,d.x,d.z,.087),dark)
    gl=rim(1.484,d.x,d.z,.087)
    glass.polygon(gl if s<0 else gl[::-1],rgb('224055'))

def outside(obj,name,group):
    if name in ('Panoramafenster  /  Blende','Untersicht  /  Fensterrahmen','Fensterlaibung','Aussenprofil','Innenprofil',
                'Fuge','Lamellen','Absaugung','Klappenverschluss','Verschluss','Schutzleiste','Wartungsfeld','Schaltschrank',
                'Schloss','Streulinse','Revisionsanschrift','Kontrastlinie','Hinweis','Notfallhinweis','Notausstieg','Klassenstreifen',
                'Öffnen','Türauge','Zusatz','Betreiber','Nummer'):return
    if name in ('Taster','Trennfuge','Ecken','Fensterleibung'):return
    if name=='Fahrzeugnummer' and group<5:return
    if obj.type=='CURVE':
        if name in ('Dichtung','Seitendichtung','Frontdichtung','Glasprofil','Fenstergummi'):return
        for spline in obj.data.splines:
            coords=[obj.matrix_world@p.co.xyz for p in spline.points]
            if name=='Piktogramm':
                centre,d=bounds(coords)
                if centre.y<0:
                    door=min(DOORS,key=lambda x:abs(x-centre.x))
                    offset=Vector((.772 if centre.x>door else -.772,-.16,0))
                    coords=[p+offset for p in coords]
            r=obj.data.bevel_depth
            color=obj.data.materials[0].diffuse_color
            for a,b in zip(coords,coords[1:]):
                if name in ('Piktogramm','Doppelpfeil'):
                    n=(a-b).cross(Vector((0,1,0))).normalized()*r
                    near.polygon([a+n,b+n,b-n,a-n],color)
                elif (a-b).length>.003:
                    near.rod(a,b,r,color,4)
        return
    if obj.type!='MESH':return
    mesh=obj.data
    points=[obj.matrix_world@v.co for v in mesh.vertices]
    pos,d=bounds(points)
    c=mesh.materials[0].diffuse_color
    if name=='Isolierglas':
        window(pos,d)
        return
    # Die langen Gitternetze der Front und der Faltenbälge ausdünnen.
    # Randpunkte bleiben unverändert für den Anschluss an die Nachbarteile.
    if name in ('Frontmaske','Bugrundung','Gummifalten'):
        width,step={'Frontmaske':(25,3),'Bugrundung':(13,2),'Gummifalten':(11,1)}[name]
        rows=range(0,len(points),width)
        if name=='Gummifalten':
            rows=[i*width for i in (0,1,4,7,8,9,12,15,16,17,18)]
        transparent=mesh.materials[0].name.startswith('Frontscheibe')
        batch=glass if transparent else near
        rot=obj.matrix_world.to_3x3()
        normals=[rot@v.normal for v in mesh.vertices]
        for a,b in zip(rows,rows[1:]):
            for j in range(0,width-1,step):
                ids=(a+j,a+j+step,b+j+step,b+j)
                if mesh.polygons[0].vertices[0]!=0:ids=ids[::-1]
                batch.polygon([points[i] for i in ids],rgb('22384a') if transparent else c,
                              None if name=='Gummifalten' else [normals[i] for i in ids])
        return
    if name=='Leuchten  /  Einfassung':
        rim=points[-44::2]
        for a,b in zip(rim,rim[1:]+rim[:1]):
            near.polygon([points[0],a,b],c)
        return
    if name in ('Klasse','Klassenfeld') and pos.y<0:
        door=min(DOORS,key=lambda x:abs(x-pos.x))
        for p in points:p.x+=.81 if pos.x>door else -.81
    if name in ('Zugziel • Kreuzlingen','Fahrzeugnummer') or 'Thurbo' in name or name in ('SBB','Signet','Balken','Kreuz','Klasse'):
        # Genügend Tiefe für den mobilen Tiefenpuffer.
        if abs(pos.y)>1.48:
            for p in points:p.y+=.005 if p.y>0 else -.005
    if (name.startswith(('Flügel','Innen  /')) or name in
            ('Türglas','Öffner','Prellgummi','Piktogramm')):
        if pos.y<0:
            door=min(DOORS,key=lambda x:abs(x-pos.x))
            offset=Vector((.772 if pos.x>door else -.772,-.16,0))
            points=[p+offset for p in points]
            pos+=offset
    if name=='Türglas':
        x,y,z=pos
        glass.panel(x,y,z,d.x,d.z,rgb('224055'))
        def ring(depth):
            return [(x+i*d.x/2,y+depth,z+j*d.z/2) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]
        s=1 if y>0 else -1
        near.strip(ring(-.089*s),ring(.021*s),dark)
        return
    if name in ('Öffner','Optik','Piktogramm','Drittes Spitzenlicht','Pufferbuchse','Wischerachse'):
        n=len(points)//2
        k=min(n,8 if name=='Öffner' else 10)
        a,b=[[points[int(i*n/k)+shift] for i in range(k)] for shift in (0,n)]
        if name not in ('Öffner','Piktogramm'):
            near.strip(a,b,c)
            near.polygon(a[::-1],c)
        near.polygon(b,c)
        return
    if name=='Lüftung':
        near.polygon([points[i] for i in ((0,1,5,4) if pos.y<0 else (3,2,6,7))],c)
        return
    transparent=mesh.materials[0].name.startswith(('Verbundglas','Frontscheibe'))
    batch=glass if transparent else near
    normals=[obj.matrix_world.to_3x3()@v.normal for v in mesh.vertices] if group>=5 else None
    batch.original(mesh,points,normals,rgb('22384a') if transparent else None)

def lod(b):
    # Geschlossene Fensterbänder ersetzen aus der Distanz den Fahrgastraum.
    mid=b is medium
    b.tag='Wagenkasten'
    for j,(a,h) in enumerate([(3.72,17.18),(17.71,21.69),(22.2,36.64),(37.267,50.727)]):
        x=(a+h)*.5
        b.box((x,0,1.86),(h-a,2.994,2.86),white)
        b.box((x,0,3.556),(h-a,2.13,.586),trim)
        for s in (-1,1):
            b.strip([(u,1.496*s,3.29) for u in (a,h)],[(u,1.067*s,3.849) for u in (a,h)],trim,False)
            for u in (a,h):
                b.polygon([(u,s*1.065,3.29),(u,s*1.496,3.29),(u,s*1.065,3.849)],trim)
            b.panel(x,s*1.5,2.196,h-a,1.79,dark)
            if j!=1:
                i=j-(j>1)
                door=DOORS[i]
                if mid:
                    w1,w2=((2,5),(5,2),(5,2))[i]
                    for start,end,k in ((a,door-.836,w1),(door+.836,h,w2)):
                        width=(end-start-.23)/k
                        for n in range(k):
                            b.panel(start+.115+width*(n+.5),s*1.506,2.155,width-.112,1.45,rgb('2d414e'))
                if s<0:
                    b.panel(door,s*1.513,1.816,1.585,2.521,dark)
                for u in (-1,1):
                    X=door+u*(1.162 if s<0 else .39)
                    Y=1.656 if s<0 else 1.52
                    b.panel(X,s*Y,1.818,.758,2.519,tints[i])
                    b.panel(X,s*(Y+.017),2.068,.546,1.37,dark)
                if not i:b.panel(5.485,s*1.513,2.934,3.717,.098,yellow)
                if mid and i<2:
                    for k,c in enumerate(('ff0028','52a549','ffaa20','ffaa20','985196','208ec6')):
                        b.panel((34.72 if i else 5.46)-s*(k-2.5)*.318,s*1.521,.971,.308,.34,rgb(c))
    for a,h in ((17.18,17.71),(21.69,22.2),(36.64,37.267)):
        b.box(((a+h)*.5,0,2.08),(h-a,2.893,3.31),dark)
    b.tag='Kopf'
    for end in (0,LENGTH):
        def point(x,y,z):return (x if not end else LENGTH-x,y,z)
        prof=[(.43,1.19,.78,2.82,1.45),(1.42,.54,.67,1.36,1.5),(1.62,.58,.692,1.318,1.50),
              (2.38,.871,.865,1.529,1.5),(3.09,1.43,1.03,2.287,1.50),(3.35,1.74,1.08,2.595,1.426),
              (3.729,2.412,1.064,2.88,1.187),(3.85,3.04,.93,3.257,.96)]
        for s in (-1,1):
            prev=None
            for z,x,w,edge,y in prof:
                row=[point(x,0,z),point(x+.09,s*w,z),point(x+.28,(y*.74+w*.26)*s,z),
                     point(edge,y*s,z),point(3.72,y*s,z)]
                if prev:
                    for i in range(4):
                        c=dark if (i==0 and z>1.42) or (i==3 and 1.62<z<=3.09) else white
                        b.polygon([prev[i],prev[i+1],row[i+1],row[i]],c)
                prev=row
            b.polygon([*row,point(3.72,0,3.85)],trim)
            b.box(point(.536,s*.845,1.025),(.458,.421,.363),dark)
            b.box(point(.649,s*.746,1.568),(.135,.163,.147),yellow if end==0 else rgb('ed0011'))
        b.box(point(.522,0,.985),(1.044,.729,.55),dark)

for collection in train.children:
    group=int(collection.name[:2])
    for obj in collection.all_objects:
        if obj.type=='EMPTY':continue
        name=re.sub(r'\.\d{3}$','',obj.name)
        near.tag=name
        if group==7:interior(obj,name)
        elif group==8:chassis(obj,name)
        elif group!=9:outside(obj,name,group)
lod(medium)
lod(far)
pantograph()
data={}
for key,b in zip(('nah','glas','innen1','innen2','innen3','mittel','fern'),(near,glass,*rooms,medium,far)):
    print(key,len(b.lookup),len(b.faces)//3,b.stats.most_common(16))
    data[key]=dict(vertices=list(b.lookup),faces=b.faces)
with open('.tools/thurbo-export/teile.json','w',encoding='utf-8') as f:
    json.dump(data,f,separators=(',',':'))
