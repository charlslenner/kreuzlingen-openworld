// Die Ecke der Startkante liegt im Spiel bei [864.45,574.25] m östlich
// und südlich des Adresspunkts. Näherung aus dem Mittelpunkt der Sporthalle
// in area.json und dem Verlauf ihrer Längsfassaden (35,4° im Kartenraster).
export const EGELSEE=Object.freeze({
  x:100.24398477063914,y:9,z:-1009.1144348225845,yaw:1.4249603875265968
})
const c=Math.cos(EGELSEE.yaw),s=Math.sin(EGELSEE.yaw)

// Blender X, -Y. Die zweite Halle hat im Original eigene, um 10°
// gedrehte Achsen. Alle Kollisionen und Wasserflächen teilen diesen Bezug.
export function egelseeWorld(x,z) {
  return [EGELSEE.x+c*x+s*z,EGELSEE.z-s*x+c*z]
}
export function egelseeLocal(x,z) {
  x-=EGELSEE.x
  z-=EGELSEE.z
  return [c*x-s*z,s*x+c*z]
}
export const familyAngle=Math.PI/18
const a=Math.cos(familyAngle),b=Math.sin(familyAngle),fx=-96/5.82,fz=536/5.82
export function fromFamily(x,z) {
  return [fx+a*x+b*z,fz-b*x+a*z]
}
export function toFamily(x,z) {
  x-=fx
  z-=fz
  return [a*x-b*z,b*x+a*z]
}
export function nearEgelsee(x,z) {
  return x>EGELSEE.x-65 && x<EGELSEE.x+145 && Math.abs(z-EGELSEE.z)<54
}

// Die beiden Strassenhäuser bleiben erhalten. Vom zusammenhängenden
// Schulkomplex nur den Teil unter dem Familienbad und seinen Garderoben
// ersetzen. Die übrigen Aussenkanten bleiben die bisherigen Kartenpunkte.
export const egelseeFootprints=[
  [[856.88,563.55],[888.84,586.56],[864.59,620.46],[832.64,597.85],[848.66,574.98]],
  [[844.61,573.87],[847.88,576.21],[832.64,597.85],[833.45,598.23],[813.52,626.41],
    [798.44,619.11],[798.44,619.51],[798.04,619.52],[805.88,591.21],[823.5,603.68]],
  [[893.33,571.18],[897.03,574.31],[889.99,584.12],[885.9,581.39]],
  [[860.25,552.22],[879.91,565.85],[873.26,575.24],[856.88,563.55],[848.66,574.98],
    [847.88,576.21],[844.61,573.87]]
]
export function egelseeSchool(buildings,project) {
  const corner=String(project([798.44,619.11]))
  const h=buildings.find(b=>String(b.p[0])===corner && b.p.length===44)
  if(!h || h.v || h.frontage || h.site) throw Error('Schulanschluss beim Bad Egelsee prüfen')
  const joint=[[5.1,38.06],[36.06,38.06],[36.06,22],[40,22],[40,15],
    [36.06,15],[36.06,-5.06],[28.06,-5.06],[28.06,-14.06],[26.4,-14.06]]
  h.p=h.p.slice(5,24).concat(joint.map(p=>egelseeWorld(...fromFamily(...p))))
}

// Nur zu Fuss entlang der Hauptstrasse, durch den Zugang zwischen 88
// und 90 und bis in die Hallen. Der Fahrbereich bleibt der 1-km-Kreis.
// Die überlappenden Rechtecke enden hinter den physischen Aussenwänden.
const approach=[[-46,-51,12,-37],[-2.4,-44,12.5,-12],[-14,-14.3,28.5,36.5],
  [-14,35,-10,49],[-35.5,47.25,-10,75.52]]
const family=[[-6.7,-18,13.8,4],[0,-14,28,21],[27,-5,36,21],
  [7,20,36,38],[35,18,39,21]]
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x))

// Beim Streifen einer Ecke auf den nächsten erlaubten Punkt gleiten.
// Insbesondere ausserhalb des Kreises nie zurück zur Tamoil springen.
export function limitToEgelsee(pos,excess) {
  if(!nearEgelsee(pos.x,pos.z)) return false
  const [x,z]=egelseeLocal(pos.x,pos.z)
  let best=excess*excess,point
  function test(regions,u,v,transform) {
    for(const [l,t,r,d] of regions) {
      const i=clamp(u,l,r),j=clamp(v,t,d)
      const dist=(i-u)**2+(j-v)**2
      if(!dist) return true
      if(dist<best) {
        best=dist
        point=transform?fromFamily(i,j):[i,j]
      }
    }
    return false
  }
  if(test(approach,x,z,false) || z>60 && test(family,...toFamily(x,z),true)) return true
  if(!point) return false
  ;[pos.x,pos.z]=egelseeWorld(...point)
  return true
}

function within(regions,x,z) {
  return regions.some(([l,t,r,d])=>x>=l-1e-6 && x<=r+1e-6 && z>=t-1e-6 && z<=d+1e-6)
}

// Am normalen Kreis bleibt der Hinweis auf die Weltgrenze stehen.
// Am Fussweg zeigt er, wo man aussteigen oder zur Einfahrt abbiegen kann.
export function egelseeBoundary(x,z,driving) {
  if(!nearEgelsee(x,z)) return
  const [u,v]=egelseeLocal(x,z)
  if(within(approach,u,v) || v>60 && within(family,...toFamily(u,v))) {
    if(driving) return 'Weiter zu Fuss · Bad Egelsee'
    if(v< -14.3 && (u>11.5 || v< -50.2 || u< -2.4 && v> -37.8))
      return 'Zum Bad · Eingang bei Nr. 88a'
    return ''
  }
  if(u>=-46 && u< -30 && v>=-56 && v<=34) return 'Bad Egelsee · Zugang via Hauptstrasse'
}

function rect(l,t,r,d,family=false) {
  return [[l,t],[r,t],[r,d],[l,d]].map(p=>egelseeWorld(...(family?fromFamily(...p):p)))
}
// Unter dem Vorplatz liegen die Garderoben. In den Becken bleiben die
// Fliesen und Markierungen bis zum tiefsten Punkt sichtbar.
export const egelseeCuts=[
  rect(-13.88,-14.15,28.34,-3.35),rect(-.18,-.18,25.18,33.18),
  [[-35.5,47.25],[-29.25,47.25],[-29.25,66],[-29.28,66]].map(p=>egelseeWorld(...p)),
  rect(-.12,-14.6,10.12,.12,true),rect(9.98,-11.12,25.12,.12,true),
  rect(14.88,4.88,27.62,13.12,true),rect(1.88,5.88,10.12,13.32,true)
]
export const egelseePaving=[
  {p:rect(-1.5,-41.8,11.8,-14.22),color:'#c2bdb3',surface:'paving',roadway:true},
  {p:rect(-14,-19.4,28.5,-14.24),color:'#a9a7a0',surface:'concrete',roadway:true}
]

export function gradeEgelsee(cm,size,step) {
  const middle=(size*size-1)/2
  for(let i=Math.floor((EGELSEE.x-32)/step);i<=(EGELSEE.x+144)/step;i++)
    for(let j=Math.floor((EGELSEE.z-48)/step);j<=(EGELSEE.z+52)/step;j++) {
      const [x,z]=egelseeLocal(i*step,j*step)
      const [u,v]=toFamily(x,z)
      const main=Math.max((-15-x)/3,(x-30)/5,(-17-z)/9,(z-39)/7)
      // Der schmale Glasgang liegt zwischen den beiden Geländeverläufen.
      // Auch die benachbarten Rasterpunkte unter seine Bodenplatte legen.
      const corridor=Math.max((-16.25-x)/3,(x+7.75)/4,(34-z)/3,(z-50)/3)
      const link=Math.max((-31-x)/2,(x+8)/7,(45-z)/5,(z-78)/6)
      const hall=Math.max((-8-u)/6,(u-38)/6,(-20-v)/7,(v-40)/6)
      const d=clamp(Math.min(main,corridor,link,hall),0,1)
      if(d>=1) continue
      const k=middle+j*size+i
      const top=EGELSEE.y-.14+3.92*clamp((-z-5)/6,0,1)
      cm[k]=Math.round(100*top+(cm[k]-100*top)*d*d*(3-2*d))
    }
}
