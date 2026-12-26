"""Flotte von Kreuzlingen. Lokale Meter, Y nach oben, Autos schauen nach -Z.
Der Übergang ins Z-oben-System von Blender erfolgt erst in Mesh.build().
Aufruf und Kompression über scripts/vehicles.mjs.
"""
import bpy
import bmesh
import json
import sys
from math import cos, sin, pi, tau, sqrt
from mathutils import Vector
from pathlib import Path
from collections import defaultdict

out = Path('.tools/v080/vehicles').resolve()
source = json.loads((out/'vehicleBase.json').read_text(encoding='utf-8'))
bpy.ops.wm.read_factory_settings(use_empty=True)

# Z, halbe Breite, Höhe der Schulter, Höhe von Haube bzw. Gürtellinie.
# Die Silhouetten sind einzeln gezeichnet. Die Stationen an den Radkästen
# werden beim Loft mit den tatsächlichen Massen der Reifen verschnitten.
profiles = [
    # Keilcoupé, niedriger Bug, ausgestellte hintere Flanken
    [(-2.19,.84,.539,.505),(-2.07,.934,.598,.55),(-1.75,.964,.713,.615),
     (-1.32,.988,.792,.677),(-.96,.96,.758,.733),(-.83,.939,.745,.741),
     (.22,.937,.763,.757),(.62,.967,.813,.769),(1.28,1.024,.895,.824),
     (1.72,1.019,.896,.84),(2.07,.975,.865,.839),(2.19,.89,.794,.777)],
    # Leichter Dreitürer, kurze steile Heckklappe
    [(-1.73,.69,.732,.735),(-1.64,.773,.785,.776),(-1.27,.801,.819,.84),
     (-.975,.791,.868,.875),(.48,.795,.922,.93),(1.27,.813,.965,.977),
     (1.59,.787,.971,.983),(1.73,.712,.95,.966)],
    # Rundliche Stadtkarosserie mit abfallender Schulter
    [(-1.73,.605,.679,.681),(-1.64,.738,.754,.768),(-1.44,.791,.801,.832),
     (-1.14,.797,.834,.853),(-.82,.787,.861,.878),(.34,.78,.873,.889),
     (1.02,.792,.89,.899),(1.38,.793,.874,.892),(1.59,.761,.855,.882),
     (1.73,.651,.79,.82)],
    # Kompakter Sportler, hohes Heck, ausgeprägte Kotflügel
    [(-1.98,.742,.762,.753),(-1.89,.819,.797,.795),(-1.28,.861,.872,.852),
     (-1.05,.843,.879,.877),(.21,.827,.92,.931),(1.29,.862,.996,.977),
     (1.73,.844,1.012,1.025),(1.98,.748,.98,.994)],
    # Fünftürer mit kurzem Vorbau und nach hinten ansteigender Fensterlinie
    [(-1.98,.666,.666,.67),(-1.87,.791,.749,.743),(-1.45,.835,.821,.818),
     (-1.185,.822,.872,.879),(-.05,.821,.925,.93),(.88,.839,.986,.989),
     (1.33,.841,1.019,1.016),(1.79,.817,1,.995),(1.98,.693,.955,.971)],
    # Stufenhecklimousine, lange Motorhaube, diskrete Sicke
    [(-2.275,.777,.773,.791),(-2.18,.862,.841,.843),(-1.61,.883,.865,.865),
     (-1.03,.865,.887,.9),(.74,.859,.926,.941),(1.38,.884,.945,.948),
     (1.84,.879,.93,.936),(2.17,.857,.914,.923),(2.275,.781,.873,.902)],
    # Breite US-Limousine mit flachem Dach und waagrechter Schulter
    [(-2.275,.819,.793,.8),(-2.18,.888,.823,.837),(-1.4,.898,.856,.856),
     (-.926,.89,.883,.889),(.57,.889,.899,.901),(1.43,.901,.922,.911),
     (2.16,.889,.918,.921),(2.275,.82,.89,.904)],
    # Sportkombi, flacher Bug und abfallendes Dach
    [(-2.32,.716,.714,.733),(-2.182,.848,.795,.804),(-1.49,.902,.865,.857),
     (-1.155,.884,.884,.89),(.31,.872,.926,.935),(1.438,.908,.982,.987),
     (2.05,.89,.997,1.008),(2.32,.745,.943,.961)],
    # Kantiger Kombi mit unterer Gürtellinie und fast senkrechter Heckscheibe
    [(-2.32,.825,.799,.807),(-2.24,.883,.834,.842),(-1.3,.89,.887,.89),
     (-1.066,.879,.897,.91),(1.34,.887,.919,.925),(2.23,.888,.924,.936),
     (2.32,.834,.912,.923)],
    # Geländewagen, aufgesetzte Radhausverbreiterungen
    [(-2.125,.799,.975,.978),(-2.022,.9,1.019,1.034),(-1.32,.909,1.045,1.056),
     (-1.13,.898,1.058,1.072),(.12,.892,1.066,1.081),(1.38,.921,1.095,1.103),
     (1.989,.896,1.088,1.097),(2.125,.812,1.045,1.062)],
    # Kastenwagen, weit vorgezogene Kabine und hochgezogene Ladetüren
    [(-2.36,.831,.87,.887),(-2.25,.922,.938,.96),(-2.09,.939,1.014,1.021),
     (-1.83,.947,1.138,1.145),(-1.18,.957,1.167,1.176),(2.248,.959,1.174,1.181),
     (2.36,.896,1.143,1.158)]
]

# Beginn und Ende der Scheiben, Dachbreite, Rundung vorne und hinten,
# Dachschräge, hintere Türkante und Scheibenform. Alles in Metern.
cabins = [
    (-.96,-.114,.602,1.358,.633,.098,.136,.011,.49,.11),
    (-.975,-.328,1.243,1.565,.617,.149,.155,.015,.412,.198),
    (-1.14,-.358,.932,1.523,.581,.293,.325,.051,.394,.244),
    (-1.05,-.386,1.30,1.777,.678,.116,.132,.012,.317,.254),
    (-1.185,-.25,1.018,1.744,.623,.193,.294,.074,.312,.261),
    (-1.03,-.323,.916,1.678,.681,.145,.18,.028,.413,.126),
    (-.926,-.34,1.078,1.594,.707,.086,.079,.004,.43,.187),
    (-1.155,-.291,1.522,2.086,.675,.155,.22,.067,.338,.241),
    (-1.066,-.408,1.986,2.206,.733,.098,.082,.01,.33,.147),
    (-1.13,-.515,1.614,1.943,.729,.119,.118,.018,.355,.186),
    (-1.83,-1.071,2.2,2.36,.841,.235,.06,.0,-.109,.164),
]
sides = (-1,1)
black, rubber, trim = 0x0a0d12, 0x191b20, 0x303741
graphite, silver, chrome = 0x505965, 0xadb6c1, 0xdfe5e8
glass, red, white, amber = 0x304456, 0xad0923, 0xf1faff, 0xf28822

def mix(a,b,k):
    return a*(1-k)+b*k

def between(a,b,t):
    return tuple(mix(u,v,t) for u,v in zip(a,b))

def linear(c):
    if not isinstance(c,int):
        return tuple(c)+(1,)
    def chan(i):
        v = ((c >> i)&255)/255
        return v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4
    return chan(16),chan(8),chan(0),1

def xyz(pt):
    x,y,z = pt
    return x,-z,y

materials={}
def finish(kind):
    if kind in materials:
        return materials[kind]
    m = bpy.data.materials.new(kind)
    m.use_nodes = True
    nt=m.node_tree
    node=nt.nodes.get('Principled BSDF')
    node.inputs['Roughness'].default_value={'Lack':.26,'Glas':.12,'Technik':.42}.get(kind,.61)
    node.inputs['Metallic'].default_value={'Lack':.36,'Technik':.18}.get(kind,0)
    c=nt.nodes.new('ShaderNodeVertexColor')
    c.layer_name='Farbe'
    nt.links.new(c.outputs['Color'],node.inputs['Base Color'])
    if kind=='Glas':
        node.inputs['Alpha'].default_value=.45
    materials[kind]=m
    return m

class Mesh:
    def __init__(self):
        self.index={}
        self.faces=[]
        self.colors=[]
        self.pivot=(0,0,0)
    def face(self,c,*pts,normal=None):
        pts=list(dict.fromkeys(tuple(round(v,6) for v in p) for p in pts))
        if len(pts)<3: return
        ab=Vector(pts[1])-Vector(pts[0])
        ac=Vector(pts[2])-Vector(pts[0])
        if ab.cross(ac).length_squared < 1e-16: return
        if normal and ab.cross(ac).dot(Vector(normal))<0:
            pts.reverse()
        self.faces.append([self.index.setdefault(p,len(self.index)) for p in pts])
        self.colors.append(linear(c))
    def strip(self,colors,a,b,normal=None):
        for i,c in enumerate(colors):
            self.face(c,a[i],b[i],b[i+1],a[i+1],normal=normal)
    def box(self,c,x,y,z,w,h,d,bevel=0):
        r=min(bevel,w*.45,h*.45)
        a,b=w/2,h/2
        outline=[(-a+r,-b),(a-r,-b),(a,-b+r),(a,b-r),(a-r,b),(-a+r,b),(-a,b-r),(-a,-b+r)]
        ring=list(dict.fromkeys(outline))
        u,v=([(x+i,y+j,z+t*d/2) for i,j in ring] for t in sides)
        self.face(c,*reversed(u))
        self.face(c,*v)
        for j in range(len(ring)):
            self.face(c,u[j-1],u[j],v[j],v[j-1])
    def rod(self,c,a,b,r,n=6,end=None):
        w=(Vector(b)-Vector(a)).normalized()
        u=w.orthogonal().normalized()
        v=w.cross(u)
        offsets=[u*cos(tau*i/n)+v*sin(tau*i/n) for i in range(n)]
        l=[Vector(a)+d*r for d in offsets]
        h=[Vector(b)+d*(end if end is not None else r) for d in offsets]
        self.face(c,*reversed(l))
        self.face(c,*h)
        self.strip([c]*n,h+[h[0]],l+[l[0]])
    def line(self,c,pts,r,n=4):
        for a,b in zip(pts,pts[1:]):
            self.rod(c,a,b,r,n)
    def build(self,name,kind):
        m=bpy.data.meshes.new(name)
        m.from_pydata([xyz(Vector(p)-Vector(self.pivot)) for p in self.index],[],self.faces)
        m.update()
        attr=m.color_attributes.new(name='Farbe',type='FLOAT_COLOR',domain='CORNER')
        attr.data.foreach_set('color',[k for rgb,face in zip(self.colors,self.faces)
                                       for _ in face for k in rgb])
        m.color_attributes.active_color_index=0
        # Glätten nur über schwach geknickte gemeinsame Kanten hinweg.
        # Falze, Öffnungen und Zierleisten behalten scharfe Normalen.
        bm=bmesh.new()
        bm.from_mesh(m)
        bm.normal_update()
        for f in bm.faces:
            f.smooth=True
        for e in bm.edges:
            e.smooth=e.is_manifold and e.calc_face_angle(3.14)<.52
        bm.to_mesh(m)
        bm.free()
        m.materials.append(finish(kind))
        obj=bpy.data.objects.new(name,m)
        bpy.context.collection.objects.link(obj)
        obj.location=xyz(self.pivot)
        return obj

def profile(rows,z):
    for a,b in zip(rows,rows[1:]):
        if z<=b[0]:
            return between(a[1:],b[1:],max(0,(z-a[0])/(b[0]-a[0])))
    return rows[-1][1:]

class Car:
    def __init__(self,i,parameters):
        self.i=i
        self.rows=profiles[i]
        self.m=defaultdict(Mesh)
        self.spec=parameters
        self.p=parameters.get('color',0x111723)
        self.L=parameters['halfLength']
        self.ax=parameters['wheelbase']/2
        self.r=parameters['tyreRadius']
        self.floor=.127 if i==0 else .234 if i in (9,10) else .15
        self.h=parameters['height']-(.078 if i in (7,8,9,10) else .012)
        self.front,self.a,self.b,self.back,self.cap,self.bend,self.drop,self.slope,self.end,self.post=cabins[i]
        self.hinge=max(-self.ax+self.r+.084,parameters['seatZ']-(.958 if i==0 else .8))
        self.stripe=chrome if i in (2,5,6,8) else black
        self.arch=self.r+.054
        self.edge=0.075 if i!=0 else .136
        self.shell()
        self.windows()
        self.equipment()
        self.fascias()
        self.interior()
        if i:
            self.distant()
        self.corners()
    def distant(self):
        # Entfernte Autos behalten ihr eigenes Fensterband, Dachprofil,
        # die Kotflügel und Radhöhen. Pro Fahrzeug genügen zwei Zeichenaufrufe.
        m=self.m['distant']
        lamp=self.m['distantBrake']
        low=self.floor
        a,b,h,i=self.a,self.b,self.h,self.i
        roof=black if i in (1,3,9) else self.p
        cuts={self.front,self.back,*[row[0] for row in self.rows]}
        for side in sides:
            axle=self.ax*side
            cuts.update(axle+self.arch*cos(pi*j/8) for j in range(9))
            cuts.update((axle-self.arch-.006,axle+self.arch+.006))
        for s in sides:
            last=None
            for z in sorted(cuts):
                w,sh,y=self.at(z)
                dz=abs(z)-self.ax
                floor=self.r+sqrt(max(0,self.arch**2-dz**2)) if abs(dz)<self.arch+.00001 else low
                row=[(s*x,height,z) for x,height in [(w-.017,floor),(w,sh-.067),
                                                      (self.width(z),y),(0,y+.015)]]
                if last:
                    m.strip([self.p]*2,last,row,(s,0,0))
                    if z<=self.front or last[0][2]>=self.back:
                        m.strip([self.p],last[2:],row[2:],(0,1,0))
                last=row
            corners=[(s*self.width(self.front),self.at(self.front)[2],self.front),
                     (s*self.cap,h-.041,a),(s*self.cap,h-.041-self.slope,b),
                     (s*self.width(self.back),self.at(self.back)[2],self.back)]
            u,v,x,y=corners
            mid=(s*self.width(self.end),self.at(self.end)[2],self.end)
            top=(s*self.cap,h-.041,self.end)
            m.face(glass,u,v,top,mid,normal=(s,0,0))
            m.face(self.p if i==10 else glass,mid,top,x,y,normal=(s,0,0))
            m.rod(roof,u,v,.039,4)
            m.rod(self.p,x,y,.067,4)
            m.rod(black,top,mid,.035,4)
            spine=[(0,y+(.016 if j in (0,3) else .041),z) for j,(_,y,z) in enumerate(corners)]
            m.strip([glass,roof,self.p if i==10 else glass],corners,spine,(0,1,0))
            for end in sides:
                wheel=self.spec['halfTrack']*s
                z=self.ax*end
                m.rod(rubber,(wheel-.105,self.r,z),(wheel+.105,self.r,z),self.r,12)
                m.rod(silver,(wheel+s*.104,self.r,z),(wheel+s*.109,self.r,z),.61*self.r,8)
            m.box(self.p,s*(self.spec['halfWidth']-.089),self.at(self.hinge)[1]+.062,
                  self.hinge+.097,.157,.091,.117)
        for end in sides:
            z=end*(self.L-.06)
            w,sh,_=self.at(z)
            m.box(self.p,0,(sh+low)/2,z-end*.018,2*w,sh-low,.056)
            m.box(trim if i in (9,10) else self.p,0,low+.102,z,2*w,.207,.11)
            m.box(white,0,low+.122,end*(self.L-.003),.413,.093,.005)
            for s in sides:
                x=s*w*.71
                m.box(white if end<0 else red,x,sh-.115,z+end*.022,.307,.105,.041)
                if end>0:
                    lamp.box(0xff4835,x,sh-.115,z+.048,.298,.083,.012)
        m.box(black,0,low+.012,0,2*self.spec['halfTrack'],.031,self.L*1.93)
        m.box(black,0,self.rows[0][2]-.148,-self.L+.036,.718,.174,.022)
    def corners(self):
        # Rundleiste, Grill, Scheinwerfer und Kotflügel laufen in derselben
        # Krümmung um die Ecke. Das Kontrollschild bleibt plan.
        front,rear=[(.126,.046),(.073,.048),(.151,.128),(.067,.052),
                    (.166,.156),(.072,.066),(.032,.032),(.158,.121),
                    (.041,.034),(.044,.054),(.068,.052)][self.i]
        def curve(x,y,z):
            u=min(1,max(0,(abs(x)-.258)/.594))
            t=min(1,max(0,(abs(z)-self.L+.57)/.51))
            dz=(front if z<0 else -rear)*t*t*(3-2*t)*u*u
            if self.i==2 and y>.898:
                # Rundes Fensterband mit gewölbtem Übergang ins Dach.
                x*=1+.026*sin((y-.898)*pi/.62)
                z+=(-.13 if z<0 else .14)*sin((y-.898)*pi/.61)*min(1,abs(z))
            return x,y,z+dz
        for part in self.m.values():
            part.index={curve(*p):j for p,j in part.index.items()}
    def at(self,z):
        return profile(self.rows,z)
    def width(self,z):
        return self.at(z)[0]-self.edge
    def shell(self):
        i=self.i
        b,t,hood=self.m['body'],self.m['trim'],self.m['hood']
        hood.pivot=(0,self.at(self.front)[2],self.front)
        zmin,zmax=self.rows[0][0],self.rows[-1][0]
        cuts=set([z for z,*rest in self.rows]+[self.front,self.back,self.hinge,self.end])
        for side in sides:
            a=side*self.ax
            for j in range(17):
                cuts.add(a+self.arch*cos(pi*j/16))
            cuts.update((a-self.arch-.006,a+self.arch+.006))
        cuts=sorted(cuts)
        low=self.floor
        for s,label in [(-1,'Left'),(1,'Right')]:
            door=self.m['door'+label]
            door.pivot=(s*self.at(self.hinge)[0],0,self.hinge)
            prev=None
            for z in cuts:
                w,shoulder,y=self.at(z)
                dz=abs(z)-self.ax
                over=abs(dz)<=self.arch+.00001
                lip=self.r+sqrt(max(0,self.arch**2-dz**2)) if over else low
                # Leicht eingezogener Schweller, Lichtkante und breite Schulter.
                inset=.012 if over else -.033
                ch=max(shoulder-.126,lip+.041)
                depth=.024 if i in (0,1,3,4,7) else .01
                row=[(s*x,h,z) for x,h in [
                    (w-.274,lip),(w+inset-.014,lip),(w+inset,lip+.012),
                    (w+inset,lip+.041),(w-.022,min(ch,lip+.134)),
                    (w-depth,ch-.013),(w,ch),(w-.009,max(ch+.006,shoulder-.051)),
                    (w-.026,shoulder-.015),(w-.05,shoulder),(self.width(z),y)]]
                hw=self.width(z)*(.688 if i==0 else .82)
                fold=.004 if i in (2,6,10) else .017
                top=[row[-1],(s*(hw+.02),y+.009,z),(s*hw,y+.004,z),
                     (s*(hw-.073),y+fold,z),(s*.264,y+fold+.011,z),(0,y+fold+.014,z)]
                if prev:
                    panel=door if last>=self.hinge and z<=self.end else b
                    # Die Radmulde schliesst innen am Unterboden, der Reifen bleibt frei.
                    c=trim if i in (9,10) or i in (1,3,4,7) and over else self.p
                    panel.strip([black,black,c,c]+[self.p]*6,prev,row,(s,0,0))
                    t.face(black,(prev[0][0],low,last),prev[0],row[0],(row[0][0],low,z),normal=(s,0,0))
                    if z<=self.front or last>=self.back:
                        b.strip([self.p,black],oldtop,top,(0,1,0))
                        (hood if z<=self.front else b).strip([self.p]*3,oldtop[2:],top[2:],(0,1,0))
                if z in (zmin,zmax):
                    sign=1 if z>0 else -1
                    centre=(0,(low+y)/2,z)
                    outline=row[1:]+top[1:]+[(0,low,z)]
                    for j,u in enumerate(outline):
                        b.face(self.p,centre,outline[j-1],u,normal=(0,0,sign))
                prev,oldtop,last=row,top,z
            # Türverkleidung mit Armlehne innen, Fuge und Griff aussen.
            x=self.at(0)[0]
            a,e=self.hinge,self.end
            high=self.at(a)[1]
            door.box(trim,s*(x-.087),(high+low)/2,(a+e)/2,.054,high-low-.06,e-a-.012,.022)
            door.box(black,s*(x-.132),high-.191,(a+e)*.5,.073,.047,.35,.015)
            door.box(silver,s*(x-.13),high-.117,a+.331,.036,.026,.106,.008)
            for z in [a,e]:
                w,sh,y=self.at(z)
                door.line(black,[(s*(w-.038),low+.009,z),(s*(w-.017),low+.142,z),
                                 (s*w,sh-.124,z),(s*(w-.002),sh-.058,z),(s*(w-.049),sh+.004,z)],.005)
            self.handle(door,s,e-.151)
            if i not in (0,1,2):
                rear=self.ax-self.arch-.018
                self.handle(b,s,1.04 if i==10 else rear-.129)
                if i!=10:
                    w,sh,y=self.at(rear+.17)
                    b.line(black,[(s*(w-.028),sh,rear+.23),(s*w,sh-.129,rear+.17),
                                  (s*(w-.004),sh-.205,rear+.119),
                                  (s*(w-.013),self.r+.184,rear+.043)],.005)
            span=self.ax-self.arch
            t.box(trim if i!=6 else silver,s*(x-.019),low+.035,0,.088,.081,2*span,.017)
            if i in (1,3,4,7):
                # Geprägte Schweller mit leicht ansteigender Lichtkante.
                bevel=[(s*(x+.023),low+.04,-span),(s*(x+.023),low+.04,span),
                       (s*(x+.004),low+.159,span),(s*(x-.013),low+.082,-span)]
                t.face(self.p,*bevel,normal=(s,0,0))
                t.rod(graphite,bevel[0],bevel[1],.009)
        t.box(black,0,low+.022,0,2*(self.at(0)[0]-.251),.044,2*self.L-.157)
        # Einfacher Motorraum unter der abtrennbaren Motorhaube.
        z=(zmin+self.front)/2+.055
        y=min(self.at(z)[2]-.154,self.at(zmin)[2]-.071)
        t.box(black,0,y-.073,z,self.width(z)*1.51,.112,self.front-zmin-.149)
        t.box(trim,0,y-.011,z,.579,.093,min(.46,self.front-zmin-.056),.042)
        for n in range(-3,4):
            t.box(graphite,n*.061,y+.042,z,.022,.017,.279,.008)
        for s in sides:
            t.rod(silver,(s*.25,y-.008,z),(s*.459,y+.006,z+.096),.033)
            t.box(graphite,s*.416,y-.022,z+.01,.171,.088,.205,.026)
    def handle(self,part,s,z):
        w,sh,_=self.at(z)
        part.box(black,s*(w-.001),sh-.108,z,.026,.046,.171,.011)
        part.box(silver if self.i in (0,2,5,6,8) else self.p,s*(w+.014),sh-.099,z,.028,.024,.141,.009)
    def windows(self):
        i=self.i
        body=self.m['body']
        pane=self.m['windshield']
        roof=black if i in (1,3,9) else self.p
        a,b,h=self.a,self.b,self.h
        # Alle Scheiben schliessen an dieselben Dach- und Schulterpunkte an.
        deck=[(self.front,self.width(self.front),self.at(self.front)[2],.015),
              (a,self.cap+.026,h-.107,.058),(a+self.bend*.34,self.cap+.011,h-.069,.05),
              (a+self.bend,self.cap,h-.042,.038),
              (mix(a,b,.54),self.cap-.008,h-.04,.04),
              (b-self.drop,self.cap,h-.042-self.slope*.48,.039),
              (b-self.drop*.36,self.cap+.018,h-.066-self.slope*.84,.054),
              (b,self.cap+.03,h-.11-self.slope,.06),
              (self.back,self.width(self.back),self.at(self.back)[2],.017)]
        if i==10:
            deck[-2]=(b,self.cap+.033,h-.068,.041)
        def line(row,s):
            z,w,y,c=row
            arch=.067 if i==2 else 0
            if z==a or z==b:
                arch=-arch if z==a else arch
            else:
                arch=0
            return [(s*w*t,y+c*lift,z+arch*(1-t*t)) for t,lift in [(1,0),(.934,.52),(.79,.81),(.43,.965),(0,1)]]
        for s,label in [(-1,'Left'),(1,'Right')]:
            door=self.m['door'+label]
            wnd=self.m['window'+label]
            mirror=self.m['mirror'+label]
            rails=[line(r,s) for r in deck]
            for j,(u,v) in enumerate(zip(rails,rails[1:])):
                if j==0 or j==7 and i!=10:
                    (pane if j==0 else self.m['glass']).strip([glass]*4,u,v,(0,1,0))
                    body.line(black,u,.011)
                    body.line(black,v,.013)
                else:
                    body.strip([roof]*4,u,v,(0,1,0))
            # Die untere Kante folgt der Gürtellinie, die obere dem Bogen.
            base=lambda z:(s*self.width(z),self.at(z)[2],z)
            top=lambda z:(s*profile(deck,z)[0],profile(deck,z)[1],z)
            foot=max(self.hinge+.012,self.front+.078)
            first=base(foot)
            glint=lambda z:(s*(profile(deck,z)[0]+.002),profile(deck,z)[1]-.019,z)
            post=self.end
            stop=b-self.post
            for u,v in zip(rails[1:7],rails[2:8]):
                u,v=u[0],v[0]
                body.face(roof,u,v,glint(v[2]),glint(u[2]),normal=(s,0,0))
            body.line(roof,[base(self.front),top(a),top(a+self.bend*.48)],.038,7)
            body.face(self.p,base(self.front),first,glint(a+.059),top(a),normal=(s,0,0))
            door.rod(black,first,glint(a+.059),.016)
            door.rod(black,base(post),glint(post),.03)
            door.rod(self.stripe,first,base(post),.014)
            front_top=[a+.059]+[v[0] for v in deck[2:7] if a+.059<v[0]<post]+[post]
            for j in range(len(front_top)-1):
                u,v=front_top[j:j+2]
                door.rod(black,glint(u),glint(v),.015)
                low1=mix(foot,post,(u-front_top[0])/(post-front_top[0]))
                low2=mix(foot,post,(v-front_top[0])/(post-front_top[0]))
                wnd.face(glass,base(low1),glint(u),glint(v),base(low2),normal=(s,0,0))
            if i==10:
                # Durchgehend geschlossener Laderaum mit einer seitlichen Schiebetür.
                body.face(self.p,base(post),glint(post),glint(b),base(self.back),normal=(s,0,0))
                body.face(self.p,glint(b),top(b),base(self.back),normal=(s,0,0))
            else:
                tail_base=self.back-self.post
                tail_top=b-self.post*.58
                rear=[post]+[v[0] for v in deck[2:7] if post<v[0]<tail_top]+[tail_top]
                for j in range(len(rear)-1):
                    u,v=rear[j:j+2]
                    u0=mix(post,tail_base,(u-post)/(tail_top-post))
                    v0=mix(post,tail_base,(v-post)/(tail_top-post))
                    self.m['glass'].face(glass,base(u0),glint(u),glint(v),base(v0),normal=(s,0,0))
                body.rod(black,base(post+.043),glint(post+.043),.026)
                if i in (3,4,7,8,9):
                    z=self.ax-.115
                    body.rod(trim,base(z+.07),glint(min(z,tail_top-.054)),.021)
                body.line(self.stripe,[base(post),base(tail_base),glint(tail_top)],.014)
                body.face(self.p,base(tail_base),glint(tail_top),top(b),base(self.back),normal=(s,0,0))
                body.rod(self.p,top(b),base(self.back),.033)
                if i in (0,1,2,3,4,7,8,9):
                    t=self.m['trim']
                    t.rod(black,top(b),base(self.back),.035)
                    t.rod(self.p,top(b-.031),base(self.back-.024),.036)
            # Spiegelkörper aus drei unterschiedlich grossen Querschnitten.
            z=foot+.116
            x,y,_=self.at(z)
            y+=.072
            x=self.spec['halfWidth']-(.111 if i==2 else .104)
            mirror.rod(black,base(z),(s*x,y-.011,z),.026)
            prev=None
            for start,w,d in [(-.078,.044,.022),(-.02,.097,.052),(.033,.102,.047),(.05,.092,.042)]:
                rim=[(s*(x+w*cos(j*tau/9)),y+d*sin(j*tau/9),z+start) for j in range(9)]
                if prev:
                    mirror.strip([self.p if j<5 else black for j in range(9)],prev+[prev[0]],rim+[rim[0]])
                else:
                    mirror.face(self.p,*rim,normal=(0,0,-1))
                prev=rim
            mirror.face(0x9eb5ca,*rim,normal=(0,0,1))
        t=self.m['trim']
        t.box(black,0,h-.132,a+.052,.187,.074,.054,.019)
        t.box(silver,0,h-.132,a+.082,.168,.058,.009,.015)
        for s in sides:
            y=self.at(self.front)[2]+.043
            t.rod(black,(s*.063,y,self.front+.014),(s*.592,y-.011,self.front+.023),.008)
            t.rod(black,(s*.136,y-.052,self.front-.061),(s*.351,y-.008,self.front+.021),.008)

    def equipment(self):
        i,m=self.i,self.m
        b,t,hood=m['body'],m['trim'],m['hood']
        a=self.rows[0][0]
        for s in sides:
            if i==0:
                # Gesickte Ansaugöffnungen in der Tür und ein getrenntes Heckgitter.
                door=m['door'+('Left' if s<0 else 'Right')]
                def vent(z,y,u=0):
                    return (s*(self.at(z)[0]+.018+u),y,z)
                door.face(black,vent(-.23,.304),vent(.438,.615),vent(.465,.32),normal=(s,0,0))
                for j in range(3):
                    door.rod(trim,vent(.022+.137*j,.362+.068*j,.005),vent(.447,.362+.068*j,.005),.011)
                door.face(self.p,vent(-.71,.245),vent(.462,.293,.025),vent(.462,.32),
                          vent(-.23,.304),normal=(s,0,0))
                for k in range(5):
                    z=-1.69+.069*k
                    hood.box(black,s*.368,self.at(z)[2]+.026,z,.174,.018,.032)
                for k in range(7):
                    z=1.432+.081*k
                    y=self.at(z)[2]+.032
                    b.box(black,s*.272,y,z,.513,.031,.065)
                    b.box(trim,s*.272,y+.016,z-.021,.513,.012,.021)
                b.box(self.p,s*.554,.906,2.024,.037,.122,.117)
                for x in (.131,.318,.499):
                    t.box(trim,s*x,.164,2.072,.021,.142,.281)
            if i in (1,3,4,7) and s<0:
                spoiler_z=self.b
                b.box(black if i in (1,3) else self.p,0,self.h-self.slope-.048,spoiler_z,
                      1.99*self.cap,.056,.204,.024)
            if i in (7,8,9,10):
                # Längsträger bzw. Leiterträger mit Füssen.
                x=s*(self.cap-.107)
                for z in (self.a+.239,self.b-.24):
                    t.box(trim,x,self.h+.007,z,.052,.069,.16,.018)
                t.box(silver if i in (7,9) else trim,x,self.h+.044,(self.a+self.b)/2,.049,.033,self.b-self.a-.33,.01)
            if i==10:
                t.box(trim,s*.95,.835,1.272,.034,.044,1.943)
                for z in (.14,1.398):
                    t.rod(trim,(s*.958,.475,z),(s*.959,1.177,z),.007)
                    t.rod(trim,(s*.959,1.177,z),(s*.89,self.h-.18,z),.007)
                # Lackierte Streifen der Schiebetür, ohne Schrift oder Firmenzeichen.
                for j,c in enumerate((0x2a526a,0x27a89a)):
                    z=.22+j*.314
                    t.face(c,(s*.949,1.28,z),(s*.915,1.69,z+.27),
                           (s*.915,1.69,z+.495),(s*.949,1.28,z+.235),normal=(s,0,0))
            if i==9:
                t.box(black,s*.903,.23,0,.131,.068,1.695,.026)
                t.box(silver,s*.96,.238,0,.022,.032,1.48,.009)
            if i in (5,6,8):
                for start,end in [(self.hinge,self.end),(self.end,self.ax-self.arch-.016)]:
                    q=m['door'+('Left' if s<0 else 'Right')] if start==self.hinge else b
                    x=self.at((start+end)*.5)[0]
                    q.box(trim,s*(x-.005),.412,(start+end)/2,.034,.042,end-start-.015,.014)
                    q.box(silver,s*(x+.011),.423,(start+end)/2,.009,.011,end-start-.015)
        if i==0:
            b.box(self.p,0,.967,2.035,1.689,.042,.178,.019)
        if i==10:
            for z in (self.a+.239,.52,self.b-.24):
                t.box(graphite,0,self.h+.068,z,1.829,.019,.068,.006)
        if i in (1,3):
            for s in sides:
                pts=[(s*.25,self.at(a)[2]+.031,a)]
                for z,_,_,y in self.rows[1:]:
                    if z>self.front: break
                    pts.append((s*.25,y+.031,z))
                for p,q in zip(pts,pts[1:]):
                    hood.face(black,p,q,(q[0]+s*.085,q[1],q[2]),(p[0]+s*.085,p[1],p[2]),normal=(0,1,0))
    def fascias(self):
        i,m=self.i,self.m
        # Jeweils eigene Kühlerform, Lamellenrichtung, Rahmung und Lichtsignatur.
        # Halbe Breite oben / unten, Höhe, Zahl der Lamellen, Typ der Frontleuchten.
        wt,wb,gh,bars,lamps=[
            (.487,.398,.133,3,'blade'),(.407,.32,.211,4,'block'),
            (.346,.397,.119,2,'round'),(.381,.51,.209,6,'fork'),
            (.306,.263,.158,-9,'blade'),(.327,.3,.221,-10,'twin'),
            (.412,.447,.188,3,'block'),(.372,.418,.236,5,'fork'),
            (.296,.287,.224,-7,'block'),(.392,.387,.241,-7,'round'),
            (.428,.476,.195,4,'block')][i]
        b=m['body']
        f=m['frontBumper']
        r=m['rearBumper']
        z=-self.L+.06
        low=self.floor
        w,h,y=self.at(z)
        # Abgerundeter Stossfänger mit unterer Lippe und seitlichen Einsätzen.
        def bumper(mesh,side):
            width,sh,cy=self.at(-z*side)
            upper=low+(.217 if i==0 else .293 if i in (9,10) else .279)
            cuts=[(-1,.075),(-.932,.032),(-.81,.012),(-.45,.002),(0,0),
                  (.45,.002),(.81,.012),(.932,.032),(1,.075)]
            last=None
            for t,dy in cuts:
                x=t*(width+.055)
                v=self.L-dy
                line=[(x*scale,y,side*(v-d)) for scale,y,d in [
                    (.91,low,.096),(.982,low,.017),(1,low+.034,.004),
                    (.993,low+.066,.021),(.991,upper-.05,.014),(.974,upper-.013,.03),
                    (.94,upper,.113)]]
                if last:
                    c=trim if i in (9,10) else self.p
                    mesh.strip([black,trim,trim,c,c,c],last,line,(0,0,side))
                last=line
            # Zierfuge, Ausschnitte und Kennzeichenhalter.
            mesh.box(black,0,upper+.003,side*(self.L-.057),1.77*width,.011,.026)
            plateY=upper-(.091 if side<0 else .101)
            length=.332 if side<0 else .482
            mesh.box(black,0,plateY,side*(self.L-.008),length+.025,.123,.012,.009)
            mesh.pivot=(0,plateY,side*(self.L-.001))
        bumper(f,-1)
        bumper(r,1)
        # Obere Kühlerkante knapp unter der Motorhaube.
        gy=(low+.118 if i==0 else h-.058-gh/2)
        grill=f if i==0 else b
        def grille(x,y,z,a,bw,r,c):
            grill.face(c,(x-a,y+r,z),(x+a,y+r,z),(x+bw,y-r,z),(x-bw,y-r,z),normal=(0,0,-1))
        depth=z-(.044 if i==0 else .009)
        grille(0,gy,depth,wt+.016,wb+.016,gh*.5+.016,self.stripe)
        grille(0,gy,depth-.002,wt,wb,gh*.5,black)
        for j in range(1,abs(bars)+1):
            v=j/(abs(bars)+1)
            c=silver if i in (5,6,8) else graphite
            if bars>0:
                grill.box(c,0,gy+gh*(v-.5),depth-.006,2*mix(wb,wt,v)-.018,.012,.006)
            else:
                x=(v*2-1)*min(wt,wb)
                grill.box(c,x,gy,depth-.006,.011 if i!=9 else .043,gh-.009,.005)
        # Die flachen Leuchten haben einen weiteren äusseren Punkt.
        for s,label in [(-1,'Left'),(1,'Right')]:
            head,tail=m['head'+label],m['tail'+label]
            flash=m['signal'+label]
            x=(wt+w)/2
            if i==0: x=.569
            y=h-(.111 if i==0 else .112)
            width=.439 if i==0 else w-wt-.058
            if lamps in ('round','twin'):
                n=2 if lamps=='twin' else 1
                radius=min(width/(n*2.23),.132)
                for j in range(n):
                    xx=s*(x+(j-(n-1)/2)*radius*2.15)
                    for j,(k,c) in enumerate([(1.14,self.stripe),(1,black),(.89,silver),(.68,white),(.44,0xd0e5f6)]):
                        d=z-.011-j*.006
                        head.rod(c,(xx,y,d+.006),(xx,y,d),radius*k,14)
                head.box(0xc36a15,s*(x+.051),y-.146,z-.009,.112,.04,.013,.011)
                flash.box(amber,s*(x+.051),y-.146,z-.018,.102,.034,.017,.011)
            else:
                height=.121 if lamps=='block' else .092 if lamps=='fork' else .078
                slope=(.002 if lamps=='block' else .055 if lamps=='fork' else .042)
                def patch(part,c,left,right,bottom,top,depth):
                    def pt(u,v):
                        return (s*(x+width*u),y+slope*u+v*height*(1+.46*u),z-depth)
                    part.face(c,pt(left,bottom),pt(left,top),pt(right,top),pt(right,bottom),normal=(0,0,-1))
                patch(head,black,-.546,.54,-.72,.65,.006)
                patch(head,graphite,-.503,.485,-.51,.49,.009)
                patch(head,white,-.48,.391,.166,.434,.011)
                if lamps=='fork':
                    patch(head,white,-.48,-.39,-.53,.29,.012)
                    patch(head,white,-.48,.156,-.514,-.318,.013)
                else:
                    for j in range(2 if i==0 else 3):
                        x0=-.448+j*(.418 if i==0 else .272)
                        patch(head,0xc4d1dc,x0,x0+(.389 if i==0 else .24),-.42,.167,.012)
                patch(head,0xaa5213,.399,.49,-.46,.44,.014)
                patch(flash,amber,.399,.49,-.46,.44,.016)
            if i in (0,3,4,7,9):
                # Seitliche Signalleiste oberhalb des vorderen Radbogens.
                u=z+.195
                x0=self.at(u)[0]
                b.rod(0xdf751b,(s*(x0+.004),h-.089,u),(s*(x0+.012),h-.089,u+.116),.014)
            # Untere Luftkanäle und Nebelleuchten.
            bx=s*(w*.726)
            fy=low+(.115 if i==0 else .141)
            f.box(black,bx,fy,z-.035,.221 if i==0 else .239,.11,.031,.024)
            if i in (0,1,3,4,7):
                for j in range(2):
                    f.box(graphite,bx,fy-.021+.042*j,z-.049,.211,.009,.009)
            else:
                f.rod(silver,(bx,fy,z-.048),(bx,fy,z-.056),.042,10)
            # Längs- und Hochformat der Heckleuchten wechseln mit der Karosserie.
            ww,sh,y=self.at(-z)
            tx=.714*ww
            ty=sh-.139
            if i in (2,8,9,10):
                th,tw=[(.302,.146),(.544,.139),(.246,.225),(.681,.129)][(2,8,9,10).index(i)]
                tx=ww-.094
                ty=sh-.15+th*.24
            else:
                tw,th=[(.472,.148),(.279,.186),None,(.321,.152),(.387,.117),
                       (.413,.119),(.477,.154),(.435,.098)][i]
            if i in (0,3,6) and s<0:
                b.box(black,0,ty,-z+.003,tx*2+.07,th+.026,.015,.009)
            depth=.231 if i in (8,10) else .075
            b.box(self.p,s*tx,ty,-z-depth/2,tw+.034,th+.035,depth+.006,.018)
            tail.box(0x5c0a18,s*tx,ty,-z+.011,tw+.023,th+.019,.028,.014)
            count=3 if i in (3,6,9,10) else 2
            for j in range(count):
                k=(j+.5)/count-.5
                tail.box(red,s*tx,ty+k*th,-z+.028,tw-.013,th/count-.014,.012,.008)
                tail.box(0xf63030,s*tx,ty+k*th+.009,-z+.036,tw-.028,.011,.006)
            flash.box(amber,s*(tx+tw*.342),ty,-z+.04,tw*.191,.039,.012)
            m['reverse'].box(white,s*(tx-tw*.35),ty-.022,-z+.04,tw*.212,.047,.013)
            # Klappenfuge, schmale Reflektoren und hinterer Diffusor.
            offset=tx-.5*tw-.044
            b.line(black,[(s*offset,ty-.019,-z+.004),(s*offset,low+.332,-z+.004),
                          (s*(offset-.059),low+.3,-z+.004),(0,low+.3,-z+.004)],.005)
            r.box(0x8d101c,s*(ww*.719),low+.17,-z+.048,.142,.027,.009,.006)
            if i in (0,1,3,4,7):
                r.box(trim,s*.286,low+.037,-z+.042,.57,.082,.019,.02)
            if i in (1,2,3,4,7,8,9) and s<0:
                bx=self.back
                by=self.at(bx)[2]+.039
                b.rod(black,(.152,by,bx+.014),(-.366,by,bx+.012),.011)
                b.rod(trim,(.152,by-.045,bx+.022),(-.092,by,bx+.019),.013)
            if i in (5,6,8):
                b.box(chrome,s*tx,ty-th/2-.025,-z+.012,tw+.025,.021,.019,.006)
            if s<0 or i in (0,3,5,6,7,9):
                for dx in ([-.059,.059] if i in (0,3,7) else [0]):
                    gx=s*(ww*.636+dx)
                    r.rod(silver,(gx,low+.057,-z-.139),(gx,low+.057,-z+.047),.053,12)
                    r.rod(black,(gx,low+.057,-z+.047),(gx,low+.057,-z+.05),.041,12)
        if i==10:
            b.box(trim,0,(self.h+low)/2,-z+.006,.016,self.h-low-.078,.019)
            b.box(black,-.132,1.03,-z+.022,.155,.049,.032,.011)
        else:
            b.box(self.stripe,0,self.at(-z)[1]-.164,-z+.017,.41,.032,.029,.009)

    def interior(self):
        i,spec=self.i,self.spec
        t=self.m['trim']
        x,y,z=abs(spec['seatX']),spec['seatY'],spec['seatZ']
        seat=0x8e4d2e if i in (0,5) else 0x66534a if i==6 else 0x292f39
        insert=0xbd7950 if i in (0,5) else 0x515663 if i!=6 else 0xaf967b
        dash=y+(.233 if i==0 else .25)
        t.box(black,0,self.floor+.025,z,1.43,.056,1.82)
        t.box(trim,0,dash-.103,z-.702,1.473,.229,.373,.066)
        t.box(black,0,dash,z-.676,1.51,.058,.338,.027)
        t.box(silver,0,dash-.069,z-.513,1.315,.014,.019)
        t.box(black,0,dash-.038,z-.496,.268,.151,.037,.018)
        t.box(0x35576a,0,dash-.034,z-.471,.211,.122,.012,.012)
        t.box(trim,0,y-.044,z-.137,.212,.185,.886,.039)
        t.rod(silver,(0,y,z-.245),(0,y+.149,z-.223),.014)
        t.box(black,0,y+.147,z-.224,.063,.067,.056,.022)
        for s in sides:
            t.box(seat,s*x,y-.093,z-.106,.482,.133,.519,.059)
            t.box(insert,s*x,y-.028,z-.117,.34,.03,.451,.011)
            t.box(seat,s*x,y+.177,z+.163,.476,.473,.133,.082)
            t.box(insert,s*x,y+.171,z+.099,.31,.367,.038,.041)
            for sign in sides:
                t.box(seat,s*x+.191*sign,y+.158,z+.101,.077,.401,.068,.036)
                t.rod(silver,(s*x+.071*sign,y+.348,z+.169),(s*x+.071*sign,y+.502,z+.169),.012)
            t.box(seat,s*x,y+.49,z+.173,.287,.196,.139,.051)
            if i not in (0,10):
                t.box(seat,s*x,y+.12,z+.988,.65,.487,.17,.061)
                t.box(seat,s*x,y+.39,z+1.018,.251,.149,.111,.044)
        # Drehbares Dreispeichenlenkrad mit Lenksäule und Instrumententräger.
        wheel=self.m['steering']
        wy,wz=(y+.28,z-.375) if i==0 else (y+.315,z-.42)
        wheel.pivot=(-x,wy,wz)
        t.rod(trim,(-x,wy-.064,wz-.215),wheel.pivot,.045,8)
        t.box(black,-x,wy-.024,wz-.174,.34,.126,.085,.047)
        for s in sides:
            xx=-x+s*.073
            t.rod(silver,(xx,wy,wz-.144),(xx,wy,wz-.131),.05,12)
            t.rod(black,(xx,wy,wz-.131),(xx,wy,wz-.129),.046,12)
            t.rod(red,(xx,wy,wz-.124),(xx+.018,wy+.033,wz-.124),.004)
        wheel.box(trim,-x,wy,wz,.112,.089,.057,.022)
        def grip(a):
            return (-x+.157*cos(a),wy+.154*sin(a),wz-.031*sin(a))
        for a in (0,pi,pi*1.5):
            wheel.rod(graphite,wheel.pivot,grip(a),.023,6,.016)
        wheel.line(black,[grip(j*tau/20) for j in range(21)],.016,6)
def road_wheel(variant):
    """Gemeinsame Räder, X ist die Radachse. Nennradius 31,5 cm."""
    m=Mesh()
    lip=[.222,.197,.208][variant]
    ring=[(-.106,0),(-.106,.269),(-.092,.304),(-.067,.315),(-.041,.315),
          (-.034,.31),(-.027,.315),(.027,.315),(.034,.31),(.041,.315),
          (.071,.315),(.093,.303),(.104,.282),(.106,lip+.023),(.108,lip+.008),
          (.11,lip),(.106,lip-.011),(.075,lip-.018),(.043,lip-.023),
          (.043,.143),(.065,.14),(.066,.066),(.092,.058),(.098,0)]
    colors=[black,rubber,0x222428,rubber,black,black,rubber,black,black,rubber,rubber,
            0x242529,rubber,rubber,silver,chrome,graphite,trim,black,graphite,silver,trim,graphite]
    def p(x,r,a,off=0):
        return x,r*cos(a)-off*sin(a),r*sin(a)+off*cos(a)
    n=32
    for j in range(n+1):
        a=tau*j/n
        row=[p(x,r,a) for x,r in ring]
        if j:
            m.strip(colors,last,row)
        last=row
        if j%2:
            m.rod(trim,p(.066,.127,a),p(.069,.127,a),.006,4)
    count=[5,6,8][variant]
    for j in range(count):
        a=tau*j/count
        for k in sides if variant==0 else (1,):
            def span(r,twist,w,x):
                return [p(x-d,r,a+twist,o) for d,o in
                        [(.019,-w),(0,-w*.73),(0,w*.73),(.019,w),(.019,-w)]]
            hub=span(.045,k*.04,.018,.103)
            mid=span(.117,k*.16,.013 if variant==0 else .024,.112)
            end=span(lip-.009,k*(.325 if variant==0 else .221),.014 if variant==0 else .026,.104)
            for u,v in ((hub,mid),(mid,end)):
                m.strip([graphite,chrome,silver,trim],u,v)
    m.rod(silver,(.077,0,0),(.108,0,0),.053,16)
    m.rod(trim,(.107,0,0),(.11,0,0),.023,12)
    for j in range(5):
        a=tau*j/5
        m.rod(black,p(.106,.038,a),p(.112,.038,a),.009,6)
    return m

def motorcycle():
    # Bestehende Mechanik übernehmen, Doppelflächen verschweissen und die
    # Verkleidung für unabhängige Kontakte an Spiegeln und Leuchten zerlegen.
    m=defaultdict(Mesh)
    names={'Sportverkleidung':'body','Windschild':'windshield','Bremsleuchte':'tailLeft',
           'Seitenständer':'stand','Vordergabel':'fork','Vorderrad':'front','Hinterrad':'rear'}
    for mesh in source['bike']:
        pos,col=mesh['position'],mesh['color']
        for i in range(0,len(pos),9):
            points=[pos[j:j+3] for j in range(i,i+9,3)]
            x,y,z=(sum(row)/3 for row in zip(*points))
            name=names[mesh['name']]
            if name=='body':
                if abs(x)>.219 and y>.961 and z>.456:
                    name='mirrorLeft' if x>0 else 'mirrorRight'
                elif all(p[2]>.891 and .848<p[1]<.987 for p in points):
                    continue  # Die eckigen Lampen werden durch die neue Frontmaske ersetzt.
                elif (.075<abs(x)<.204 and .177<y<.559 and z<-.193
                      and min(p[2] for p in points)<-.61):
                    name='swing'
            m[name].face(col[i:i+3],*points)
    # Gefräste Kühlschlitze, Rippen am Motordeckel, Leitungen und Lüftung.
    g=m['trim']
    for s in sides:
        # Zweiteilige Linsen unter einem separaten, schräg ansteigenden LED-Band.
        head=m['headLeft' if s>0 else 'headRight']
        def lens(part,c,offset,pts):
            part.face(c,*[(s*x,y,.981-.54*(y-.824)+offset) for x,y in pts],normal=(0,.54,1))
        lens(m['body'],black,.003,[(.003,.855),(.117,.865),(.167,.927),(.17,.985),(.019,.944)])
        lens(head,0x56697b,.005,[(.017,.872),(.111,.882),(.159,.945),(.023,.922)])
        lens(head,white,.006,[(.023,.881),(.091,.89),(.128,.934),(.025,.913)])
        lens(head,0xbde1ff,.009,[(.022,.932),(.154,.966),(.16,.978),(.02,.946)])
        lens(m['body'],red,.004,[(0,.855),(.018,.945),(.001,.995)])
        # Kurze Seitenflügel und Kiemen mit hellen Vorderkanten.
        lobe=[(s*.218,.828,.55),(s*.299,.793,.64),(s*.287,.806,.805),(s*.198,.843,.79)]
        m['body'].face(black,*lobe,normal=(0,1,0))
        m['body'].face(0xc2121e,lobe[1],lobe[2],(s*.272,.763,.757),(s*.289,.77,.65),normal=(s,0,0))
        g.rod(white,lobe[2],lobe[3],.005)
        # Eloxierte Einsteller am Gabelkopf und Luftschlitze hinter dem Tank.
        for j in range(3):
            y=.788+.024*j
            g.rod(black,(s*.19,y,-.795),(s*.194,y-.035,-.708),.007)
        g.rod(0xb37f36,(s*.102,.981,.44),(s*.102,1.004,.44),.022,8)
        for j in range(4):
            z=.018*j-.13
            g.rod(trim,(s*.172,.254,z),(s*.146,.203,z+.046),.008)
        for j in range(3):
            z=.147+j*.049
            g.rod(black,(s*(.244+j*.003),.512+j*.014,z),
                   (s*.259,.663+j*.012,z+.081),.011,6,.004)
            g.rod(silver,(s*(.249+j*.003),.512+j*.014,z+.008),
                   (s*.262,.602+j*.012,z+.057),.003,5)
        for j in range(8):
            y=.411+.089*sin(j*tau/8)
            z=-.046+.089*cos(j*tau/8)
            g.rod(0xd1d6d9,(s*.202,y,z),(s*.214,y,z),.007,6)
        g.line(black,[(s*.114,.438,.514),(s*.117,.666,.445),(s*.123,.869,.379),
                      (s*.238,.982,.42)],.008,6)
        g.face(white,(s*.23,.45,.147),(s*.242,.515,.21),(s*.243,.52,.24),(s*.239,.46,.183),normal=(s,0,0))
    for j in range(8):
        a=tau*j/8
        x,z=.043*cos(a),.198+.043*sin(a)
        g.rod(silver,(x,1.015,z),(x,1.019,z),.003,6)
    m['front'].pivot=(0,.315,.71)
    m['rear'].pivot=(0,.315,-.71)
    m['stand'].pivot=(-.177,.362,-.168)
    m['fork'].pivot=(0,0,.505)
    swing=m['swing']
    swing.pivot=(0,.44,-.133)
    # Kurzer Hinterradkotflügel mit Haltebügel, an der Schwinge befestigt.
    for j in range(12):
        a=-.22+j*.108
        row=[(x,.315+r*cos(a),-.71+r*sin(a)) for x,r in
             [(-.107,.31),(-.085,.327),(-.061,.343),(.061,.343),(.085,.327),(.107,.31)]]
        if j:
            swing.strip([trim,black,trim,black,trim],last,row)
        last=row
    for s in sides:
        swing.rod(trim,(s*.143,.392,-.431),(s*.096,.555,-.493),.012)
    # Kontrollschildhalter an der Sitzbank.
    g.rod(black,(0,.784,-.934),(0,.645,-.984),.017)
    return m

def build(parts,name):
    group=bpy.data.objects.new(name,None)
    bpy.context.collection.objects.link(group)
    for key,part in parts.items():
        if not part.faces: continue
        if key in ('glass','windshield','windowLeft','windowRight'):
            kind='Glas'
        elif key in ('trim','fork','stand','front','rear','steering','brake','swing') or key.startswith('wheel'):
            kind='Technik'
        else:
            kind='Lack'
        obj=part.build(name+'_'+key,kind)
        obj.parent=group
    return group

sys.path.insert(0,str(Path(__file__).resolve().parent))
from foxbody.game import build_parts
import studioCars
mustang,mustang_wheel=build_parts(Mesh,source['cars'][0])
vehicles=[build(mustang,'Auto0')]
studies={}
for i,car in enumerate(source['cars'][1:],1):
    if car.get('model'):
        meshes=studioCars.build_parts(Mesh,car,car['cabin'])
        for key in ('wheel','brake'):
            studies[key+car['model']]=meshes.pop(key)
    else:
        meshes=Car(i,car).m
    vehicles.append(build(meshes,'Auto'+str(i)))
vehicles.append(build(motorcycle(),'Moto'))
brake=Mesh()
brake.box(0xe13317,.074,.011,.128,.021,.108,.044,.01)
brake.box(0x912115,.069,.011,.149,.026,.083,.017,.01)
parts=build({'wheel0':mustang_wheel,'wheel1':road_wheel(1),'wheel2':road_wheel(2),
             'brake':brake,**studies},'Teile')
bpy.ops.export_scene.gltf(filepath=str(out/'vehicles.glb'),export_format='GLB',export_animations=False,
                          export_vertex_color='ACTIVE',export_materials='EXPORT',
                          export_texcoords=False,export_normals=True)
if '--preview' not in sys.argv:
    sys.exit(0)

# Kontrollaufnahme als Matrix im einheitlichen Massstab. Nur die lokalen
# Vorschauen enthalten das Arrangement, die Beleuchtung und den Studioboden.
scene=bpy.context.scene
parts.hide_render=True
for i,obj in enumerate(vehicles):
    if obj.name=='Moto':
        obj.rotation_euler.z=pi
    else:
        car=source['cars'][i]
        if i:
            bpy.data.objects[obj.name+'_distant'].hide_render=True
            bpy.data.objects[obj.name+'_distantBrake'].hide_render=True
        for side in sides:
            for end in sides:
                name='Teile_wheel'+(car.get('model') or str(0 if not i else 1+car['variant']))
                wheel=bpy.data.objects[name].copy()
                wheel.parent=obj
                wheel.location=xyz((side*car['halfTrack'],car['tyreRadius'],end*car['wheelbase']/2))
                wheel.scale=(side,1,1) if not i or car.get('model') else (side,car['tyreRadius']/.315,car['tyreRadius']/.315)
                bpy.context.collection.objects.link(wheel)
    obj.location=((i%4-1.5)*5.59,(1.5-i//4)*7.76,0)
    obj.rotation_euler.z+=-.89+pi if '--rear' not in sys.argv else .89
for obj in parts.children: obj.hide_render=True
bpy.ops.mesh.primitive_plane_add(size=80)
floor=bpy.context.object
mat=bpy.data.materials.new('Studio')
mat.diffuse_color=(.32,.366,.445,1)
floor.data.materials.append(mat)
bpy.ops.object.camera_add(location=(0,-21,11.46))
cam=bpy.context.object
cam.rotation_euler=(Vector((0,0,.65))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO'
cam.data.ortho_scale=28
scene.camera=cam
scene.world=bpy.data.worlds.new('Himmel')
scene.world.color=(.65,.71,.82)
for pos,power,radius in [((-4,-5,10),2700,6),((3,4,6),1700,4)]:
    bpy.ops.object.light_add(type='AREA',location=pos)
    light=bpy.context.object
    light.data.energy=power
    light.data.shape='DISK'
    light.data.size=radius
scene.render.engine='CYCLES'
scene.cycles.samples=5
scene.cycles.use_denoising=True
scene.render.resolution_x=1920
scene.render.resolution_y=1050
scene.render.resolution_percentage=100
scene.render.filepath=str(out/('Heck.png' if '--rear' in sys.argv else 'Front.png'))
bpy.ops.render.render(write_still=True)

