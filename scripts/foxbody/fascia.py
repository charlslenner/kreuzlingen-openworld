"""Stossfänger, gestufte Lufteinlässe, Leuchten und Kofferraum."""
from math import sqrt, cos, sin, pi
from geometry import (Part, SIDES, material, sample, mix, steps, paint, lip, satin, black, rubber,
                      silver, chrome)
from body import FRONT, REAR, width, section, BELT

amber = material('Blinker', 'f78119', .18, .192, .64)
amber_light = material('Blinker · Prismen', 'ffb34d', .31, .19, .5)
red = material('Schlusslicht', 'ae0617', .24, .22, .55)
bright = material('Bremslicht', 'f1131c', .23, .173, .57)
garnet = material('Leuchtenrand', '54061a', .22, .21, .47)
opal = material('Streuscheibe', 'e8f1f5', .34, .185, .46)
clear = material('Reflektor', 'aab5c5', .49, .16, .36)
prism = material('Prismen', 'f5f8fb', .51, .137, .37)
smoke = material('Scheinwerferglas', 'afc0d3', .08, .076, .21, .18)
# Längsprofil, getrennt von der Breite für die stark eingezogenen Ecken.
NOSE = [(.166, 2.01), (.178,2.156), (.196,2.183), (.214,2.179), (.239,2.141),
        (.268,2.13), (.289,2.161), (.302,2.184), (.312,2.199), (.330,2.213),
        (.359,2.224), (.397,2.229), (.474,2.233), (.502,2.229), (.516,2.215),
        (.524,2.201), (.531,2.158), (.548,2.154), (.717,2.098), (.735,2.087),
        (.753,2.06), (.768,2.013), (.774,1.976)]
TAIL = [(.166,2.113), (.206,2.232), (.228,2.259), (.278,2.279), (.367,2.309),
        (.399,2.318), (.489,2.318), (.51,2.309), (.532,2.284), (.552,2.229),
        (.56,2.217), (.816,2.205), (.876,2.193), (.892,2.181), (.905,2.153), (.908,2.139)]
SPAN = [.0,.10,.20,.25,.30,.40,.5,.58,.63,.68,.71,.74,.765,.781,.797,.81,.822,.832,
        .84,.845,.848,.8496,.85]


def end(sign, u, z, offset=0):
    """u ist die Bogenkoordinate des Querprofils, von der Mitte bis zur Seite."""
    bound = FRONT if sign>0 else REAR
    length = sample(NOSE if sign>0 else TAIL,z)
    t = u/.85
    if sign>0 and .178<=z<.312:
        length = mix(length,2.126+(z-.178)*.54, max(0,min(1,(abs(t)-.66)/.21)))
    a = .21*t*t + .135*t**6 + .655*(1-sqrt(max(0,1-t**16)))
    return (t*width(bound,z)+offset*t**11, sign*mix(length,abs(bound),a)+sign*offset*(1-t**16), z)


def patch(part, mat, sign, left, right, bottom, high, depth=.004, nx=6, ny=2):
    # Linke und rechte Begrenzung dürfen geneigt sein.
    def edge(e,t):
        return mix(*e,t) if isinstance(e,tuple) else e
    rows = []
    for t in steps(ny):
        z = mix(bottom,high,t)
        rows.append([end(sign,u,z,depth) for u in steps(nx,edge(left,t),edge(right,t))])
    part.grid(mat, rows, (0,sign,0))


def ends(root, sign):
    p = Part()
    prof, bound = (NOSE, FRONT) if sign>0 else (TAIL, REAR)
    zz = sorted(set([z for z,_ in section(bound)] + [z for z,_ in prof]))
    us = [-v for v in reversed(SPAN[1:])] + SPAN
    p.grid(paint, [[end(sign,u,z) for u in us] for z in zz], (0,sign,0))
    p.grid(black, [[end(sign,u,.166) for u in us],[(u*.74, bound,.166) for u in us]], (0,0,-1))
    for s in SIDES:
        # Dunkle, um die Ecken laufende Gummipuffer.
        center = .246 if sign>0 else .008
        for i,(a,b) in enumerate(zip(BELT,BELT[1:])):
            def line(z,d):
                cut = center + max(0,abs(z-.455)-.039)*.84
                values = [(cut,.001),(cut+.004,.006),(cut+.012,.011),(cut+.019,.012)]
                values += [(u, .012) for u in SPAN if u>cut+.019]
                return [end(sign,s*u,z, min(d,amt) if u<.72 else mix(min(d,amt),d,(u-.72)/.13)) for u,amt in values]
            low,high = line(*a), line(*b)
            mat = (black if i in (0,5,9) else satin) if sign>0 else (rubber if i in (0,5,9) else paint)
            p.grid(mat,[low,high],(0,sign,0))
        if sign>0:
            patch(p,black,1, s*.005,s*.25,.507,.512,.001)
    p.pipe(black,[end(sign,u,.526 if sign>0 else .549,.0015) for u in us],.002,5)
    p.build(root,'Frontschürze' if sign>0 else 'Heckschürze')


def lamp(part, s, a, b, c, d, is_main=False, orange=False):
    """Streuscheibe mit horizontalen und vertikalen Lichtbrechungsrippen."""
    def pt(u, t, depth):
        x = mix(mix(a,c,t),mix(b,d,t),u)
        return end(1,s*x,.552+.155*t,depth+.004*sin(pi*u)*sin(pi*t))
    def pane(mat, x0, x1, y0, y1, offset, nu=6, nv=4):
        part.grid(mat, [[pt(u,v,offset) for u in steps(nu,x0,x1)] for v in steps(nv,y0,y1)], (0,1,0))
    pane(black,0,1,-.035,1.03,.008)
    pane(amber if orange else chrome,.014,.986,.018,.985,.011)
    pane(amber_light if orange else opal,.044,.956,.051,.951,.013)
    if is_main:
        # Prismenbänder des Hauptreflektors.
        for i, mat in enumerate((clear,silver,chrome,prism,clear,opal,prism,clear)):
            pane(mat,.06,.94,.10+i*.1,.20+i*.1,.014,6,1)
        for i in range(9):
            u = .124+i*.095
            pane(prism,u,u+.009,.19,.82,.015,1,3)
            pane(silver,u+.013,u+.019,.198,.812,.015,1,3)
        for a0,a1 in ((.065,.174),(.812,.948)):
            for i in range(4):
                pane(clear,.057,.943,a0+i*.032,a0+i*.032+.009,.016,5,1)
        for z in (.19,.81):
            part.pipe(chrome,[pt(.072,z,.014),pt(.072,z,.021)],.005,8)
        pane(smoke,.025,.975,.042,.963,.018)
    else:
        for j in range(10):
            pane((amber,amber_light)[j%2] if orange else (clear,prism)[j%2],.064,.935,
                 .085+j*.084,.157+j*.084,.014+(j%2)*.001,4,1)
        for j in range(4):
            u=.115+j*.224
            pane(amber_light if orange else opal,u,u+.032,.071,.927,.016,1,3)


def front(root):
    ends(root,1)
    p, lamps = Part(), Part()
    for s in SIDES:
        # Hauptscheinwerfer, innen liegendes Standlicht, äusserer Blinker.
        patch(p,black,1,(s*.277,s*.351),(s*.833,s*.824),.538,.717,.005,16,8)
        lamp(lamps,s,.287,.419,.354,.438)
        lamp(lamps,s,.425,.692,.443,.706,True)
        lamp(lamps,s,.697,.778,.71,.781)
        lamp(lamps,s,.778,.838,.781,.814,orange=True)
        for z in (.546,.715):
            p.pipe(lip,[end(1,s*u,z,.009) for u in steps(13,.284 if z<.6 else .351,.82)],.004)
    # Schmaler Kühllufteinlass und darunter der breite Kanal im Bugspoiler.
    patch(p,lip,1,(-.22,-.315),(.22,.315),.539,.655,.003)
    patch(p,black,1,(-.212,-.305),(.212,.305),.552,.647,.006)
    for x in steps(8,-.23,.23):
        p.pipe(black,[end(1,x,.577,.008),end(1,x,.64,.008)],.003)
    for z,r,mat in [(.60,.008,satin),(.605,.0035,silver)]:
        p.pipe(mat,[end(1,x,z,.011) for x in steps(14,-.261,.261)],r)
    # Mittlere Spange ohne Markenlogo
    p.box(satin,(0,2.152,.602),(.084,.019,.031),.009)
    p.box(chrome,(0,2.162,.602),(.078,.006,.025),.003)
    p.box(lip,(0,2.166,.602),(.073,.004,.019),.002)
    patch(p,lip,1,(-.604,-.529),(.604,.529),.21,.304,.006,16,10)
    patch(p,black,1,(-.582,-.513),(.582,.513),.219,.299,.009,16,10)
    for u in steps(14,-.49,.49):
        p.pipe(rubber,[end(1,u,z,.012) for z in (.23,.266,.288)],.007,5)
    for z in (.253,.281):
        p.pipe(rubber,[end(1,u,z,.018) for u in steps(14,-.528,.528)],.006,5)
    p.build(root,'Grill und Lufteinlass')
    lamps.build(root,'Scheinwerfer und Blinker')


def rear(root):
    ends(root,-1)
    p, stop, reverse = Part(), Part(), Part()
    for s in SIDES:
        def band(obj,mat,a,b,c,d,h,n=8):
            patch(obj,mat,-1,s*a,s*b,c,d,h,n,2)
        # Breiter roter unterer Streifen und geteiltes oberes Band.
        band(p,black,.198,.838,.578,.812,.006,22)
        band(p,garnet,.21,.832,.588,.797,.012,22)
        for u in (.202,.833):
            p.grid(rubber, [[end(-1,s*u,z,d) for z in steps(6,.581,.808)]
                            for d in (-.002,.015)],(s if u>.5 else -s,0,0))
        for j,(a,b) in enumerate([(.217,.357),(.363,.562),(.568,.717),(.723,.829)]):
            band(stop,red,a,b,.598,.696,.016)
            band(stop,bright,a,b,.619,.678,.018)
            obj = reverse if j==0 else stop
            band(obj,opal if j==0 else red,a,b,.713,.788,.016)
            for k in range(4):
                z=.72+k*.016
                band(obj,clear if j==0 else bright,a,b,z,z+.006,.017,5)
        band(p,satin,.201,.832,.697,.711,.018,18)
        band(p,rubber,.203,.838,.802,.813,.011,18)
    patch(p,satin,-1,-.182,.182,.576,.799,.009)
    patch(p,black,-1,-.166,.166,.601,.769,.014)
    # Leere Halterung für das spätere Kontrollschild.
    patch(p,rubber,-1,-.152,.152,.609,.761,.017)
    for s in SIDES:
        for z in (.626,.748):
            p.pipe(silver,[(s*.106,-2.228,z),(s*.106,-2.234,z)],.004,8)
    p.pipe(chrome,[(0,-2.199,.844),(0,-2.213,.844)],.014,12)
    p.box(black,(0,-2.214,.844),(.003,.003,.012))
    p.pipe(black,[end(-1,u,.822,.001) for u in steps(28,-.745,.745)],.0024)
    stop.box(red,(0,-2.066,.964),(.271,.007,.024),.003)
    p.build(root,'Kennzeichenmulde und Heckblende')
    stop.build(root,'brake')
    reverse.build(root,'reverse')
