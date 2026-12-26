"""Motorhaube, Windschutzscheibe, Verdeckabdeckung und Heckdeckel."""
from math import sin, cos, pi, tau, exp
from geometry import (Part, SIDES, mix, sample, steps, paint, lip, glass, black, rubber, satin,
                      chrome, mirror, top, card)
from fascia import end, SPAN
from body import height

US = [-v for v in reversed(SPAN[1:])]+SPAN


def hood(u, t):
    x,y,z = end(1,u,.774)
    v = u/.85
    h = mix(.656-.132*v*v, y, t)
    # Leicht erhöhter Mittelteil und zwei Zuläufe im vorderen Haubenteil.
    b = abs(v)/(1+.22*(1-t))
    crown = sample([(0,.034),(.27,.033),(.334,.031),(.36,.027),(.387,.021),
                    (.45,.018),(.86,.009),(1,0)], b) * (1-v**10)
    z = height(h) + crown * min(1, (1-t)*8)
    return x,h,z


def deck(root):
    p = Part()
    stations = steps(24)
    us = sorted(US+[s*u for s in SIDES for u in (.273,.284,.31,.321,.33,.342,.365,.38)])
    p.grid(paint,[[hood(u,t) for u in us] for t in stations],(0,0,1))
    for s in SIDES:
        p.pipe(black,[hood(s*.742,t) for t in stations],.0027)
        p.pipe(lip,[hood(s*.751,t) for t in stations],.0014,4)
        p.pipe(black,[end(1,s*.742,z) for z in (.774,.768,.753,.735,.72)],.0024)
    p.pipe(black,[hood(u,1) for u in US],.0023,5)
    p.pipe(black,[hood(u,.115) for u in US if abs(u)<.75],.0023,5)
    # Luftgitter und Wischerfüsse am Wasserkasten
    p.grid(satin,[[hood(u,t) for u in steps(28,-.71,.71)] for t in (.009,.02,.065,.092,.102)],(0,0,1))
    for i in range(46):
        p.pipe(black,[(x,y,z+.003) for x,y,z in (hood(-.673+i*.03,t) for t in (.019,.089))],.004,4)
    p.build(root,'Haube und Windlauf')

    def tail(u,t):
        x,y,z = end(-1,u,.908)
        y = mix(-1.122,y,t)
        return x,y,height(y)+.012*(1-(u/.85)**2)*min(1,(1-t)*8)
    r = Part()
    r.grid(paint,[[tail(u,t) for u in US] for t in steps(15)], (0,0,1))
    for s in SIDES:
        r.pipe(black,[tail(s*.729,t) for t in steps(12,.32,1)],.0027)
        r.pipe(black,[end(-1,s*.729,z) for z in (.908,.905,.892,.876,.822)],.0025)
    r.pipe(black,[tail(u,.352) for u in US if abs(u)<.74],.0024)
    for x in (-.51,-.265,0,.265,.51):
        r.box(satin,(x,-1.806,.936),(.032,.519,.017),.004)
        r.box(rubber,(x,-1.808,.945),(.019,.49,.005))
    for s in SIDES:
        r.pipe(satin,[(s*.543,-1.585,.927),(s*.543,-1.601,.969),(s*.543,-1.63,.986),
                      (s*.543,-2.017,.979),(s*.543,-2.06,.967),(s*.543,-2.072,.921)],.014,8)
    r.box(satin,(0,-2.032,.965),(1.105,.065,.049),.014)
    r.build(root,'Kofferraum und Gepäckträger')


def wind(u,v):
    return (u*mix(.749,.647,v),
            mix(.681-.146*u*u,.168-.071*u*u,v)+.011*sin(pi*v),
            mix(.889-.025*u*u,1.279-.028*u*u,v))


def windshield(root):
    p, frame = Part(), Part()
    p.grid(glass, [[wind(u,v) for u in steps(30,-1,1)] for v in steps(6)],(0,1,1))
    p.build(root,'windshield')
    for s in SIDES:
        vs=steps(12)
        frame.pipe(paint,[wind(s,v) for v in vs], [.036-.007*v for v in vs],10)
        frame.pipe(satin,[wind(s*.984,v) for v in vs],.027,10)
        frame.pipe(rubber,[wind(s*.945,v) for v in vs],.008,6)
        frame.pipe(chrome,[(x,y+.026,z+.011) for x,y,z in (wind(s*1.008,v) for v in vs)],.0039)
    us=steps(28,-1,1)
    frame.pipe(satin,[wind(u,1) for u in us],.031,10)
    frame.pipe(black,[wind(u,.942) for u in us],.014)
    frame.pipe(chrome,[(x,y+.02,z+.022) for x,y,z in (wind(u,1) for u in us)],.004)
    frame.pipe(rubber,[wind(u,0) for u in us],.021,8)
    frame.grid(card,[[wind(u,0) for u in us],[(u*.717,.535,.831) for u in us]],(0,-1,1))
    frame.grid(rubber,[[wind(u,0) for u in us],[hood(u*.85,0) for u in us]],(0,1,1))
    # Zwei Wischerarme mit eigener Schiene und Gummilippe
    for a,b in [(-.23,-.85),(.625,-.103)]:
        def wiper(t,r):
            x,y,z=wind(mix(a,b,t),.038+sin(pi*t)*.024)
            return (x,y+r,z+r*.85)
        frame.pipe(satin,[wiper(t,.018) for t in steps(5,0,.53)],.006)
        frame.pipe(black,[wiper(t,.008) for t in steps(8,.087,1)],.006)
        for t in (.231,.77):
            frame.pipe(black,[wiper(t,.008),wiper(.51,.019)],.0035)
    frame.pipe(satin,[(0,.19,1.244),(0,.114,1.173)],.011,8)
    frame.box(satin,(0,.109,1.173),(.218,.036,.07),.014)
    frame.box(mirror,(0,.089,1.173),(.196,.005,.055),.002)
    # Stabantenne auf dem rechten Kotflügel.
    frame.pipe(satin,[(.692,.871,.851),(.692,.864,.899)],[.019,.01],10)
    frame.pipe(satin,[(.692,.864,.896),(.693,.807,1.379)],[.0035,.0016],7)
    frame.build(root,'Scheibenrahmen und Wischer')


def boot(root):
    """Aufliegende Verdeckpersenning mit Keder, Druckknöpfen und Seitenfalten."""
    p=Part()
    def row(x):
        q=abs(x)/.774
        a=-1.071+.294*q**8
        b=-1.542+.1*q**5
        h=.094+.071*exp(-((q-.78)/.17)**2)+.006*sin(x*32)
        h*=max(.06,1-q**18)
        return [(x,mix(a,b,v),.901+h*w) for v,w in
                [(0,-.31),(.002,.37),(.038,.63),(.126,.852),(.29,1),(.49,.944),
                 (.72,.704),(.86,.368),(.91,.335),(.955,.21),(.98,.25),(1,.15),(1,-.32)]]
    xs=steps(40,-.774,.774)
    rows=[row(x) for x in xs]
    p.grid(top,rows,(0,0,1))
    p.grid(rubber,[[r[0],r[-1]] for r in rows],(0,0,-1))
    p.box(top,(0,-1.135,.844),(1.365,.143,.102),.025)
    for s in SIDES:
        p.face(top,row(s*.774),(s,0,0))
        p.pipe(rubber,[row(s*.637)[i] for i in range(1,12)],.0028,5)
    p.pipe(rubber,[r[-2] for r in rows],.005)
    p.pipe(card,[r[2] for r in rows],.003)
    for x in steps(8,-.72,.72):
        a,b,c=row(x)[-2]
        p.pipe(chrome,[(a,b,c),(a,b-.005,c+.005)],.006,8)
    p.build(root,'Verdeck · gefaltet')
