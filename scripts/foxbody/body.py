"""Seitenteile, Türen, Radläufe und Unterboden."""
from math import sqrt, pi, sin, cos, tau
import bpy
from geometry import (Part, SIDES, sample, steps, mix, paint, lip, black, rubber, satin, card, pad,
                      chrome, silver, mirror)

FRONT, REAR = 1.895, -2.072
HINGE, END = .512, -.770
# Virtuelle Drehachse des Türblatts vor der Fuge. Sie lässt die
# vorstehende Stossleiste beim Öffnen am Kotflügel vorbeischwenken.
PIVOT_X, PIVOT_Y = .827, .600
AXLE = 1.277
# Nominelle Höhe, Abstand von der Längsachse. Oberhalb der Leiste steigt
# die Schulter hinten und an der Windschutzscheibe an.
PROFILE = [(.166, .703), (.185, .762), (.206, .784), (.234, .794), (.248, .796),
           (.263, .797), (.278, .802), (.310, .818), (.367, .837), (.392, .841),
           (.422, .844), (.478, .847), (.502, .848), (.524, .848), (.533, .846),
           (.542, .842), (.604, .839), (.674, .827), (.728, .811), (.770, .793),
           (.798, .772), (.811, .752), (.816, .732), (.817, .720)]
HEIGHT = [(REAR, .908), (-1.72, .918), (-1.27, .915), (-.8, .892), (-.38, .881),
          (.35, .870), (.54, .867), (.83, .862), (1.28, .839), (1.63, .812), (FRONT, .774)]
BELT = [(.388, .000), (.391, .010), (.398, .016), (.405, .018), (.458, .018),
        (.468, .015), (.473, .014), (.477, .018), (.486, .018), (.492, .015),
        (.495, .012), (.498, .014), (.506, .013), (.510, .007), (.511, .000)]


def height(y):
    return sample(HEIGHT, y)


def section(y):
    return [(z + max(0, (z-.542)/.275)*(height(y)-.817), x) for z, x in PROFILE]


def width(y, z):
    return sample(section(y), z)


def side(s, y, z, delta=0):
    return (s*(width(y, z)+delta), y, z)


def strip(part, s, ys):
    normal = (s, 0, 0)
    for j, ((a, da), (b, db)) in enumerate(zip(BELT, BELT[1:])):
        mat = rubber if j in (0, 5, 9) else (lip if j in (1, 4) else paint)
        part.grid(mat, [[side(s, y, z, d) for y in ys] for z,d in ((a, da), (b, db))], normal)


def panel(part, s, ys, bottom, cap=True):
    normal = (s, 0, 0)
    part.grid(paint, [[(s*x, y, z) for z,x in section(y) if z >= bottom] for y in ys], normal)
    strip(part, s, ys)
    if cap:
        part.grid(satin, [[(s*x, y, height(y)+dz) for x,dz in
                          [(.749, -.008), (.748, .002), (.739, .009), (.716, .009), (.708, .003)]]
                          for y in ys], (0, 0, 1))
        part.grid(card, [[(s*x, y, z) for x,z in [(.708, height(y)+.003), (.707, height(y)-.034),
                          (.72, height(y)-.074), (.72,.323), (.71, bottom)]] for y in ys], (-s, 0, 0))


def wheelhouse(body, liner, s, axle, start, end):
    # Die zusätzliche Randzone um die Radöffnung folgt demselben Profil
    # wie die Kotflügel. Die innere Wand ist vom Reifen zurückgesetzt.
    def radius(z):
        return sqrt(max(0, .367**2 - max(0, z-.321)**2)) - max(0, .321-z)*.083

    edge = sorted(set([z for z,_ in PROFILE if z <= .321] +
                      [round(.321+.367*sin(pi*i/44), 6) for i in range(23)]))
    def bulge(y,z,distance=0):
        x = width(y,z)
        if .32<z<.745:
            crown = .847-.75*(z-.482)**2
            taper = min(1, (z-.32)/.08, (.745-z)/.195)
            x = mix(x,crown, taper*min(1,max(0,(.431-abs(y-axle))/.05)))
        return (s*(x+distance), y,z)
    left = [(axle-radius(z), z) for z in edge]
    right = [(axle+radius(z), z) for z in edge]
    seam = [(y, z) for y,z in left + right[-2::-1]]
    normal = (s, 0, 0)
    for d, limit in [(-1, start), (1, end)]:
        for j, offset in enumerate([0, .008, .019, .032, .045, .052, .057]):
            pts = []
            for z in edge:
                u = max(z-.321, 0)/.367
                f = radius(z)
                y = axle + d*(f + offset*f/.367)
                h = z + offset*u
                pts.append(bulge(y, h, [.019, .025, .024, .017, .006, .0015, 0][j]))
            if j:
                body.grid(lip if j==1 else paint, [prev,pts], normal)
            prev = pts
        # Die 23 Bogenstützstellen laufen aussen in die 12 Profilkanten
        # der angrenzenden Bleche. Die letzte Reihe ist über der Achse
        # niedriger als am äusseren Rand, damit die Bogenkante rund bleibt.
        levels = [z for z,_ in section(limit)[:8]]
        for z,_ in section(limit)[8:19]:
            levels.extend([z,z])
        levels.append(section(limit)[19][0])
        assert len(levels)==len(prev)
        rows = []
        for (x,y,z),target in zip(prev,levels):
            rows.append([bulge(mix(y,limit,t),mix(z,target,t*t)) for t in steps(6)])
        body.grid(paint, rows, normal)
        for a, b in zip(BELT, BELT[1:]):
            def point(t):
                z,delta = t
                y = axle+d*radius(.321+(z-.321)*.367/.424)*.424/.367
                return [side(s, h, z, delta) for h in steps(3,y,limit)]
            j = BELT.index(a)
            mat = rubber if j in (0, 5, 9) else (lip if j in (1, 4) else paint)
            pa,pb = point(a),point(b)
            body.grid(satin if limit==FRONT else mat, [pa, pb], normal)
            body.face(lip, [pa[0],pb[0],side(s,pb[0][1],b[0],-.011),
                            side(s,pa[0][1],a[0],-.011)], (0,-d,0))
    for limit in (start,end):
        rows=[]
        for t in steps(6):
            y=mix(axle,limit,t)
            z=mix(.745,section(limit)[19][0],t*t)
            # Einheitliche Anzahl Punkte bis zur Haubenkante.
            rows.append([side(s,y,z)]+[(s*x,y,h) for h,x in section(y)[20:]])
        body.grid(paint,rows,normal)
    rim = [bulge(y,z,.019) for y,z in seam]
    body.grid(lip, [rim, [(s*.818,y,z) for y,z in seam]], (0,0,-1))
    inner = .455 if axle>0 else .574
    liner.grid(black, [[(s*x,y,z) for y,z in seam] for x in (.819, inner)], (0,0,-1))
    liner.face(black, [(s*inner,y,z) for y,z in seam], normal)


def door(root, s):
    obj = Part()
    a, b = END+.0025, HINGE-.0025
    panel(obj,s,steps(10,a,b),.278)
    for y, direction in [(a,-1),(b,1)]:
        obj.face(lip, [(s*x,y,z) for z,x in section(y) if z>=.278] +
                 [(s*.714,y,height(y)),(s*.71,y,.278)], (0,direction,0))
    obj.box(lip,(s*.755,(a+b)/2,.284),(.09,b-a,.006))
    # Aussen liegende Hebelgriffe und Schliesszylinder
    obj.box(black,(s*.826,-.599,.733),(.022,.181,.052),.009)
    obj.box(satin,(s*.84,-.599,.743),(.022,.158,.027),.007)
    obj.pipe(chrome,[(s*.829,-.605,.68),(s*.843,-.605,.68)],.014,12)
    obj.box(black,(s*.844,-.605,.68),(.003,.012,.003))
    for z in (.388,.577):
        obj.box(satin,(s*.729,.511,z),(.037,.064,.039),.008)
        obj.pipe(silver,[(s*.719,.536,z-.033),(s*.719,.536,z+.033)],.007,8)
    # Innere Leisten, Türöffner, Lautsprecher und Schalter
    obj.box(rubber,(s*.709,-.123,.724),(.027,1.22,.158),.01)
    obj.box(card,(s*.699,-.123,.719),(.023,1.205,.144),.009)
    obj.box(satin,(s*.699,-.123,.79),(.015,1.197,.012),.003)
    obj.box(black,(s*.699,.186,.712),(.029,.186,.062),.01)
    obj.box(silver,(s*.682,.184,.721),(.018,.12,.018),.006)
    obj.box(card,(s*.693,-.106,.57),(.083,.786,.09),.025)
    obj.box(pad,(s*.681,-.112,.612),(.093,.77,.033),.012)
    obj.box(black,(s*.677,.182,.628),(.054,.147,.008),.003)
    for y in (.136,.176,.216):
        obj.box(satin,(s*.675,y,.635),(.037,.028,.013),.003)
    obj.box(rubber,(s*.708,-.177,.409),(.051,.961,.102),.022)
    obj.box(card,(s*.686,-.177,.404),(.032,.943,.092),.012)
    for i in range(9):
        obj.box(satin,(s*.717,.387,.399+i*.013),(.014,.129,.006))
    leaf = obj.build(root,'doorLeft' if s<0 else 'doorRight',(s*PIVOT_X, PIVOT_Y, .52))
    # Der Spiegel folgt der Tür, kann aber bei einer Kollision abbrechen.
    obj = Part()
    obj.face(satin,[(s*.755,b-.029,.862),(s*.765,b-.086,.919),(s*.747,b-.156,.865)], (s,0,0))
    obj.pipe(satin,[(s*.764,.432,.856),(s*.818,.421,.913),(s*.87,.415,.926)],[.029,.026,.031],10)
    loops = []
    for y,w,h in [(.384,.084,.048),(.391,.094,.055),(.434,.094,.057),(.465,.082,.05),
                  (.486,.058,.034),(.491,.033,.017)]:
        loops.append([(s*.899+w*cos(t)**3+1.51*w*cos(t)*sin(t)**2, y,
                       .937-h*sin(t)**3-1.55*h*sin(t)*cos(t)**2) for t in steps(20,0,tau)[:-1]])
    obj.loft(satin, loops)
    obj.face(mirror,[(.899*s+(x-.899*s)*.935,y-.001,.937+(z-.937)*.903) for x,y,z in loops[0]],(0,-1,0))
    mirror_part = obj.build(leaf,'mirrorLeft' if s<0 else 'mirrorRight',leaf.location)
    mirror_part.location=(0,0,0)


def badge(part, s):
    # Verchromte Ziffern, roter Dezimalpunkt, ohne Markenemblem.
    from geometry import material
    red = bpy.data.materials.get('Punkt') or material('Punkt','c11621',.26,.23)
    for path in [[(5,8),(0,8),(0,4.5),(4,4.5),(5,3.5),(5,1),(4,0),(1,0),(0,1)],
                 [(11,0),(14,0),(15,1),(15,7),(14,8),(11,8),(10,7),(10,1),(11,0)]]:
        for mat, offset, r in [(black,.003,.007), (chrome,.008,.0044)]:
            pts = [side(s, .73+s*(u-7.5)*.0072,.578+.005*v,offset) for u,v in path]
            part.pipe(mat, pts, r, 6)
    part.pipe(red,[side(s,.73,.583,.003),side(s,.73,.583,.011)],.006,10)


def assemble(root):
    shell, floor, trim = Part(), Part(), Part()
    for s in SIDES:
        wheelhouse(shell, floor, s, AXLE, .819, FRONT)
        wheelhouse(shell, floor, s, -AXLE, REAR, -.82)
        for a,b in [(-.82,END-.0025),(HINGE+.0025,.819)]:
            panel(shell,s,steps(3,a,b),.166)
        for y,d in ((END,1),(HINGE,-1)):
            shell.face(lip,[(s*x,y-d*.0025,z) for z,x in section(y) if z>=.278] +
                       [(s*.694,y-d*.0025,height(y)),(s*.697,y-d*.0025,.278)],(0,d,0))
            trim.box(black,(s*.761,y,.563),(.078,.008,.565))
        shell.grid(paint,[[(s*x, y,z) for z,x in PROFILE if z<=.278] for y in (END-.0025,HINGE+.0025)],(s,0,0))
        shell.box(lip,(s*.746,-.125,.269),(.104,1.29,.017),.006)
        trim.box(rubber,(s*.747,-.125,.279),(.078,1.255,.007),.003)
        trim.box(silver,(s*.748,-.125,.283),(.044,.804,.005))
        trim.box(satin,(s*.791,0,.231),(.011,1.78,.009))
        trim.box(rubber,(s*.752,0,.176),(.05,1.797,.029),.009)
        trim.box(card,(s*.699,-.98,.779),(.09,.416,.216),.017)
        trim.box(satin,(s*.726,-.981,.862),(.072,.412,.049),.018)
        trim.box(pad,(s*.651,-.965,.697),(.103,.308,.069),.026)
        trim.box(satin,(s*.728,.645,.558),(.059,.266,.591),.014)
        for z in (.388,.577):
            trim.box(lip,(s*.789,.53,z),(.074,.042,.091),.009)
            for dz in (-.032,.032):
                trim.box(satin,(s*.768,.49,z+dz),(.113,.076,.015),.005)
        trim.box(silver,(s*.76,-.761,.603),(.017,.025,.024),.004)
        badge(trim,s)
        door(root,s)
        # Zwei sichtbare Endrohre mit eingezogenen Innenwänden.
        floor.pipe(satin,[(s*.42,-1.33,.208),(s*.54,-1.81,.152),(s*.54,-2.10,.128)],.035,12)
        floor.pipe(chrome,[(s*.54,-2.043,.128),(s*.54,-2.302,.127)],.037,20)
        floor.pipe(black,[(s*.54,-2.302,.127),(s*.54,-2.304,.127)],.033,20)
    floor.box(black,(0,0,.183),(.911,3.64,.103),.034)
    floor.box(rubber,(0,0,.21),(1.462,1.784,.048),.021)
    floor.box(black,(0,.782,.529),(1.427,.279,.609),.023)
    floor.box(rubber,(0,-1.158,.577),(1.148,.06,.674),.016)
    floor.box(rubber,(0,-1.158,.796),(1.43,.06,.219),.016)
    for y in (-AXLE,AXLE):
        floor.pipe(black,[(-.705,y,.318),(-.487,y,.318),(.487,y,.318),(.705,y,.318)],
                   [.024,.063,.063,.024],12)
    trim.pipe(rubber,[side(1,-1.799+.083*cos(t),.696+.076*sin(t),.001)
                      for t in steps(32,0,tau)[:-1]],.002,5,True)
    shell.build(root,'Kotflügel und Schweller')
    trim.build(root,'Seitenleisten und Fond')
    floor.build(root,'Unterboden und Radhäuser')
