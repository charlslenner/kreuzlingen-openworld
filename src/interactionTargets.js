import { bahnhof, buildings, haupt, kreisel, mamma, places, shop } from './area.js'
import { elevation } from './landmarks.js'
import { seatSide, seats } from './baerenShelter.js'
import { cafeTables } from './hauptStreet.js'
import { terrain, worldY } from './terrain.js'
import { layout } from './shopLayout.js'
import { floorHeight } from './roadSurface.js'
import { INTERACTION as cfg } from './interactionConfig.js'
import { boardingSpeed } from './boarding.js'
import { contains } from './collision.js'
import { CAR, FLEET_SPECS, HURACAN } from './config.js'

const short=cfg.quickStop
const triplet=[-.85,0,.85]
const point=([x,z],h=0)=>({x,z,y:terrain(x,z)+h})
const facing=(a,b)=>Math.atan2(a.x-b.x,a.z-b.z)
function seat(e,s,d,side,floor,height,access=.67) {
  const p=point(e.point(s,d),floor+height), a=point(e.point(s,d+side*access),floor)
  return {...p,yaw:facing(p,a),access:a}
}

function stationTargets(add) {
  function rest(id,mode,x,z,yaw,h) {
    const a=point([x,z])
    add({id:'tamoil-'+id,kind:'Tamoil',mode,...short,radius:1.24,slots:[{...a,y:a.y+h,yaw,access:a}]})
  }
  const {counter,table,ice}=layout
  // Freier Streifen hinter den Kassendisplays und seitlich am Stehtisch.
  rest('kasse','rail',counter.left-.38,-2.44,-Math.PI/2,counter.h)
  rest('stehtisch','rail',table.left-.38,table.z,-Math.PI/2,1.106)
  rest('truhe','rail',ice.x,ice.back-.38,Math.PI,ice.h)
  rest('vorplatz','rail',-3.27,1.52,0,1.014)
  for(const [i,u] of [[1,1.2],[1,3.15],[3,1.65],[3,4.55]]) {
    const e=elevation(shop.p[i],shop.p[i+1])
    const [x,z]=e.point(u,.315), [ax,az]=e.point(u,.51)
    const a=point([ax,az])
    add({id:'tamoil-wand-'+i+'-'+u,kind:'Tankstellenwand',mode:u%2<1?'lean':'shoulder',
      ...short,slots:[{x,z,y:a.y+1.3,yaw:facing({x,z},a),access:a}]})
  }
}

export function outdoorTargets(add) {
  const {platform,main}=kreisel
  for(const s of seats) {
    const side=seatSide(s)
    add({id:'baeren-'+s,kind:'Bärenplatz',busStop:true,cross:true,slots:triplet.map(u=>
      seat(platform,s+u,.368*side,side,.16,.4645,.59))})
  }
  stationTargets(add)
  const park=elevation(main.at(0),main.at(main.length))
  function bench(s,d,y,dir) {
    add({id:'park-'+s+'-'+d,kind:'Parkbank',cross:true,slots:triplet.map(u=>seat(park,s+u,d,dir,y,.5205))})
  }
  for(const s of [29,48,66,81]) bench(s,33.51,0,1)
  for(const s of [31,43,68,80]) {
    bench(s,17.02,.64,1)
    bench(s,31.88,.64,-1)
  }
  for(const s of [30,44,69,80]) bench(s,15.43,0,-1)
  // Nur die seitlichen Enden der Treppen. Die obere, vierte Stufe ist
  // zugleich der Rand der Terrasse. Beine über den tieferen Tritten.
  for(const dir of [-1,1]) {
    add({id:'park-stufe-'+dir,kind:'Terrassenstufe',mode:'sit',npc:false,
      slots:[52.75,61.25].map(u=>{
        const q=seat(park,u,24.5+8.38*dir,-dir,.64,0,.59)
        return {...q,yaw:q.yaw+Math.PI,footY:q.y-.16,align:point(park.point(u,24.5+8.48*dir),.64)}
      })})
    for(const s of [36,40,74]) {
      const q=seat(park,s,24.5+8.4*dir,dir,0,.925,.76)
      add({id:'park-mauer-'+dir+'-'+s,kind:'Mauer',mode:'sit',npc:false,slots:[q]})
    }
  }

  for(const s of [-8.5,21,40,60,90,182,200,218,236]) {
    const island=s<170
    add({id:'bahnhof-'+s,kind:'Perronbank',slots:triplet.map(u=>
      seat(bahnhof.frame,s+u,island?38.82:21,-1,island?.28:0,.516))})
  }
  const weiher=buildings.find(b=>b.egid==='665399').p
  const west=elevation(weiher[17],weiher[20])
  const [x,z]=places.find(p=>p.id===984750958).pt
  const offset=west.local([x,0,z])[0]-1.62
  add({id:'weiher',kind:'Weiherstrasse',busStop:true,slots:[-.39,.39].map(u=>seat(west,offset+u,4.45,1,0,.502))})
  const thai=buildings.find(b=>b.egid==='665390').p
  const east=elevation(thai[0],thai[2])
  add({id:'thai',kind:'Thai Express',busStop:true,slots:[-.69,0,.69].map(u=>seat(east,9.62+u,2.32,1,0,.502))})
  for(const k of [-1,1]) {
    const d=-14.1+k*2.8
    const e=elevation(mamma.at(16,d),mamma.at(16.5,d))
    add({id:'brunnen-'+k,kind:'Brunnenbank',slots:triplet.map(u=>seat(e,u,0,-k,0,.527))})
  }
  const frame=(s,d)=>elevation(haupt.at(s,d),haupt.at(s+1,d))
  const stop=frame(649,5.29)
  add({id:'haupt-halt',kind:'Hauptstrasse',busStop:true,
    slots:[-1.8,-.9,0,.9,1.8].map(u=>seat(stop,u,-.31,1,0,.517))})
  // Der Sammelkörper umfasst den Tisch samt beiden Stühlen. Seitlich
  // eintreten, erst vor dem Sitz drehen. Schirme bleiben auf der Rückseite.
  for(const [s,d,n,parasol] of cafeTables) for(let i=0;i<n;i++) {
    const e=frame(s+(i-(n-1)/2)*2.21,d)
    const v=(parasol || s===10?-1:1)*Math.sign(d)
    add({id:'cafe-'+s+'-'+i,kind:'Restaurantstuhl',table:.313,radius:1.21,label:'Platz nehmen',
      slots:[-1,1].map(k=>{
        const p=point(e.point(k*.795,0),.5), align=point(e.point(k*.46,v*.06))
        return {...p,yaw:facing(p,point(e.point(0,0))),align,access:point(e.point(k*.61,v*1.055))}
      })})
  }
}

export function stationary(car) {
  return (car.state==='PARKED' || car.state==='ABANDONED') && !car.driver && !car.ai &&
    !car.rollover && !car.disabled && !car.doorAngle && !car.settling && !car.damage?.level &&
    boardingSpeed(car)<.001 && Math.abs(car.pitch||0)<.11 && Math.abs(car.roll||0)<.11
}

const panels=new Map([CAR,...FLEET_SPECS,HURACAN].map((spec,i)=>[spec,cfg.panel[i]]))

// Die hintere Seitenwand ist vom Schwenkraum der vorderen Tür getrennt.
export function vehicleTarget(vehicle,id) {
  const {halfLength,halfWidth:w}=vehicle.spec
  const along=halfLength*.69
  const floor=([x,z])=>point([x,z],floorHeight(x,z,vehicle.position.y))
  const panel=panels.get(vehicle.spec)??w
  const slots=[-1,1].map(side=>{
    const p=point(vehicle.point(side*(panel+cfg.vehicleSide),along))
    const access=floor(vehicle.point(side*(w+.46),along))
    return {...p,y:access.y+Math.min(1.12,vehicle.spec.height-.32),access,yaw:facing(p,access)}
  })
  // Beim Cabriolet stören die erhöhten Abschlusskanten das Sitzen.
  // Die beiden Limousinen haben dagegen eine breite, ebene Heckklappe.
  const saloon=vehicle.spec.kind==='saloon'
  if((vehicle.spec===CAR || saloon) && Math.abs(vehicle.pitch)<.025 && Math.abs(vehicle.roll)<.025) {
    const access=floor(vehicle.point(0,halfLength+.415))
    const p=saloon?point(vehicle.point(0,halfLength-.25)):access
    slots.push({...p,kind:'Heckklappe',mode:saloon?'sit':'rail',access,
      y:worldY(vehicle.position)+(saloon && vehicle.spec.variant ? .937 : .956),
      yaw:vehicle.yaw+(saloon?Math.PI:0)})
  }
  return {id,kind:'Autoseite',mode:'lean',vehicle,...short,radius:cfg.vehicleReach,
    origin:{...vehicle.position,yaw:vehicle.yaw},slots}
}

// Nur ebene, geschlossene Wände von Bestandshäusern. Komplexe Fassaden,
// Fensterfronten, Portale und Brückenkörper bekommen keine Automatikeinträge.
const plain=new WeakSet(buildings.filter(b=>!b.site && !b.frontage && !b.v && !b.seam &&
  !b.finish && b.h>2.6).map(b=>b.p))
export function wallTargets(world,p,register,known) {
  for(const {p:ring,base,anchor} of world.nearby(p)) {
    if(base>0 || anchor===undefined || !plain.has(ring)) continue
    for(let i=0;i<ring.length;i++) {
      const a=ring[i],b=ring[(i+1)%ring.length]
      const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)
      if(l<3) continue
      const n=Math.max(1,Math.floor(l/3)),pitch=l/n
      const k=Math.floor(((p.x-a[0])*dx+(p.z-a[1])*dz)/(l*pitch))
      if(k<0 || k>=n) continue
      const u=(k+.5)/n,x=a[0]+dx*u,z=a[1]+dz*u
      if((p.x-x)**2+(p.z-z)**2>16) continue
      const id='wand-'+x.toFixed(3)+'-'+z.toFixed(3)
      if(known.has(id)) continue
      const sign=contains(ring,x+dz/l*.12,z-dx/l*.12)?-1:1
      const at=d=>point([x+sign*dz/l*d,z-sign*dx/l*d])
      const q=at(.21),access=at(.43)
      if(Math.abs(access.y-anchor)>.38) continue
      register({id,kind:'Hauswand',mode:(i+k)%2?'shoulder':'lean',radius:1.2,
        slots:[{...q,y:q.y+1.3,access,yaw:facing(q,access)}]})
    }
  }
}
