"""V-Rod Custom nach dem übergebenen Seitenbild. Ausführung in Blender 5.3.

Lokale Spielkoordinaten in Metern. Die Front zeigt nach +Z, die Höhe nach +Y.
Die editierbare Fassung und der Spielexport benutzen dieselben Bauteile.
"""
from pathlib import Path
from math import pi, tau, cos, sin
from mathutils import Vector, Matrix
import bpy
import sys

bpy.ops.wm.read_factory_settings(use_empty=True)
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from foxbody.geometry import Part, material, steps, mix, black, rubber, chrome, silver, mirror, SIDES

OUT = Path(__file__).resolve().parents[2] / '.tools' / 'BerneggVehicles'
OUT.mkdir(exist_ok=True, parents=True)
R, AXLE, COLUMN = .335, .83, .398
pivots = dict(front=(0,R,AXLE), rear=(0,R,-AXLE), fork=(0,0,COLUMN),
              swing=(0,.407,-.271), stand=(-.171,.238,-.105))
follows = ('front', 'mirrorLeft', 'mirrorRight', 'headLeft', 'headRight', 'windshield')
paint = material('Titansilber', 'a9afb9', .68,.27,.45)
lip = material('Mattaluminium', '707882', .73,.37)
bar = material('Stahlrohr · schwarz', '161a21', .52,.199,.27)
rim = material('Felgen · Rauchschwarz', '20232a', .47,.245,.17)
steel = material('Guss · anthrazit', '393c43', .42,.345)
pipe = material('Krümmer · Graphit', '2d3034', .47,.385)
leather = material('Sitz · Nappaleder', '282830', .01,.495)
stitch = material('Keder', '636775', .02,.49)
tyre = material('Kautschuk', '27292e', .02,.59)
discs = material('Bremsscheiben', 'cdd1d6', .79,.32)
bronze = material('Titan · warm', 'a18a6a', .72,.29)
red = material('Karminrot', 'e40d27', .33,.26,.35)
garnet = material('Granatrot', '8e1222', .2,.4)
yellow = material('Schwefelgelb', 'ffee24', .22,.3)
smoke = material('Rauchglas', '455367', .2,.14,.22,.32)
light = material('Tagfahrlicht', 'e6f6ff', .2,.13)
brake = material('Schlusslicht', 'f21318', .16,.2)
for mat, strength in [(light,2.5), (brake,1.4)]:
    node = mat.node_tree.nodes.get('Principled BSDF')
    node.inputs['Emission Color'].default_value = mat.diffuse_color
    node.inputs['Emission Strength'].default_value = strength

parts = []

def section(key, label):
    m = Part()
    parts.append((key, label, m))
    return m

def ring(x, y, z, r, a):
    return (x, y+r*cos(a), z+r*sin(a))

def radial(m, y, z, profile, count=40, start=0, end=tau):
    """Rotationsprofil um die Querachse, je eine Farbe pro Intervall."""
    angles = steps(count, start, end)
    prev = None
    for x,r,mat in profile:
        row = [ring(x,y,z,r,a) for a in angles]
        if prev:
            m.grid(mat,[prev,row])
        prev = row

def cap(m, mat, p, q, r, n=10):
    m.pipe(mat, [p,q], r, n)

def bolt(m,s,x,y,z,r=.006):
    cap(m, silver, (s*x,y,z), (s*(x+.004),y,z), r, 6)
    if r>.008:
        cap(m, steel, (s*(x+.004),y,z), (s*(x+.005),y,z), .55*r, 6)

def shell(m, mat, profiles):
    """Querschnitt mit eingezogenem Boden und weichen Schultern."""
    outline = [(-.68,0),(.68,0),(.91,.065),(1,.26),(.99,.58),(.91,.77),
               (.72,.912),(.43,.979),(0,1),(-.43,.979),(-.72,.912),
               (-.91,.77),(-.99,.58),(-1,.26),(-.91,.065)]
    m.loft(mat, [[(x*w,mix(low,top,t),z) for x,t in outline]
                 for z,w,low,top in profiles])

def panel(m, mat, side, centre, contour, rows):
    """Seitenteil mit umlaufendem Falz. Koordinaten in der Reihenfolge Z,Y."""
    z0,y0 = centre
    loops = [[(side*x,mix(y0,y,t),mix(z0,z,t)) for z,y in contour] for x,t in rows]
    if (Vector(loops[0][1])-Vector(loops[0][0])).cross(Vector(loops[0][-1])-Vector(loops[0][0])).x*side<0:
        for loop in loops:
            loop.reverse()
    m.loft(mat,loops)

def wheel(front):
    key = 'front' if front else 'rear'
    name = 'Vorderrad' if front else 'Hinterrad'
    m = section(key,name+' · Reifen')
    z = AXLE if front else -AXLE
    w = .069 if front else .133
    lipw = w*.883
    profile = [(0,R),(.234,R-.002),(.52,.326),(.765,.311),(.931,.291),(1,.269),
               (.992,.252),(.919,.24),(.885,.236)]
    radial(m,R,z,[(w*s*x,r,tyre) for s in SIDES
                  for x,r in (profile[:0:-1] if s<0 else profile)],56)
    for s in SIDES:
        # Pfeilförmige Einschnitte folgen der Reifenschulter.
        for i in range(28):
            a = tau*(i+(s+1)*.23)/28
            lanes = []
            for j,(x,r) in enumerate(profile[1:6]):
                t = a+(.003,.033,.088,.122,.136)[j]
                u = (.002,.018,.027,.021,.001)[j]
                lanes.append([ring(s*(x*w+.0007),R,z,r+.001,t+k*u) for k in SIDES])
            m.grid(black,lanes,flip=s<0)

    m = section(key,name+' · Tiefbett und Felgenband')
    radial(m,R,z,[(-lipw,.236,None),(lipw,.236,rim),(lipw,.211,rim),
                  (-lipw,.211,rim),(-lipw,.236,rim)],48)
    for s in SIDES:
        x = s*lipw
        radial(m,R,z,[(s*.023,.206,None),(x,.21,steel),(x+s*.009,.215,rim),
                      (x+s*.009,.226,rim),(x+s*.009,.231,red),(x+s*.009,.235,rim),
                      (x+s*.006,.239,lip),(x,.239,rim)],48)
        for i in range(11):
            a = -.51+i*.084
            m.face(yellow,[ring(x+s*.01,R,z,r,t) for r,t in
                    [(.206,a),(.206,a+.051),(.228,a+.108),(.228,a+.055)]],(s,0,0))
        a = -.51+11*.084
        m.face(yellow,[ring(x+s*.01,R,z,r,t) for r,t in [(.206,a),(.206,a+.11),(.228,a+.061)]],(s,0,0))

    m = section(key,name+' · Turbinenspeichen')
    cap(m,rim,(-w,R,z),(w,R,z),.064,24)
    for i in range(7):
        a = tau*i/7
        rows = [(.042,.006,.46,.038),(.093,.009,.397,.028),
                (.169,.148,.253,.021),(.208,.227,.29,.024),(.218,.23,.31,.027)]
        # Gegenläufig gewölbte, breite Schaufeln.
        loops = [[ring(d*x,R,z,r,a+t+b*h) for x,b in
                  [(-1,-.86),(-.74,-1),(.74,-1),(1,-.86),(1,.86),(.74,1),(-.74,1),(-1,.86)]]
                 for r,t,h,d in rows]
        m.loft(rim,[row[::-1] for row in loops])
        for s in SIDES:
            m.grid(steel, [[ring(d*s*1.023,R,z,r,a+t+b*h) for b in (-.87,-.74)]
                           for r,t,h,d in rows],flip=s>0)
    m = section(key,name+' · Bremsscheiben')
    for s in SIDES:
        if s>0 and not front:
            continue
        x = s*(.079 if front else .142)
        radius = .16 if front else .143
        # Schwimmend gelagerte Wave-Scheibe mit schmalen Stegen und Bohrungen.
        n = 12
        for i in range(n):
            a = tau*i/n
            outline = []
            for t, dr, di in [(0,0,0),(.19,0,0),(.32,.009,.006),(.68,.009,.006),(.81,0,0),(1,0,0)]:
                b = a+t*tau/n
                outer, inner = radius-dr,radius-.034-di
                outline.append([ring(x+s*dx,R,z,r,b) for dx,r in
                               [(-.004,inner),(-.004,outer),(.004,outer),(.004,inner),(-.004,inner)]])
            m.grid(discs,outline,flip=s<0)
            for j in range(2):
                b = a+j*pi/n
                _,y0,z0 = ring(x,R,z,radius-(.012 if j==0 else .029),b)
                m.face(steel,[ring(x+s*.0046,y0,z0,.0046,tau*k/7) for k in range(7)],(s,0,0))
            if i%2==0:
                m.loft(steel,[[ring(x+dx,R,z,r,a+t) for dx,t in
                     [(-.005,.14),(.005,.14),(.005,-.14),(-.005,-.14)]]
                     for r in [.047,radius-.029]])
                _,yy,zz = ring(x,R,z,radius-.032,a)
                bolt(m,s,abs(x)+.004,yy,zz,.009)
        cap(m,steel,(x-s*.03,R,z),(x+s*.008,R,z),.056,18)
        cap(m,rim,(x+s*.008,R,z),(x+s*.016,R,z),.046,18)
    if not front:
        radial(m,R,z,[(.141,.096,None),(.167,.096,steel),(.167,.113,lip),
                       (.141,.113,bar),(.141,.096,steel)],32)
        for j in range(6):
            t = j*tau/6
            cap(m,steel,ring(.151,R,z,.038,t),ring(.151,R,z,.104,t+.17),.014)

def rear():
    m = section('swing','Schwinge und Riemenantrieb')
    for s in SIDES:
        cap(m,bar,(s*.187,R,-AXLE),(s*.147,.407,-.271),[.039,.049],12)
        cap(m,bar,(s*.187,R,-AXLE),(s*.159,.513,-.426),.019)
        cap(m,steel,(s*.159,.513,-.426),(s*.147,.407,-.271),.024)
        cap(m,rim,(s*.191,R,-AXLE),(s*.225,R,-AXLE),.032)
        bolt(m,s,.225,R,-AXLE,.019)
    for s in SIDES:
        m.box(rubber,(.152,.376+s*.093,-.575),(.029,.013,.518),
              rot=Matrix.Rotation(-.157+.075*s,3,'X'))
    cap(m,steel,(.12,.417,-.313),(.169,.417,-.313),.068,18)
    cap(m,bar,(.169,.417,-.313),(.18,.417,-.313),.058,18)
    bolt(m,1,.18,.417,-.313,.022)
    m.pipe(rim,[(.154,.459,-.866),(.154,.483,-.668),(.154,.503,-.487)],.022,8)
    m.box(steel,(-.147,.423,-.763),(.043,.098,.11),.016)
    m = section('trim','Federbeine mit Verstellringen')
    for s in SIDES:
        a = Vector((s*.19,.376,-.811))
        b = Vector((s*.163,.607,-.582))
        for mat,t0,t1,w in [(silver,0,1,.014),(bar,.05,.28,.034),(bar,.54,.93,.043),
                            (lip,.27,.302,.035),(steel,.51,.56,.041),(lip,.824,.863,.044)]:
            cap(m,mat,a.lerp(b,t0),a.lerp(b,t1),w,12)
        axis = (b-a).normalized()
        u = Vector((1,0,0))
        v = u.cross(axis).normalized()
        m.pipe(steel,[a.lerp(b,.256+.32*t)+.034*(u*cos(9*pi*t)+v*sin(9*pi*t))
                      for t in steps(40)],.006,5)
        for x,y,z in (a,b):
            cap(m,bar,(x-s*.022,y,z),(x+s*.03,y,z),.032)
            bolt(m,s,abs(x)+.03,y,z,.014)
    m = section('body','Kurzheck und Kotflügel')
    shield = [(-.976,.132,.647,.685),(-.967,.147,.656,.696),(-.916,.16,.667,.71),
              (-.834,.166,.676,.727),(-.736,.172,.658,.73),(-.646,.17,.602,.721),
              (-.559,.149,.57,.687),(-.494,.123,.564,.616)]
    shell(m,paint,shield)
    for s in SIDES:
        m.pipe(lip,[(s*.91*w,mix(lo,hi,.078),z) for z,w,lo,hi in shield],.003,6)
        m.pipe(bar,[(s*.167,.59,-.57),(s*.164,.528,-.413),(s*.142,.477,-.352)],.019,8)
    m.box(black,(0,.657,-.974),(.245,.037,.022),.01)
    m = section('tailLeft','Schluss- und Bremslicht')
    m.pipe(brake,[(-.113,.656,-.982),(-.076,.658,-.988),(0,.659,-.991),
                  (.076,.658,-.988),(.113,.656,-.982)],[.005,.009,.009,.009,.005],8)
    m = section('trim','Einzelsitz und Keder')
    pad = [(-.608,.132,.609,.708),(-.577,.149,.596,.725),(-.55,.156,.586,.728),
           (-.526,.15,.581,.716),(-.502,.143,.58,.688),(-.472,.137,.575,.659),
           (-.438,.132,.577,.649),(-.369,.132,.58,.645),(-.293,.124,.585,.649),
           (-.234,.119,.592,.66),(-.209,.1,.612,.677)]
    shell(m,leather,pad)
    for i in range(5):
        z,w,lo,hi = pad[i+2]
        m.pipe(rubber,[(s*w,mix(lo,hi,t),z) for s,t in
                        [(-.71,.92),(-.43,.981),(0,1),(.43,.981),(.71,.92)]],.0017,5)
    for s in SIDES:
        m.pipe(stitch,[(s*w*.72,mix(lo,hi,.914),z) for z,w,lo,hi in pad],.0023,5)
        m.pipe(bar,[(s*.154,.584,-.62),(s*.152,.575,-.457),(s*.142,.573,-.292),
                    (s*.131,.609,-.229)],.016,9)
        panel(m,paint,s,(-.399,.52),[(-.513,.55),(-.334,.55),(-.31,.539),
              (-.294,.471),(-.301,.462),(-.486,.529)],[(.121,1),(.156,.96),(.163,.87)])
        for i in range(4):
            m.box(steel,(s*.12,.422+.024*i,-.488),(.037,.015,.173-.015*i))

def chassis():
    m = section('trim','Rohrrahmen')
    for s in SIDES:
        tube = [(s*x,y,z) for z,y,x in [(-.122,.142,.145),(-.207,.152,.149),(-.234,.173,.15),
                (-.253,.23,.154),(-.299,.467,.162),(-.31,.545,.161),(-.302,.605,.156),
                (-.275,.645,.151),(-.171,.728,.156),(-.139,.737,.173),(.083,.761,.173),
                (.133,.78,.163),(.214,.816,.144),(.358,.838,.073)]]
        m.pipe(bar,tube,.023,10)
        m.pipe(bar,[(s*.163,.763,.11),(s*.165,.661,.294),(s*.124,.627,.342),
                    (s*.105,.663,.377),(s*.07,.797,.381),(s*.063,.848,.346)],.021,10)
        m.pipe(bar,[(s*.129,.682,.334),(s*.145,.498,.288),(s*.149,.347,.25),
                    (s*.154,.273,.213),(s*.161,.159,.109),(s*.155,.14,.06),
                    (s*.145,.142,-.122)],.021,10)
        m.pipe(bar,[(s*.153,.294,.18),(s*.181,.276,.173),(s*.307,.274,.17)],.015,8)
        cap(m,rubber,(s*.216,.274,.17),(s*.301,.274,.17),.019,10)
        for i in range(4):
            x = s*(.223+.023*i)
            cap(m,lip,(x,.274,.17),(x+s*.004,.274,.17),.02,8)
    cap(m,bar,(0,.714,.412),(0,.919,.319),.066,12)
    cap(m,bar,(-.146,.151,-.115),(-.146,.238,-.105),.026)
    cap(m,rim,(-.128,.238,-.105),(-.18,.238,-.105),.024)
    bolt(m,-1,.18,.238,-.105,.011)
    m = section('stand','Seitenständer')
    m.pipe(bar,[pivots['stand'],(-.201,.184,-.145),(-.331,.044,-.238)],.015,8)
    m.box(steel,(-.331,.045,-.238),(.057,.011,.067),.004,Matrix.Rotation(-.12,3,'Z'))
    m = section('body','Tank mit seitlichen Einlässen')
    rows = [(-.285,.102,.615,.635),(-.247,.127,.653,.694),
            (-.193,.154,.708,.77),(-.144,.169,.744,.818),(-.078,.188,.753,.858),
            (.012,.202,.766,.9),(.105,.201,.777,.932),(.163,.19,.793,.951),
            (.218,.158,.808,.951),(.285,.111,.827,.918),(.341,.051,.84,.878)]
    shell(m,paint,rows)
    for s in SIDES:
        # Eingefasste rote Gitter unter der schrägen Tankkante.
        border = [(.079,.829),(.108,.887),(.141,.914),(.177,.9),(.147,.835),
                  (.124,.8),(.105,.793)]
        panel(m,bar,s,(.127,.853),border,[(.161,1.17),(.203,1.12),(.208,1.02)])
        panel(m,garnet,s,(.127,.853),border,[(.207,.88),(.209,.87)])
        for i in range(5):
            z = .097+.0085*i
            cap(m,red,(s*.21,.83-i*.003,z),(s*.21,.874,.022+z),.0015,4)
        contour = [(.156,.757),(.175,.774),(.303,.81),(.354,.765),
                   (.32,.711),(.298,.691),(.191,.743)]
        panel(m,paint,s,(.27,.755),contour,[(.092,1.1),(.15,1),(.156,.94)])
        panel(m,rubber,s,(.27,.755),contour,[(.157,.81),(.159,.74)])
        for j in range(5):
            z = .239+j*.014
            cap(m,steel,(s*.159,.749,z),(s*.159,.772,z+.018),.0023,4)
    m = section('trim','Tankdeckel')
    cap(m,bar,(0,.942,.186),(0,.953,.186),.055,24)
    cap(m,silver,(0,.951,.186),(0,.958,.186),.047,24)
    cap(m,rim,(0,.957,.186),(0,.96,.186),.032,16)
    m.box(lip,(0,.961,.186),(.042,.005,.009))
    m = section('trim','Wasserkühler')
    rot = Matrix.Rotation(.286,3,'X')
    m.box(black,(0,.385,.337),(.293,.423,.112),.009,rot)
    for i in range(23):
        m.box(steel,((i-11)*.012,.368,.394),(.005,.345,.009),rot=rot)
    for i in range(10):
        m.box(rim,(0,.218+.034*i,.356+.01*i),(.26,.01,.017),rot=rot)
    for s in SIDES:
        m.pipe(rubber,[(s*.092,.553,.37),(s*.083,.628,.337),(s*.109,.671,.258)],.018,9)
    m = section('body','Seitenschaufeln und Bugspoiler')
    for s in SIDES:
        outline = [(.142,.155),(.179,.213),(.288,.516),(.336,.563),(.363,.558),
                   (.361,.519),(.274,.169),(.25,.135),(.176,.13)]
        panel(m,paint,s,(.264,.323),outline,[(.12,1),(.161,.987),(.186,.899),(.192,.706)])
        m.pipe(lip,[(s*.19,.145,.195),(s*.19,.237,.239),(s*.187,.482,.314),
                    (s*.17,.533,.341)],.003,5)
    shell(m,bar,[(-.19,.109,.106,.146),(.018,.142,.098,.165),
                 (.264,.151,.1,.241),(.338,.136,.113,.238),(.365,.119,.15,.234)])
    for i in range(4):
        m.box(garnet,(0,.147+i*.019,.364+i*.001),(.216,.007,.012))

def engine():
    m = section('trim','V-Zweizylinder · Zylinderbänke')
    for s in SIDES:
        axis = Vector((0,.899,s*.438))
        start = Vector((.015*s,.352,-.035+s*.046))
        def cylinder(t0,t1,r,mat,n=14):
            cap(m,mat,start+t0*axis,start+t1*axis,r,n)
        cylinder(0,.334,.105,pipe)
        cylinder(.146,.343,.118,black)
        for i in range(8):
            t = .17+.015*i
            cylinder(t,t+.005,.124,discs,16)
        cylinder(.29,.349,.127,bar,16)
        cylinder(.344,.355,.122,lip,16)
        cylinder(.354,.381,[.123,.103],rim,16)
        top = start+.316*axis
        for k in SIDES:
            cap(m,chrome,top+Vector((k*.115,-.018,0)),top+Vector((k*.115,.025,s*.018)),.012,8)
        m.pipe(rubber,[top,(.079*s,.689,s*.201),(.092*s,.728,.098)],.009)
        cap(m,bar,(s*.074,.532,-.032),(s*.074,.753,-.032),.029)
        cap(m,lip,(s*.074,.554,-.032),(s*.074,.703,-.032),.031)
    m = section('trim','Primärtrieb und Getriebedeckel')
    shell(m,rim,[(-.334,.099,.31,.449),(-.259,.13,.211,.461),(.068,.131,.202,.479),(.168,.084,.239,.427)])
    for s in SIDES:
        for z,y,r in [(-.21,.351,.094),(-.041,.334,.124),(.076,.31,.073)]:
            cap(m,steel,(s*.11,y,z),(s*.145,y,z),r,18)
            cap(m,bar,(s*.145,y,z),(s*.162,y,z),[r*.97,r*.89],18)
            cap(m,rim,(s*.161,y,z),(s*.172,y,z),[r*.81,r*.63],18)
            for j in range(7):
                _,yy,zz = ring(0,y,z,r*.89,j*tau/7)
                bolt(m,s,.161,yy,zz,.0046)
        cap(m,lip,(s*.172,.351,-.21),(s*.181,.351,-.21),.037,16)
        cap(m,steel,(s*.181,.351,-.21),(s*.186,.351,-.21),.029,16)
        bolt(m,s,.186,.351,-.21,.014)
        m.pipe(bar,[(s*.157,.513,.152),(s*.156,.472,.157),(s*.175,.387,.111),
                    (s*.177,.34,.052),(s*.167,.34,-.086)],.012,7)
        cap(m,silver,(s*.19,.305,.12),(s*.19,.315,.203),.009,8)
    m = section('trim','Doppelauspuff mit offenen Endrohren')
    for i in range(2):
        if i==0:
            path = [(-.094,.514,-.169),(-.147,.506,-.184),(-.185,.479,-.22),
                    (-.203,.438,-.245),(-.222,.343,-.287),(-.232,.322,-.305),
                    (-.241,.307,-.329),(-.246,.302,-.355),(-.247,.304,-.383)]
        else:
            path = [(-.092,.489,.186),(-.122,.394,.163),(-.131,.249,.142),
                    (-.16,.193,.102),(-.18,.178,.029),(-.21,.176,-.227),(-.235,.177,-.379)]
        exit = Vector((-.26,.467-.121*i,-.896))
        inward = (Vector(path[-1])-exit).normalized()
        m.pipe(pipe,path+[exit+inward*.378],.032,12)
        for mat,t0,t1,r0,r1 in [(pipe,.445,.386,.035,.049),(pipe,.39,.025,.049,.051),
                                 (steel,.03,.012,.052,.052),(rim,.012,0,.051,.046)]:
            cap(m,mat,exit+inward*t0,exit+inward*t1,[r0,r1],16)
        cap(m,black,exit,exit-inward*.001,.039,16)
        cap(m,lip,exit-inward*.001,exit-inward*.003,.026,16)
        cap(m,black,exit-inward*.003,exit-inward*.004,.023,16)
        cap(m,bar,exit+inward*.045,exit+inward*.06,.052,16)
        cap(m,lip,exit+inward*.38,exit+inward*.384,.05,16)

def steering():
    m = section('fork','Vorderradkotflügel')
    radial(m,R,AXLE,[(-.08,.29,None),(-.073,.322,rim),(-.059,.343,lip),
                      (-.025,.353,paint),(.025,.353,paint),(.059,.343,paint),
                      (.073,.322,lip),(.08,.29,rim)],15,-1.08,.485)
    m = section('fork','Gabelbrücken und Standrohre')
    for s in SIDES:
        axle = Vector((s*.112,R,AXLE))
        top = Vector((s*.112,.958,.382))
        for mat,a,b,w in [(rim,-.031,.44,.034),(lip,.432,.448,.035),
                          (silver,.448,.69,.027),(bar,.689,1,.038),
                          (steel,.883,.941,.04),(silver,.993,1.008,.031)]:
            cap(m,mat,axle.lerp(top,a),axle.lerp(top,b),w,14)
        cap(m,bar,(s*.083,R,AXLE),(s*.146,R,AXLE),.04,14)
        bolt(m,s,.146,R,AXLE,.021)
        m.pipe(steel,[(s*.112,.344,.829),(s*.114,.35,.738),(s*.085,.404,.699)],.016,8)
        outline = [(.668,.287),(.688,.288),(.738,.421),(.696,.449),
                   (.663,.404),(.654,.351),(.657,.301)]
        panel(m,red,s,(.69,.351),outline,[(.051,1),(.1,1),(.111,.906)])
        for y,z in [(.325,.684),(.367,.694),(.407,.704)]:
            bolt(m,s,.111,y,z,.008)
        m.pipe(rubber,[(s*.085,.429,.701),(s*.135,.489,.652),(s*.141,.609,.549),
                       (s*.119,.777,.486),(s*.156,.928,.423),(s*.205,1,.268)],.005,6)
    for t in [.698,.947]:
        m.box(bar,(0,mix(R,.958,t),mix(AXLE,.382,t)),(.277,.034,.083),
              .009,Matrix.Rotation(-.568,3,'X'))
    m = section('fork','Drag Bar und Armaturen')
    m.pipe(bar,[(-.245,1.004,.217),(-.189,1.001,.246),(-.09,.998,.324),
                (.09,.998,.324),(.189,1.001,.246),(.245,1.004,.217)],.016,10)
    for s in SIDES:
        m = section('fork','Handgriff '+('links' if s>0 else 'rechts'))
        cap(m,rim,(s*.053,.91,.383),(s*.053,.999,.324),.022)
        cap(m,steel,(s*.035,.998,.324),(s*.077,.998,.324),.026)
        m.box(rim,(s*.219,1.009,.237),(.071,.055,.072),.008)
        m.box(garnet,(s*.217,1.014,.197),(.023,.011,.01))
        for mat,a,b,r in [(rubber,.23,.389,.02),(bar,.237,.269,.026),(steel,.271,.28,.023),
                          (lip,.378,.388,.019),(bronze,.389,.402,.019),(bar,.402,.406,.014)]:
            cap(m,mat,(s*a,1.004,.217),(s*b,1.004,.217),r)
        for j in range(6):
            x = s*(.287+j*.015)
            cap(m,steel,(x,1.004,.217),(x+s*.002,1.004,.217),.0205)
        m.pipe(lip,[(s*.201,1.009,.267),(s*.233,1.009,.292),(s*.276,1.009,.281),
                    (s*.366,1.009,.269),(s*.382,1.009,.271)],[.009,.01,.008,.006,.009],7)
        m = section('mirrorLeft' if s>0 else 'mirrorRight','Lenkerendspiegel '+('links' if s>0 else 'rechts'))
        m.pipe(rim,[(s*.236,.987,.233),(s*.245,.961,.237),(s*.294,.925,.248)],.008,7)
        m.box(bar,(s*.329,.899,.249),(.133,.067,.03),.014,Matrix.Rotation(-s*.19,3,'Y'))
        m.box(mirror,(s*.331,.899,.233),(.119,.054,.006),.002,Matrix.Rotation(-s*.19,3,'Y'))
        m = section('fork','Rundinstrument '+('links' if s>0 else 'rechts'))
        cap(m,rim,(s*.058,.971,.394),(s*.058,1.02,.342),.043,16)
        cap(m,lip,(s*.058,1.02,.342),(s*.058,1.022,.34),.041,16)
        cap(m,black,(s*.058,1.022,.34),(s*.058,1.024,.338),.037,16)
        for j in range(9):
            t = mix(-2.2,2.2,j/8)
            def needle(r):
                return (s*.058+r*sin(t),1.025+.707*r*cos(t),.337+.707*r*cos(t))
            cap(m,red if j==2 else chrome,needle(0 if j==2 else .027),needle(.033),.0016,4)
    m = section('fork','Scheinwerfermaske')
    shell(m,rim,[(.425,.094,.897,1.012),(.464,.124,.857,1.012),
                 (.526,.15,.819,.958),(.594,.108,.785,.869),(.639,.072,.786,.807)])
    rows = [(.794,.622,.063),(.831,.598,.119),(.91,.544,.145),
            (.973,.485,.13),(1.029,.432,.1)]
    glass = section('windshield','Getöntes Schild')
    def lens(t,i,d):
        y,z,w = rows[i]
        return (w*t,y,z+d+.043*(1-t*t))
    glass.grid(smoke, [[lens(t,i,.003) for t in steps(12,-1,1)] for i in range(5)],(0,.6,1))
    for s in SIDES:
        m.pipe(lip,[lens(s,i,0) for i in range(5)],.007,7)
        m.pipe(red,[lens(.934*s,i,.008) for i in range(5)],.004,6)
        head = section('headLeft' if s>0 else 'headRight','LED-Licht '+('links' if s>0 else 'rechts'))
        head.pipe(light,[lens(s*.81,i,.008) for i in (1,2,3)],.003,6)
        for y,z,w in [(.936,.554,.095),(.912,.575,.101),(.884,.596,.09)]:
            def band(t):
                return (s*w*t,y+.016*t*t,z+.004-.043*t*t)
            path = [band(t) for t in (.056,.33,.66,1)]
            m.pipe(lip,path,.009,8)
            head.pipe(light,[(x,y+.003,z+.006) for x,y,z in path],[.006,.006,.005,.003],6)

def distant():
    """Vereinfachte Kontur ohne bewegliche Teile jenseits der Nahdistanz."""
    m = Part()
    for s in SIDES:
        z = s*AXLE
        w = .129 if s<0 else .069
        radial(m,R,z,[(-w,.24,None),(-w*.6,R,tyre),(w*.6,R,tyre),(w,.24,tyre)],16)
        cap(m,rim,(-w,R,z),(w,R,z),.241,16)
        cap(m,steel,(-w-.006,R,z),(w+.006,R,z),.15,12)
        cap(m,bar,(s*.11,R,AXLE),(s*.11,.96,.38),.039,6)
        cap(m,bar,(s*.159,R,-AXLE),(s*.151,.409,-.27),.041,5)
        cap(m,steel,(s*.163,R,-AXLE),(s*.146,.594,-.571),.038,5)
        cap(m,steel,(0,.353,-.035+s*.046),(0,.678,-.035+s*.207),.131,8)
        cap(m,discs,(0,.51,-.035+s*.119),(0,.595,-.035+s*.164),.133,8)
        cap(m,pipe,(-.255,.407+s*.059,-.9),(-.21,.24+s*.059,-.365),.05,7)
        cap(m,paint,(s*.148,.161,.211),(s*.148,.552,.342),.036,5)
    m.pipe(pipe,[(-.21,.182,-.394),(-.166,.172,.08),(-.151,.357,.149)],.033,5)
    cap(m,bar,(-.171,.331,-.089),(.171,.331,-.089),.156,10)
    cap(m,bar,(0,.179,.232),(0,.702,.346),.173,8)
    cap(m,bar,(-.4,1,.224),(.4,1,.224),.022,6)
    cap(m,smoke,(0,.816,.572),(0,.972,.451),.135,8)
    cap(m,rim,(0,.967,.369),(0,1,.212),.05,6)
    for mat,rows in [
        (bar,[(-.604,.153,.53,.647),(-.284,.16,.451,.633),(.033,.162,.38,.785),(.386,.11,.618,.885)]),
        (paint,[(-.273,.115,.59,.655),(-.132,.175,.72,.829),(.143,.195,.778,.949),(.343,.08,.821,.903)]),
        (paint,[(-.976,.14,.641,.687),(-.77,.168,.637,.725),(-.554,.151,.577,.681)]),
        (leather,[(-.595,.147,.586,.715),(-.44,.137,.564,.641),(-.216,.121,.593,.659)])]:
        m.loft(mat,[[(x*w,mix(lo,hi,t),z) for x,t in [(-.8,0),(.8,0),(1,.662),
                       (.62,1),(-.62,1),(-1,.662)]] for z,w,lo,hi in rows])
    radial(m,R,AXLE,[(-.078,.316,None),(0,.361,paint),(.078,.316,paint)],6,-1.08,.485)
    m.points = {tuple(xyz(p)):index for p,index in m.points.items()}
    return m

def xyz(point):
    x,y,z = point
    return Vector((x,-z,y))

def root(name, origin=(0,0,0), parent=None):
    o = bpy.data.objects.new(name,None)
    bpy.context.collection.objects.link(o)
    o.empty_display_size = .075
    o.location = xyz(origin)
    o.parent = parent
    return o

def game_export():
    """Ein Mesh mit Vertexfarben pro beweglichem oder beschädigbarem Teil."""
    materials = {}
    for key in ('Lack','Technik','Glas'):
        mat = material(key,'ffffff',.23,.33,alpha=.45 if key=='Glas' else 1)
        nt = mat.node_tree
        col = nt.nodes.new('ShaderNodeVertexColor')
        col.layer_name = 'Farbe'
        nt.links.new(col.outputs['Color'],nt.nodes.get('Principled BSDF').inputs['Base Color'])
        materials[key] = mat
    groups = {}
    for key,_,part in parts:
        m = groups.setdefault(key, Part())
        colors = list(part.materials)
        points = list(part.points)
        for face,index in zip(part.faces,part.indices):
            m.face(colors[index],[xyz(points[i]) for i in face])
    groups['distant'] = distant()
    vehicle = root('Vrod')
    for key,m in groups.items():
        obj = m.build(vehicle,'Vrod_'+key,xyz(pivots.get(key,(0,0,0))),angle=.79)
        mesh = obj.data
        if mesh.validate(verbose=True):
            raise ValueError('Ungültiges Mesh '+mesh.name)
        rgb = [(1,1,1,1) if key=='tailLeft' else tuple(c.diffuse_color[:3])+(1,)
               for c in mesh.materials]
        attr = mesh.color_attributes.new(name='Farbe',type='BYTE_COLOR',domain='CORNER')
        attr.data.foreach_set('color',[v for face in mesh.polygons for _ in face.loop_indices
                                       for v in rgb[face.material_index]])
        mesh.color_attributes.active_color_index = 0
        mesh.materials.clear()
        mesh.materials.append(materials['Glas' if key=='windshield' else
                                        'Technik' if key in (*pivots,'trim') else 'Lack'])
        print(key,len(mesh.loop_triangles),'Dreiecke')
    bpy.ops.export_scene.gltf(filepath=str(OUT/'vrod.glb'), export_format='GLB',
                              export_animations=False, export_materials='EXPORT',
                              export_vertex_color='ACTIVE', export_texcoords=False,
                              export_yup=True, export_normals=True)
    for obj in [*vehicle.children,vehicle]:
        bpy.data.objects.remove(obj,do_unlink=True)

def studio_model():
    vehicle = root('V-Rod Custom')
    # Auf dem ausgeklappten Ständer mit derselben Neigung wie im Spiel.
    vehicle.rotation_euler.y = -.12
    vehicle.location.z = .001
    groups = {}
    for key,label,part in parts:
        if key not in groups:
            groups[key] = root(key,pivots.get(key,(0,0,0)),vehicle)
        part.points = {tuple(xyz(p)):index for p,index in part.points.items()}
        pivot = groups[key].location
        obj = part.build(groups[key],label,pivot,angle=.79)
        obj.location = (0,0,0)
    for key in follows:
        groups[key].parent = groups['fork']
        groups[key].location -= groups['fork'].location
    groups['rear'].parent = groups['swing']
    groups['rear'].location -= groups['swing'].location
    bpy.context.view_layer.update()

def studio():
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 6 if '--draft' in sys.argv else 12
    scene.cycles.max_bounces = 5
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.view_settings.exposure = -.56
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 1000
    scene.render.resolution_percentage = 55 if '--draft' in sys.argv else 100
    scene.world = bpy.data.worlds.new('Studiolicht')
    scene.world.color = (.29,.33,.39)
    backdrop = bpy.data.collections.new('Studio · nur für Aufnahmen')
    scene.collection.children.link(backdrop)
    def put(obj):
        for collection in list(obj.users_collection):
            collection.objects.unlink(obj)
        backdrop.objects.link(obj)
        return obj
    def aim(obj):
        obj.rotation_euler = (Vector((0,0,.514))-obj.location).to_track_quat('-Z','Y').to_euler()
    bpy.ops.mesh.primitive_plane_add(size=200)
    floor = put(bpy.context.object)
    floor.data.materials.append(material('Studio · Basalt','81858a',.072,.48))
    for pos,power,w,h,col in [((-2.3,-2.8,3.9),475,4.9,1.5,(1,.944,.91)),
                              ((2,1.1,2.7),470,4.3,.95,(.73,.87,1)),
                              ((-.3,3.2,2.8),355,3,.7,(1,.91,.85)),
                              ((-3,.5,1.52),69,3.4,.6,(.82,.9,1))]:
        bpy.ops.object.light_add(type='AREA',location=pos)
        obj = put(bpy.context.object)
        obj.data.shape = 'RECTANGLE'
        obj.data.energy = power
        obj.data.color = col
        obj.data.size, obj.data.size_y = w,h
        aim(obj)
    bpy.ops.object.camera_add()
    cam = scene.camera = put(bpy.context.object)
    backdrop.hide_viewport = True
    views = [('Front',(-3.46,-3.83,1.91),65), ('Seite',(-6.02,-.68,1.49),79),
             ('Heck',(3.11,4.01,2.11),67)]
    for i,(name,pos,lens) in enumerate(views):
        cam.location = pos
        cam.data.lens = lens
        aim(cam)
        scene.render.filepath = str(OUT/f'V-Rod-{name}.png')
        if not i:
            for area in bpy.context.screen.areas:
                if area.type=='VIEW_3D':
                    area.spaces.active.region_3d.view_distance = 3.25
                    area.spaces.active.region_3d.view_location = (0,0,.5)
                    area.spaces.active.region_3d.view_rotation = cam.rotation_euler.to_quaternion()
                    area.spaces.active.shading.color_type = 'MATERIAL'
                    area.spaces.active.overlay.show_extras = False
            bpy.context.preferences.filepaths.save_version = 0
            bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'V-Rod.blend'))
        if '--render' in sys.argv or '--draft' in sys.argv:
            bpy.ops.render.render(write_still=True)

wheel(True)
wheel(False)
rear()
chassis()
engine()
steering()
game_export()
studio_model()
studio()

