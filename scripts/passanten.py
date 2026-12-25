"""Blender 5.3 im Hintergrund: blender -b -t 4 --factory-startup -P scripts/passanten.py -- --preview

Eigene Querschnitte in Metern. X seitlich, Y nach oben, Z in Blickrichtung.
Der Ursprung liegt am Becken. Das Rig hat in beiden Detailstufen dieselben
Drehpunkte. Die Bewegungssteuerung erfolgt zur Laufzeit in citizenRig.js.
"""
from math import cos, sin, tau, copysign, sqrt
from pathlib import Path
import sys
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/models/passanten.glb'
PREVIEW = ROOT / '.tools/v080/humans'

# Oberteil, Hose, Haut, Haare, Schuh, Schnitt, Frisur, Schulter, Taille, Zubehör.
STYLES = [
    ('a74938', '394960', 'cc8a62', '39271f', '342e2d', 'jacke', 'tolle', 1.04, 1.07, 'bart'),
    ('436a80', '302932', 'f0b08e', '643d33', 'e5ded1', 'bluse', 'knoten', .89, .83, 'tasche'),
    ('dfaa4c', '3c566c', '7c4832', '211f23', 'eae6de', 'hoodie', 'locken', 1.00, .98, 'rucksack'),
    ('666c80', '705f51', 'db9f75', 'c2b9ad', '573e32', 'pullover', 'bob', .93, 1.09, 'brille'),
    ('3e786e', '304864', 'e7ad89', '8e5238', '292627', 'polo', 'seitlich', 1.08, 1.26, 'brille'),
    ('8d2c45', '283347', 'a86849', '31221f', 'ceb8a1', 'jacke', 'lang', .94, .86, ''),
    ('393e47', '685447', 'd39269', 'aba69c', '513c32', 'hemd', 'licht', 1.00, 1.12, 'bart brille'),
    ('ede6d4', '567397', 'f1c299', 'c08355', '893d30', 'tshirt', 'zopf', .9, .92, 'rucksack'),
    ('596849', '3e3936', '774938', '241e1c', '3c4149', 'pullover', 'kurz', 1.05, .97, 'bart'),
    ('8d789c', '554d60', 'a06b52', '2b2321', '2c2629', 'hoodie', 'wellen', .99, 1.03, 'brille'),
    ('356084', '304358', 'dfab85', 'c5a06d', 'dcd8d6', 'tshirt', 'strubbel', .97, .94, ''),
    ('b36e4d', '25282d', 'f0bd99', '472f29', '452e25', 'bluse', 'pony', .88, .83, 'tasche'),
]
SIDES = [(-1, 'R'), (1, 'L')]


def xyz(x, y, z):
    return (x, -z, y)


def skeleton():
    data = bpy.data.armatures.new('Skelett')
    obj = bpy.data.objects.new('Passanten', data)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode='EDIT')

    def joint(name, parent, x, y, z=0):
        bone = data.edit_bones.new(name)
        bone.head = xyz(x, y, z)
        bone.tail = xyz(x, y+.08, z)
        if parent:
            bone.parent = data.edit_bones[parent]

    joint('Hips', None, 0, 0)
    joint('Chest', 'Hips', 0, .088)
    joint('Head', 'Chest', 0, .55)
    for s, suffix in SIDES:
        joint('Thigh'+suffix, 'Hips', s*.092, 0)
        joint('Calf'+suffix, 'Thigh'+suffix, s*.092, -.437)
        joint('Foot'+suffix, 'Calf'+suffix, s*.092, -.861)
        joint('Arm'+suffix, 'Chest', s*.202, .438)
        joint('Elbow'+suffix, 'Arm'+suffix, s*.202, .151)
        joint('Hand'+suffix, 'Elbow'+suffix, s*.202, -.105)
    bpy.ops.object.mode_set(mode='OBJECT')
    return obj


def rgb(value):
    if isinstance(value, tuple):
        return value
    return tuple(((int(value[k:k+2], 16)/255+.055)/1.055)**2.4 for k in (0, 2, 4))


def shade(value, factor):
    return tuple(min(1, v*factor) for v in rgb(value))


def blend(a, b, t):
    return {a: 1-t, b: t}


class Figure:
    def __init__(self, style, near):
        self.style = style
        self.near = near
        self.points, self.faces, self.colours, self.skin = [], [], [], []
        top, pants, skin, hair, shoe, cut, style, build, waist, extra = STYLES[style]
        self.top, self.pants, self.skin_tone, self.hair, self.shoe = top, pants, skin, hair, shoe
        self.cut, self.hairstyle, self.build, self.waist, self.extra = cut, style, build, waist, extra
        self.female = self.style % 2
        self.dye = {shade(c, v): sign*v for c, sign in [(top,1),(pants,-1)]
                    for v in [1,.5,.65,.76,.79,.81,.84,.86,.95]}

    def vertex(self, point, colour, bone):
        self.points.append(xyz(*point))
        self.colours.append((*rgb(colour), 1))
        self.skin.append({bone: 1} if isinstance(bone, str) else bone)
        return len(self.points)-1

    def connect(self, rings):
        self.faces.append(tuple(reversed(rings[0])))
        for a, b in zip(rings, rings[1:]):
            for i in range(len(a)):
                self.faces.append((a[i-1], a[i], b[i], b[i-1]))
        self.faces.append(tuple(rings[-1]))

    # y, x, z, halbe Breite und Tiefe. Wahlweise je Ring ein
    # Knochengewicht, eine Schattierung und eine eigene Formfunktion.
    def loft(self, bone, colour, rows, n=10, power=1, sculpt=None):
        def curve(v):
            return copysign(abs(v)**power, v)
        if not self.near:
            n = min(n, 7)
        rings = []
        for k, (y, x, z, w, d, *options) in enumerate(rows):
            weights = options[0] if options else bone
            tone = shade(colour, options[1]) if len(options)>1 else colour
            ring = []
            for i in range(n):
                a = tau*i/n
                u, v = curve(sin(a)), curve(cos(a))
                p = (x+w*u, y, z+d*v)
                if sculpt:
                    p = sculpt(k, p, u, v, a)
                ring.append(self.vertex(p, tone, weights))
            rings.append(ring)
        self.connect(rings)

    def drop(self, bone, colour, x, y, z, w, h, d, n=8, shear=0):
        self.loft(bone, colour, [(y+h*t, x+t*shear, z, w*r, d*r)
                                 for t, r in [(-1,.26),(-.55,.88),(.3,1),(.85,.64),(1,.25)]], n)

    # Flache Details mit Rundung entlang der Oberfläche.
    def band(self, bone, colour, points, half, axis=0):
        for side in (-1,1):
            previous = None
            for p in points:
                a, b = list(p), list(p)
                a[axis] -= half*side
                b[axis] += half*side
                pair = (self.vertex(a, colour, bone), self.vertex(b, colour, bone))
                if previous:
                    self.faces.append((*previous, pair[1], pair[0]))
                previous = pair

    def body(self):
        build, waist, top = self.build, self.waist, self.top
        chest, hips = 'Chest', 'Hips'
        jacket = self.cut in ['jacke', 'hoodie']
        collar = self.cut in ['bluse', 'hemd', 'polo']
        seam = shade(top,.5)
        hip = .19 if self.female else .181
        self.loft(hips, self.pants, [(-.104,0,-.024,.111,.062),(-.065,0,-.013,hip*.94,.108),
                                    (.01,0,-.009,hip,.122),(.092,0,0,.161*waist,.113)], 12, .88)
        hem = -.01 if jacket else .042
        drape = .012 if jacket else 0
        w = .152*waist + drape
        d = .117*sqrt(waist) + drape
        if not jacket and self.near:
            self.loft(hips,'322c2a',[(.023,0,0,.173*sqrt(waist),.118),(.059,0,0,.167*sqrt(waist),.121)],12,.84)
            self.loft(hips,'a69b80',[(.026,0,.12,.024,.004),(.056,0,.12,.024,.004)],6,.4)
        edge = max(hip+.011,.174*sqrt(waist)) if jacket else .175*sqrt(waist)
        rows = [(hem,0,0,edge,.126+drape,hips,.65),
                (hem+.028,0,0,edge+.002,.126+drape,blend(hips,chest,.16)),
                (.111,0,0,w+.012,d+.006,blend(hips,chest,.46),.84),
                (.154,0,0,w,d,blend(hips,chest,.78)),
                (.248,0,.003,w+.003,d+.004),(.337,0,.009,.183*build+drape,.128+drape+.01*self.female),
                (.396,0,.004,.192*build+drape,.127+drape),
                (.446,0,-.006,.208*build+drape,.106+drape),
                (.478,0,-.005,.164*build,.093),(.515,0,-.005,.084,.07)]
        self.loft(chest,top,rows if self.near else [rows[i] for i in [0,3,5,7,9]],14,.87)
        if self.cut=='pullover':
            self.loft(hips,seam,[(hem-.01,0,0,edge+.003,.13),(hem+.019,0,0,edge+.003,.13)],14,.87)
        skin = self.skin_tone
        self.loft(chest, skin, [(.488,0,-.008,.067,.073,chest,.65),
                                (.536,0,-.002,.055,.059,blend(chest,'Head',.32),.73),
                                (.617,0,.004,.063,.067,'Head')],10)
        trim = 'f0e8df' if collar else seam
        self.loft(chest,trim,[(.491,0,0,.092,.081),(.513,0,0,.08,.075),
                              (.539 if jacket or collar else .52,0,0,.069,.071)],12)
        if self.cut=='hoodie':
            self.drop(chest,seam,0,.458,-.112,.176,.093,.086,n=12)
        if not self.near:
            return
        front = [(0,y,z+depth+.003) for y,x,z,w,depth,*_ in rows]
        if self.cut!='jacke' and (jacket or collar):
            self.band(chest, seam, front[1:], .007)
        if self.cut in ['hemd','bluse']:
            for k in [2,3,4,5,6,7]:
                self.drop(chest,'d8d5c7',*front[k],.005,.005,.003,n=5)
        if self.cut=='jacke':
            self.band(chest,'efe5d1',[(0,y,z+.003) for x,y,z in front[1:]],.012)
        for s in [-1,1]:
            if collar:
                self.band(chest,trim,[(s*.031,.522,.08),(s*.051,.478,.095),(s*.054,.458,.107)],.021)
            if self.cut=='hoodie':
                self.band(chest,'dacfc1',[(s*.047,.507,.085),(s*.058,.45,.118),(s*.05,.35,.152)],.003)
                self.band(chest,seam,[(s*.095,.23,.114),(s*.125,.152,.103),(s*.14,.135,.095)],.007)
            if self.cut=='jacke':
                self.band(chest,seam,[(s*.14,.135,.092),(s*.108,.183,.113),(s*.083,.21,.121)],.006)
        if self.style==10:
            self.loft(chest,'e6e8df',[(.309,0,.009,.18,.131),(.348,0,.01,.182,.132)],14,.87)

    def accessories(self):
        chest = 'Chest'
        if 'rucksack' in self.extra:
            self.loft(chest,'5f3b2c',[(.062,0,-.152,.121,.076),(.112,0,-.169,.165,.092),
                       (.351,0,-.184,.147,.085),(.424,0,-.138,.107,.059)],10,.64)
            self.loft(chest,'8f5742',[(.087,0,-.24,.12,.03),(.237,0,-.249,.114,.038)],8,.53)
            for s in [-1,1]:
                self.band(chest,'754932',[(s*x,y,z) for x,y,z in
                          [(.14,.116,-.11),(.176,.175,.035),(.134,.245,.104),(.111,.329,.14),
                           (.103,.397,.131),(.112,.467,.087),(.118,.505,.039),(.117,.503,-.018),
                           (.105,.47,-.097),(.083,.375,-.181)]],.016)
            if self.near:
                self.band(chest,'37292b',[(-.11,.194,-.281),(0,.194,-.29),(.11,.194,-.281)],.004,1)
                self.drop(chest,'d6bc93',-.08,.179,-.284,.009,.017,.004)
        if 'tasche' in self.extra:
            self.loft('Hips','774131',[(-.076,-.16,.092,.09,.031),(-.05,-.16,.096,.103,.046),
                       (.105,-.16,.096,.11,.046),(.124,-.16,.101,.093,.041)],8,.49)
            self.band(chest,'542e2b',[(-.165,.105,.135),(-.044,.268,.144),(.023,.36,.155),
                      (.102,.469,.091),(.114,.498,-.021),(.11,.464,-.092),(.082,.425,-.122),(.032,.368,-.141),
                      (-.052,.274,-.127),(-.107,.22,-.092),(-.155,.16,-.037),(-.178,.128,.034),(-.181,.08,.077)],.012)
            if self.near:
                self.band('Hips','542e2b',[(-.26,.034,.129),(-.16,.047,.146),(-.061,.034,.131)],.005,1)
                self.drop('Hips','bc9255',-.16,.044,.148,.013,.016,.005)

    def limbs(self):
        skin = self.skin_tone
        short = self.cut in ['polo', 'tshirt']
        for s, suffix in SIDES:
            arm, elbow, hand = ['Arm'+suffix, 'Elbow'+suffix, 'Hand'+suffix]
            x = s*.202
            w = self.build
            arm_y = .278 if short else -.09
            shade_sleeve = shade(self.top, .76)
            def sleeve(y, r, z=0, joint=arm, tone=1):
                return (y, x, z, r*w, r*1.09, joint, tone)
            forearm = [
                sleeve(-.103,.034,0,elbow,.86),sleeve(-.053,.038,0,elbow),
                sleeve(.063,.054,-.006,elbow),sleeve(.101,.055,-.004,elbow),
                sleeve(.149,.049,-.008,blend(arm,elbow,.5),.81),
                sleeve(.196,.052,.001),sleeve(.295,.061,.004)]
            if short:
                self.loft(arm,skin,forearm if self.near else forearm[::2],9)
                upper = [sleeve(arm_y,.075)]
            else:
                upper = [(y,x,z,r+.009,d+.008,b,t) for y,x,z,r,d,b,t in forearm]
                if not self.near:
                    upper = upper[::2]
            upper += [sleeve(.325,.073),sleeve(.396,.074),
                      sleeve(.438,.069,0,blend('Chest',arm,.74)),
                      (.468,x*.964,0,.054*w,.062,blend('Chest',arm,.53)),
                      (.481,x*.881,0,.033,.045,blend('Chest',arm,.34))]
            self.loft(arm,self.top,upper,10)
            if self.near:
                b = arm if short else elbow
                r = .077 if short else .048
                self.loft(b,shade_sleeve,[sleeve(arm_y-.008,r,joint=b),sleeve(arm_y+.021,r+.002,joint=b)])
                if s==1 and short:
                    self.loft(elbow,'3a3736',[sleeve(-.075,.044,joint=elbow),sleeve(-.049,.043,joint=elbow)])
                    self.drop(elbow,'aba9a6',x+.044,-.063,0,.007,.019,.019)
            # Leicht geschlossene Hand, vier Finger und abgespreizter Daumen.
            self.loft(hand,skin,[(-.208,x-.005*s,.004,.024,.037),(-.173,x,0,.031,.048),
                                 (-.125,x,.001,.029,.041),(-.088,x,0,.03,.034,blend(hand,elbow,.45))],9,.78)
            self.drop(hand,skin,x-s*.018,-.167,.044,.019,.042,.02,n=6,shear=s*.009)
            if self.near:
                for i in range(4):
                    z = .03-i*.02
                    y = [-.248,-.256,-.251,-.236][i]
                    self.loft(hand,skin,[(y,x-s*.022,z,.009,.007,hand,.8),
                                         (y+.017,x-s*.01,z,.015,.011),
                                         (-.185,x-.003*s,z,.019,.012)],6)
            else:
                self.drop(hand,skin,x-s*.01,-.212,0,.022,.033,.034,n=5)

            leg, calf, foot = ['Thigh'+suffix,'Calf'+suffix,'Foot'+suffix]
            x = s*.092
            straight = self.style in [2,3,4,6,8,11]
            cuff = .066 if straight else .055
            rows = [
                (-.842,x,0,cuff+.003,.078,calf,.76),(-.813,x,.002,cuff+.004,.075,calf),
                (-.778,x,0,cuff-.002,.068,calf,.84),(-.654,x,-.01,cuff+.006,.082,calf),
                (-.57,x,-.013,.079,.086,calf),(-.49,x,-.003,.074,.078,calf,.95),
                (-.446,x,.005,.074,.08,blend(leg,calf,.61),.79),
                (-.408,x,.008,.076,.085,blend(leg,calf,.21)),(-.359,x,.002,.081,.089),
                (-.227,x,0,.092,.103),(-.106,x,-.003,.098,.118),
                (-.041,x,-.009,.094,.119,blend(leg,'Hips',.29)),
                (.046,x*.94,0,.086,.102,blend(leg,'Hips',.87))]
            self.loft(leg,self.pants,rows if self.near else [rows[i] for i in [0,4,6,9,10,12]],10,.91)
            colour = self.shoe
            sole = 'ded9d1' if self.style in [1,2,5,7,8,10] else '241f20'
            self.loft(foot,sole,[(-.945,x,.049,.06,.129),(-.931,x,.052,.069,.137),
                                 (-.916,x,.052,.069,.137)],12,.66)
            self.loft(foot,colour,[(-.918,x,.052,.064,.134),(-.895,x,.053,.067,.135),
                                   (-.88,x,.051,.063,.127),(-.865,x,.024,.061,.096),
                                   (-.83,x,-.003,.047,.057),(-.809,x,-.008,.043,.049)],12,.68)
            if self.near:
                self.loft(calf,shade(self.pants,.76),[(-.845,x,0,cuff+.005,.08),(-.821,x,0,cuff+.005,.08)],10,.91)
                for i in range(3):
                    y = -.872+.009*i
                    z = .141-.015*i
                    self.band(foot,shade(sole,.84),[(x-.033,y-.002,z-.007),(x,y+.002,z),(x+.033,y-.002,z-.007)],.003,1)

    def face(self):
        bone, skin, hair = 'Head', self.skin_tone, self.hair
        jaw = (.072 if self.female else .081) + (self.style%3-1)*.004
        sex = self.female
        # Stirn, Wangenknochen, Kieferrand und Nasenwurzel.
        rows = [(.546,0,.066,.031,.044,bone,.7),(.567,0,.038,jaw*.86,.082),
                (.601,0,.016,jaw,.103),(.629,0,.012,.089,.11),
                (.654,0,.011,.092,.106,bone,.94),(.68,0,.011,.093,.111),
                (.72,0,.005,.093,.109),(.762,0,0,.078,.093),(.788,0,-.006,.047,.061)]
        def sculpt(k, p, u, v, _):
            x,y,z = p
            if v>0 and y<.703:
                z += (.005 if y<.6 else .012)*u**2*v
            if y<.615:
                y += .015*(1-v)
            return x,y,z
        self.loft(bone, skin, rows if self.near else rows[::2],16,.91,sculpt)
        if self.near:
            for s in [-1,1]:
                # Ohrmuschel mit dunklerem Innenprofil.
                self.drop(bone,skin,s*.094,.642,.006,.016,.036,.026)
                self.drop(bone,shade(skin,.65),s*.105,.646,.014,.006,.021,.014,n=6)
                eye = '49372f' if self.style%3 else '425850'
                self.drop(bone,'ebe6db',s*.036,.655,.111,.018,.008,.006)
                self.drop(bone,eye,s*.034,.655,.116,.008,.008,.003)
                self.drop(bone,'292227',s*.034,.655,.118,.005,.006,.002,n=6)
                self.drop(bone,'fdfaf3',s*.034+.002,.658,.12,.002,.002,.001,n=5)
                self.band(bone,'392522',[(s*.018,.656,.119),(s*.033,.663,.118),(s*.049,.661,.112),(s*.056,.655,.106)],.0019,1)
                self.band(bone,shade(hair,.54),[(s*.016,.675,.122),(s*.034,.679+.003*sex,.119),
                          (s*.052,.678,.111),(s*.063,.675,.103)],.0034 if sex else .0044,1)
                if 'brille' in self.extra:
                    shape = [(.009,.665),(.023,.671),(.052,.67),(.068,.665),(.062,.645),
                             (.053,.639),(.022,.638),(.012,.644),(.009,.665)]
                    for (x,y),(u,v) in zip(shape,shape[1:]):
                        self.band(bone,'362d2b',[(s*x,y,.133-x*.18),(s*u,v,.133-u*.18)],.0027,1 if abs(x-u)>abs(y-v) else 0)
                    self.band(bone,'352e2b',[(s*.067,.664,.121),(s*.091,.665,.063),(s*.1,.67,.006)],.0032,1)
                    self.band(bone,'352e2b',[(0,.664,.134),(s*.013,.662,.131)],.002,1)
            self.loft(bone, skin, [(.611,0,.115,.012,.009,bone,.76),(.619,0,.126,.016,.016),
                                (.625,0,.127,.013,.018),(.641,0,.117,.01,.016),(.675,0,.116,.008,.009)],8)
            mouth = '9a4e47' if sex else '834335'
            self.drop(bone,mouth,0,.594,.121,.027,.0065 if sex else .005,.004)
            self.band(bone,'5c342e',[(-.027,.596,.119),(-.012,.595,.125),(0,.594,.126),(.012,.595,.125),(.027,.596,.119)],.0017,1)
            if 'bart' in self.extra:
                self.loft(bone,shade(hair,.74),[(.53,0,.068,.031,.045),(.55,0,.045,.063,.08),
                          (.567,0,.042,.078,.086),(.585,0,.031,.083,.092)],12,.78)
                for s in [-1,1]:
                    self.band(bone,hair,[(s*.084,.668,.044),(s*.081,.613,.076),
                                          (s*.065,.58,.104),(s*.038,.564,.121)],.016)
                    self.band(bone,hair,[(s*.002,.607,.124),(s*.022,.604,.123),(s*.036,.599,.119)],.0042,1)
        self.coiffure()

    def coiffure(self):
        bone, hair, kind = 'Head', self.hair, self.hairstyle
        long = kind in ['lang','wellen','pony','bob']
        volume = {'locken':1.21,'wellen':1.25,'lang':1.12,'tolle':1.05,'licht':.98}.get(kind,1)
        def hairline(k,p,u,v,a):
            x,y,z = p
            y += (.071 if k==0 else .031 if k==1 else 0)*v
            if k==0:
                z += max(0,-v)*.05
                y += max(0,-v)*.026
                y += max(0,v)*.012
            if k==1:
                z += max(0,-v)*.012
            if k<3:
                y += .007*sin(5*a+.35*self.style)+.008*u
            if kind=='licht':
                z -= max(0,v)*.084
                y += max(0,v)*.033 if k<2 else -.007
            if kind in ['locken','wellen','strubbel']:
                ripple = .01*sin(7*a+k*1.9)
                x += ripple*u
                z += ripple*v
            return x, y, z
        self.loft(bone, hair, [(.618,0,-.002,.101*volume,.128,bone,.68),
                        (.685,0,-.004,.103*volume,.128*volume),
                        (.742,0,-.007,.098*volume,.119*volume),
                        (.785,0,-.01,.076*volume,.091*volume),
                        (.805+(volume-1)*.08,0,-.015,.041,.046)],16,.93,hairline)
        if long:
            base = {'bob':.527,'wellen':.429,'pony':.49,'lang':.363}[kind]
            self.loft(bone,hair,[(base,.012,-.134,.08,.035,bone,.6),(base+.062,0,-.12,.115,.05),
                                (.627,0,-.068,.117,.081),(.731,0,-.042,.103,.096)],12)
            for s in [-1,1]:
                self.loft(bone,hair,[(base+.038+s*.026,s*.102,.003,.016,.032),
                                 (.565,s*.104,-.005,.035,.071),(.694,s*.089,.014,.033,.074),
                                 (.758,s*.069,.022,.029,.061)],8)
        if kind=='knoten':
            self.drop(bone,hair,0,.767,-.134,.078,.071,.071,n=10)
        if kind=='zopf':
            self.loft(bone,hair,[(.438,.037,-.176,.026,.028),(.522,.036,-.168,.041,.043),
                           (.661,0,-.162,.055,.054),(.722,0,-.111,.032,.037)],9)
            self.drop(bone,'443130',0,.71,-.119,.044,.022,.038)
        if kind in ['tolle','seitlich','strubbel','pony']:
            low = .686 if kind=='pony' else .723
            self.loft(bone,hair,[(low,.006,.105,.075,.021),(low+.024,-.005,.099,.097,.04),
                      (.777,-.009,.076,.086,.065),(.806,-.031,.043,.06,.072),
                      (.832 if kind=='tolle' else .816,-.045,.037,.029,.026)],10)
        if self.near and kind in ['locken','wellen','strubbel']:
            for i in range(10):
                a = i*tau/10
                self.drop(bone,shade(hair,1+.12*cos(3*a)),.084*sin(a),.746+.012*sin(4*a),
                         .091*cos(a),.042,.053,.049,n=6,shear=.014)
        if self.near and kind in ['lang','bob','seitlich']:
            for s in [-1,1]:
                self.loft(bone,shade(hair,1.18),[(.665,s*.091,.064,.012,.033),(.731,s*.069,.085,.034,.038),
                                     (.778,s*.042,.069,.048,.036),(.798,.02,.035,.037,.042)],8)


    def mesh(self, rig, material):
        self.body()
        self.limbs()
        self.face()
        self.accessories()
        mesh = bpy.data.meshes.new(f'Person{self.style:02d}_{"nah" if self.near else "mittel"}')
        mesh.from_pydata(self.points, [], self.faces)
        if mesh.validate(verbose=True):
            raise RuntimeError(mesh.name)
        mesh.update()
        mesh.materials.append(material)
        clothes = mesh.attributes.new(name='_Kleidung', type='FLOAT', domain='POINT')
        for v, colour in zip(clothes.data, self.colours):
            v.value = self.dye.get(colour[:3], 0)
        tones = mesh.color_attributes.new(name='Farbe', type='BYTE_COLOR', domain='POINT')
        for v, colour in zip(tones.data, self.colours):
            v.color = colour
        for face in mesh.polygons:
            face.use_smooth = True
        obj = bpy.data.objects.new(mesh.name, mesh)
        obj['palette'] = [int(value,16) for value in [self.top,self.pants,self.skin_tone,self.hair,self.shoe]]
        bpy.context.collection.objects.link(obj)
        obj.parent = rig
        groups = {bone.name: obj.vertex_groups.new(name=bone.name) for bone in rig.data.bones}
        for i, weights in enumerate(self.skin):
            for name, w in weights.items():
                groups[name].add([i], w, 'REPLACE')
        modifier = obj.modifiers.new('Skelett', 'ARMATURE')
        modifier.object = rig
        return obj


def render(models):
    PREVIEW.mkdir(exist_ok=True, parents=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 4
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 2
    scene.world.use_nodes = True
    scene.world.node_tree.nodes['Background'].inputs['Color'].default_value = (.5, .6, .76, 1)
    scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value = .75
    scene.view_settings.view_transform = 'Standard'
    bpy.ops.object.camera_add()
    camera = scene.camera = bpy.context.object
    camera.data.type = 'ORTHO'
    for location, energy in [((-3,-5,6),790), ((5,-2,2),280), ((2,4,5),590)]:
        bpy.ops.object.light_add(type='AREA', location=location)
        light = bpy.context.object
        light.rotation_euler = (-Vector(location)).to_track_quat('-Z','Y').to_euler()
        light.data.energy = energy
        light.data.shape = 'DISK'
        light.data.size = 4
    for obj in models:
        obj.modifiers.clear()
        obj.parent = None
    def image(name, width, height, scale, focus, rotate=0, row=None):
        scene.render.resolution_x = width
        scene.render.resolution_y = height
        camera.location = (0,-10,focus+.44)
        camera.rotation_euler = (Vector((0,0,focus))-camera.location).to_track_quat('-Z','Y').to_euler()
        camera.data.ortho_scale = scale
        for i, obj in enumerate(models):
            obj.hide_render = not obj.name.endswith('_nah') or (row is not None and i//12!=row)
            col = i//2%6
            obj.location = ((col-2.5)*(scale/6),0,0 if row is not None else (scale*height/width)*(1 if i<12 else -1)/4)
            obj.rotation_euler.z = rotate
        scene.render.filepath = str(PREVIEW / (name+'.png'))
        bpy.ops.render.render(write_still=True)
    image('blender-vorn',1536,1280,5.0,-.036)
    for row in (0,1):
        image('blender-gesichter-'+str(row),1600,320,2.05,.665,.24,row)
    image('blender-seite',1536,1280,5.0,-.036,1.57)
    image('blender-hinten',1536,1280,5.0,-.036,2.92)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.world = bpy.data.worlds.new('Himmel')
    rig = skeleton()
    material = bpy.data.materials.new('Passanten')
    material.use_nodes = True
    tree = material.node_tree
    color = tree.nodes.new('ShaderNodeVertexColor')
    color.layer_name = 'Farbe'
    shader = tree.nodes.get('Principled BSDF')
    tree.links.new(color.outputs['Color'],shader.inputs['Base Color'])
    shader.inputs['Roughness'].default_value = .82
    models = [Figure(i, near).mesh(rig, material) for i in range(len(STYLES)) for near in [True,False]]
    result = bpy.ops.export_scene.gltf(filepath=str(OUT), export_format='GLB',
                 export_animations=False, export_vertex_color='ACTIVE', export_attributes=True, export_extras=True, export_texcoords=False,
                 export_meshopt_compression_enable=True, export_meshopt_extension='EXT_meshopt_compression')
    if 'FINISHED' not in result:
        raise RuntimeError(result)
    print(OUT, OUT.stat().st_size)
    if '--preview' in sys.argv:
        render(models)


if __name__=='__main__':
    main()
