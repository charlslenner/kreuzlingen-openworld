import { bahnhof, haupt, kreisel, loewen, untersee } from './area.js'
import { footpaths } from './footpaths.js'
import { elevation } from './landmarks.js'
import { pedestrianFloor } from './pedestrianSafety.js'
import { distance, shopGate } from './shopAisles.js'
import { terrain } from './terrain.js'

// Lokale Spielwege, in Metern ab dem Knoten auf dem bestehenden Trottoir.
// y ist wie bei den Passanten die Höhe über dem Gelände. Eine Querung
// gehört zur Kante vom gekennzeichneten Punkt zu seinem Nachfolger.
const at=([x,z],y=0)=>({x,z,y})
const cross=point=>({...point,cross:true})
const network=new Map()
const empty=[]
const pathLengths=new Map()
const limits={sample:.16,step:.32,margin:.38,drift:.002}

function branch(index,node,kind,label,path,look,place) {
  const route=footpaths[index]
  const id=place??(kind==='shop'?'tamoil':index+'-'+node+'-'+kind)
  let last=route[node],length=0
  for(const q of path) {
    length+=distance(last,q)
    last=q
  }
  network.get(route).push({id,node,kind,label,path,look,place,distance:length})
}

for(const route of footpaths) {
  network.set(route,[])
  const lengths=[0]
  for(let i=1;i<route.length;i++) lengths.push(lengths[i-1]+distance(route[i-1],route[i]))
  pathLengths.set(route,lengths)
}

// Getrennte Gassen beidseits des parkierten Mustangs. Auf der Westseite
// bis hinter die Waschanlage auf dem Trottoir bleiben. Im letzten Stück
// zwischen den Inseln läuft der Motorradfahrer östlich am Kunden vorbei.
branch(0,17,'shop','Tamoil',[
  at([.72,25]),at([.62,17.2]),at([-.38,12.2]),at([-.38,6.6]),shopGate
])
branch(1,23,'shop','Tamoil',[
  at([-5.25,29.4]),at([-3.81,26.4]),at([-3.8,15.48]),at([-1.67,12.48]),at([-1.67,6.6]),shopGate
])
branch(0,24,'stop','Haltestelle Weiherstrasse',[at([17.75,29.23])],at([20.88,29.69]))
branch(0,5,'view','Fachwerkgiebel',[at([-33,39.57])],at([-44.5,28.7]))
branch(1,32,'bench','Haltestelle Weiherstrasse',[at([10.88,40.57])],null,'weiher')
branch(1,15,'view','Fachwerkgiebel',[at([-39.38,29.24])],at([-44.5,28.7]))
branch(2,9,'view','Glasvordächer',[at([-102.2,28.6])],at([-101.3,27.5]))
branch(2,31,'view','Giebelfassade',[at([-167.8,28.64])],at([-167.6,27.8]))
branch(2,78,'view','Konstanzerstrasse 38',[at([-137.9,39.7])],at([-138.7,45.4]))

const thaiWalk=[at([338.1,52.5]),at([338.18,49.9])]
branch(3,46,'window','Bär + Sohn',[at([181.2,34.08])],at([180.78,30.93]))
branch(3,98,'window','Thai Express',[...thaiWalk,at([341.11,49.16])],at([341.29,47.49]))
branch(3,98,'bench','Rebstockplatz',[...thaiWalk,at([343,50.25]),at([347.15,50.16])],null,'thai')
branch(4,5,'view','Konstanzerstrasse',[at([201.2,46.85])],at([198.6,50.5]))
branch(4,31,'view','Villa',[at([277.45,54.32])],at([276.6,59.8]))
branch(4,49,'view','Rebstockplatz',[at([329.11,62.36])],at([341.29,47.49]))

// Unter dem Busdach bleibt der Platz ebenerdig. Die Wartebereiche am
// Hausperron sind ohne Überqueren von Gleisen oder Rampen erreichbar.
const bf=(s,v,y)=>at(bahnhof.point(s,v),y)
branch(5,13,'stop','Bahnhof Kreuzlingen',[bf(114,3.15)],bf(114.96,4.02))
branch(5,25,'view','Bahnhofzugang',[bf(142,6.6),bf(142,11.6)],bf(147.11,15.33))
for(const [node,s] of [[37,182],[43,200],[49,218]])
  branch(5,node,'bench','Bahnhof · Busdach',[bf(s,8.7),bf(s,19.86)],bf(s,28),'bahnhof-'+s)
branch(5,45,'view','Hausperron',[bf(207,8),bf(207,23.6),bf(207,25.4,.28)],bf(207,34))
branch(6,8,'window','Park31',[bf(46.9,-8.89)],bf(46.93,-10.74))
branch(6,26,'window','Hotel',[bf(102.8,-9.12)],bf(102.81,-12.71))
branch(6,19,'stop','Bahnhofplatz',[
  cross(bf(78,-5.41)),bf(78,5.15),bf(82,5.19)
],bf(90,6.5))

// Nur die beiden gelben Streifen an den Enden der Mittelinsel verbinden
// die gegenüberliegenden Gehwege mit dem Dreispitz. Die Busspur hinter
// der Wartehalle darf auch von der nahen Bank aus nicht gequert werden.
const {main,platform,fountain}=kreisel
const park=elevation(main.at(0),main.at(main.length))
const tr=(s,d,y)=>at(park.point(s,d),y)
const halt=(s,d)=>at(platform.point(s,d),.16)
const zebra=s=>[cross(at(main.at(s,-6.35))),at(main.at(s,17.24))]
branch(7,1,'view','Brunnen am Löwenplatz',[at(main.at(20,-7.24))],at([fountain.x,fountain.z]))
branch(7,10,'view','Bärenplatz',[at(main.at(50,-7.95))],halt(55,0))
branch(7,2,'park','Dreispitz · Baumreihe',[...zebra(21),tr(22.25,22.4)],tr(33,24.6))
branch(7,1,'park','Dreispitz · Bronzefigur',[
  ...zebra(21),tr(22.3,23.6),tr(22.8,33.3),tr(26.6,36.3),tr(31.9,37.7),
  tr(57.4,38.9),tr(57,47.6)
],tr(57,53))
branch(7,22,'park','Dreispitz · Parkweg',[
  ...zebra(88),tr(89,29),tr(86.1,39.3),tr(76.6,79.9)
],at([-118,-953]))
branch(8,3,'stop','Fahrplan Bärenplatz',[halt(42,1.17)],halt(42,0))
branch(8,13,'stop','Fahrplan Bärenplatz',[halt(68,1.19)],halt(68,0))
for(const [node,s] of [[9,58],[11,63]])
  branch(8,node,'bench','Bärenplatz',[halt(s,1.32)],null,'baeren-'+s)
// Zum Rücken der Wartehalle nur durch die Lücke bei der Uhr.
branch(8,8,'bench','Bärenplatz',[halt(55,.94),halt(55,-1.22),halt(52,-1.22)],null,'baeren-52')
// Das Busheck schwenkt über den vordersten Gehstreifen. An beiden
// Enden seitlich um die Terrasse zu den Sitzplätzen am Kiesweg gehen.
const west=[halt(31,.9),at(platform.point(28.4,.38)),cross(at(main.at(21,9.8))),
  at(main.at(21,17.24)),tr(22.3,23.6),tr(22.8,33.3),tr(26.6,35.45)]
const east=[halt(79,1.03),at(platform.point(81.6,.57)),cross(at(main.at(88,10.22))),
  at(main.at(88,17.24)),tr(89,29),tr(87.3,35.25)]
branch(8,1,'bench','Dreispitz · Parkbank',[...west,tr(29,34.52)],null,'park-29-33.51')
branch(8,1,'bench','Dreispitz · Mauerkante',[...west,tr(34,35.3),tr(36,34.01)],null,'park-mauer-1-36')
branch(8,15,'bench','Dreispitz · Kiesweg',[...east,tr(81,34.62)],null,'park-81-33.51')

const hs=(s,d)=>at(haupt.at(s,d))
branch(9,21,'cafe','Hauptstrasse · Terrasse',[hs(531.9,6.34)],null,'cafe-533-1')
branch(9,39,'cafe','Hauptstrasse · Terrasse',[hs(585,6.33),hs(586.81,6.74)],null,'cafe-589-0')
branch(9,30,'window','zubi',[hs(556,7.15)],at([-247.15,-606.23]))
branch(9,34,'window','Oeler + Beringer',[hs(568,7.24)],at([-239.03,-622.3]))
branch(10,17,'window','seitz',[at(loewen.at(87.1,6.34))],at([2.79,-725.08]))
branch(10,33,'view','Löwenstrasse',[at(loewen.at(135,6.82))],at([31.5,-681.7]))
branch(11,2,'view','Wintergarten',[at(untersee.at(54,-6.21))],at([353.6,9.6]))
branch(11,75,'view','Hof',[at(untersee.at(268,6.02))],at([320.7,-208.4]))
branch(11,109,'window','Linde',[at(untersee.at(282,-6.03))],at([297.85,-222.44]))

export function destinations(route) { return network.get(route)??empty }

// Längsabstand zweier Begleiter auch dann, wenn der vordere bereits
// um die Ecke gebogen ist und der hintere noch vor der Querung steht.
export function routeProgress({route,node,direction,pose}) {
  const a=route[node],b=route[node+direction],lengths=pathLengths.get(route)
  if(!a || !b || !lengths) return
  const length=distance(a,b)||1
  const along=((pose.x-a.x)*(b.x-a.x)+(pose.z-a.z)*(b.z-a.z))/length
  return direction*lengths[node]+Math.max(0,Math.min(along,length))
}

// Die Reststrecke bis zum nächsten Wegpunkt variiert durch Ausweichen.
// Danach genügt die Differenz der einmal berechneten Streckensummen.
export function routeDistance({route,node,direction,pose},dest) {
  const lengths=pathLengths.get(route)
  if(!lengths || (dest.node-node)*direction<0) return Infinity
  const next=dest.node===node?node:node+direction
  if(!route[next]) return Infinity
  return distance(pose,route[next])+Math.abs(lengths[dest.node]-lengths[next])+dest.distance
}

const gravity={y:0}

// Die Fusskapsel prüft zusätzlich Weltgrenze und geschlossene Wände.
// Die Höhe auch abwärts neu abtasten, damit die Füsse auf der unteren
// Trittfläche aufsetzen, sobald sie den Stufenrand passiert haben.
export function probeStep(world,prev,x,z,out={}) {
  const y=pedestrianFloor(world,x,z,prev.y)
  if(Math.abs(y-prev.y)>limits.step ||
     Math.abs(y+terrain(x,z)-prev.y-terrain(prev.x,prev.z))>limits.step) return null
  out.x=x
  out.y=y-.001
  out.z=z
  gravity.y=0
  world.resolve(out,y,gravity,true)
  if(Math.abs(out.x-x)+Math.abs(out.z-z)>limits.drift || Math.abs(out.y-y)>.01) return null
  return out
}

function segment(world,chunks,a,b) {
  const steps=Math.max(1,Math.ceil(distance(a,b)/limits.sample))
  const pos={x:a.x,y:a.y,z:a.z}
  for(let i=1;i<=steps;i++) {
    const x=a.x+(b.x-a.x)*i/steps,z=a.z+(b.z-a.z)*i/steps
    if(chunks && !chunks.ready(x,z,limits.margin) || !probeStep(world,pos,x,z,pos)) return false
  }
  return Math.abs(pos.y-b.y)<.03
}

// Einmal vor dem Abbiegen prüfen. Die Personen und fahrenden Fahrzeuge
// kontrolliert weiterhin der Bewegungsschritt, auch auf dem Rückweg.
export function clearPath(world,chunks,route,dest) {
  let p=route?.[dest.node]
  if(!p || !world?.resolve) return false
  for(const q of dest.path) {
    if(!segment(world,chunks,p,q) || !segment(world,chunks,q,p)) return false
    p=q
  }
  return true
}
