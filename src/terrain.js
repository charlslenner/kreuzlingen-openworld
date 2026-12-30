import { gradeHalden } from './haldenSite.js'
import { gradeBernegg } from './berneggSite.js'
import { gradeUnus } from './unusSite.js'
import { gradeEgelsee } from './egelseeSite.js'
import { gradeDreispitz } from './dreispitzSite.js'
import horizon from './horizon.json' with {type:'json'}
import data from './terrain.json' with { type:'json' }
import { centre,rotation,dataCoverage } from './area.js'
import { gradeDolden } from './doldenSite.js'

const {size,step,rows}=data
export const datum=data.datum
if(horizon.size!==size || horizon.datum!==datum || horizon.rotation!==rotation ||
  String(centre)!==String(horizon.centre) || horizon.step!==step)
  throw Error('Geländekulisse mit node scripts/scenery.mjs neu aufbereiten')
if(String(centre)!==String(data.centre)||Math.abs(rotation-data.rotation)>1e-9||step!==2)
  throw Error('Geländeraster mit npm run terrain neu aufbereiten')
const middle=(size*size-1)/2
const cm=new Int16Array(size*size)
for(const [row,start,text] of [...rows,...horizon.rows]) {
  const bytes=atob(text)
  let k=row*size+start,h=0
  for(let i=0;i<bytes.length;i++) {
    const b=bytes.charCodeAt(i)
    if(b===128) h=(bytes.charCodeAt(++i)|bytes.charCodeAt(++i)<<8)<<16>>16
    else h+=b<128?b:b-256
    cm[k++]=h
  }
}

gradeDolden(cm,size,step)
gradeHalden(cm,size,step)
gradeUnus(cm,size,step)
gradeEgelsee(cm,size,step)
gradeDreispitz(cm,size,step)
gradeBernegg(cm,size,step)

// Gleiche Diagonale wie im 2-m-Netz. Die Höhen von Stufen, Sprüngen,
// Brücken und Trog sind lokale Versätze relativ zu dieser Oberfläche.
export function terrain(x,z) {
  // Der äusserste Fernstreifen gehört bereits zum Horizont. Für sein
  // unbesiedeltes Gelände die letzte verfügbare Höhe radial fortsetzen.
  const dx=x-centre[0],dz=z-centre[1],r2=dx*dx+dz*dz
  let weight=1
  if(r2>dataCoverage**2) {
    // Hinter dem Stadtpuffer im Girsberg den Höhenbezug stetig auf
    // LN02 minus datum umstellen. Die A7 besitzt ein eigenes Fahrbahnband.
    const r=Math.sqrt(r2)
    weight=Math.max(0,Math.min(1,1-(r-dataCoverage-160)/360))
    if(!weight) return 0
    const scale=dataCoverage/r
    x=centre[0]+dx*scale
    z=centre[1]+dz*scale
  }
  const u=x/step,v=z/step,i=Math.floor(u),j=Math.floor(v)
  if(Math.abs(i)>=size/2 || Math.abs(j)>=size/2) return 0
  const a=u-i,b=v-j,k=middle+i+j*size
  return (a+b<=1 ? (1-a-b)*cm[k]+a*cm[k+1]+b*cm[k+size] :
    (a+b-1)*cm[k+size+1]+(1-b)*cm[k+1]+(1-a)*cm[k+size])*.01*weight || 0
}

export function foundation(building) {
  if(building.ground!==undefined) return building.ground
  const p=building.frontage?.footprint??building.p
  // Für offene Durchfahrten zählt die lichte Höhe über der Fahrbahn.
  // Die Stützen reichen bis zu ihren einzelnen Auflagepunkten hinunter.
  if(building.frontage?.reference) return building.ground=terrain(...building.frontage.reference)
  if(building.frontage?.base>0) {
    let x=0,z=0
    for(const q of p) { x+=q[0];z+=q[1] }
    return building.ground=terrain(x/p.length,z/p.length)
  }
  // Auf einer Dreieckskante ist die Höhe linear. Alle Extrema einer
  // Fassade liegen an ihren Enden oder den Schnitten mit x, z und x+z.
  let high=-Infinity,low=Infinity
  function sample(x,z) {
    const y=terrain(x,z)
    high=Math.max(high,y)
    low=Math.min(low,y)
  }
  for(let i=0,j=p.length-1;i<p.length;j=i++) {
    const [x,z]=p[j],[u,v]=p[i]
    sample(x,z)
    function cross(a,b) {
      for(let k=step*(Math.floor(Math.min(a,b)/step)+1);k<Math.max(a,b);k+=step) {
        const t=(k-a)/(b-a)
        sample(x+t*(u-x),z+t*(v-z))
      }
    }
    cross(x,u);cross(z,v);cross(x+z,u+v)
  }
  building.foot=low-.12
  // Gemeinsame Dachkanten im Spielkreis behalten ihre relative Höhe.
  return building.ground=high-Math.min(.055,(high-low)*.5)+(building.lift??0)
}

export function worldY({x,y=0,z}) {
  return terrain(x,z)+y
}
