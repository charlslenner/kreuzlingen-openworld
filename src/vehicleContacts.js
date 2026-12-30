import { MathUtils } from 'three'
import { DYNAMICS } from './config.js'
import { alignVehicle, floorHeight } from './roadSurface.js'
import { damageContact } from './vehicleDamage.js'
import { recordImpulse } from './driving.js'
import { tripCar } from './rollover.js'

// Nachlauf nach einem Stoss nutzt dieselben Teilschritte und dieselben
// statischen Hindernisse wie die Spielerfahrt.
const parking={handbrake:true},coast={}
export function updateCoasting(vehicle,dt,world,chunks) {
  if(vehicle.rollover?.settled || !vehicle.speed && !vehicle.lateral && !vehicle.spin && !vehicle.rebound && !vehicle.collisionTime && !vehicle.settling) {
    vehicle.impact=vehicle.scrape=vehicle.bump=0
    vehicle.braking=vehicle.throttle=false
    return false
  }
  if(vehicle.spec.riderHeight) vehicle.update(dt,coast,chunks)
  else vehicle.update(dt,vehicle.ai?coast:parking,world,chunks)
  if(!vehicle.speed && !vehicle.ai) vehicle.braking=false
  return true
}

// Die extra Sicherheitsbreite für die Routenwahl der Busse gehört nicht
// zur Karosserie. Diese Masse entsprechen dem Umriss in postBus.js.
const bus={halfWidth:1.26,halfLength:6,height:3.24}
const clamp=(value,limit)=>MathUtils.clamp(value,-limit,limit)

function prepare(b,v,locked) {
  const spec=v.spec??bus
  b.vehicle=v
  b.spec=spec
  b.p=v.position
  b.w=v.rollover?.halfWidth??(v.fall && spec.fallenHalfWidth || spec.halfWidth)
  b.d=v.rollover?.halfLength??spec.halfLength
  b.base=b.p.y+(v.rollover?.bottom??0)
  b.top=b.base+(v.rollover?.height??spec.height)
  b.s=Math.sin(v.yaw)
  b.c=Math.cos(v.yaw)
  b.massInv=spec===bus || v===locked || v.rollover?.settled || v.state==='NPC_DRIVING'?0:1/spec.mass
  b.inertiaInv=1.36*b.massInv/(b.w*b.w+b.d*b.d)
  b.direction=spec.riderHeight || spec===bus?1:-1
  const forward=v.speed*b.direction
  b.vx=forward*b.s+b.c*(v.lateral??0)
  b.vz=forward*b.c-b.s*(v.lateral??0)
  b.rx=extent(b,1,0)
  b.rz=extent(b,0,1)
  // Beginn des Fahrzeitschritts für den Spieler, zuletzt aufgelöste
  // Lage für routengeführte Fahrzeuge. Ortswechsel sind keine Fahrt.
  b.dx=b.p.x-(v.stepX??v.lastContactX??b.p.x)
  b.dz=b.p.z-(v.stepZ??v.lastContactZ??b.p.z)
  // Bei 320 km/h sind schon bei 30 Hz knapp drei Meter pro Bild
  // normal. Nur beim Schätzen aus der letzten Lage Ortswechsel aussieben.
  if((v.stepX===undefined && b.dx**2+b.dz**2>2.5**2) || b.dx*b.vx+b.dz*b.vz<=0) b.dx=b.dz=0
  b.left=b.p.x-b.rx-Math.max(0,b.dx)
}

function extent(b,x,z) {
  return b.w*Math.abs(b.c*x-b.s*z)+b.d*Math.abs(b.s*x+b.c*z)
}

// Projektion auf beide Achsen beider Fahrzeuge. Die Normalenrichtung
// verläuft von a nach b. Angriffspunkt in der Mitte der Kontaktfläche.
function intersect(a,b,h) {
  let x=b.p.x-a.p.x,z=b.p.z-a.p.z
  const dx=b.dx-a.dx,dz=b.dz-a.dz
  if(Math.abs(z)>a.rz+b.rz+Math.abs(dz) || a.base>=b.top || b.base>=a.top) return false
  // Zeitintervalle der Überlappung aller vier Trennachsen schneiden.
  // Dadurch treffen sich auch zwei Ecken, die im folgenden Bild bereits
  // wieder auseinanderliegen. Die Drehung ist je Schritt angenähert.
  let enter=0,exit=1,normalX=0,normalZ=0
  h.depth=Infinity
  for(let i=0;i<4;i++) {
    const frame=i<2?a:b
    const nx=i%2?frame.s:frame.c,nz=i%2?frame.c:-frame.s
    const separation=nx*x+nz*z
    const support=extent(a,nx,nz)
    const radius=support+extent(b,nx,nz)
    const depth=radius-Math.abs(separation)
    const delta=nx*dx+nz*dz
    if(Math.abs(delta)<1e-8) {
      if(depth<=0) return false
    } else {
      const entry=1+(-Math.sign(delta)*radius-separation)/delta
      exit=Math.min(exit,entry+2*radius/Math.abs(delta))
      if(entry>enter) {
        enter=entry
        normalX=-Math.sign(delta)*nx
        normalZ=-Math.sign(delta)*nz
      }
      if(enter>=exit) return false
    }
    if(depth<h.depth) {
      h.depth=depth
      h.nx=separation>=0?nx:-nx
      h.nz=separation>=0?nz:-nz
      h.support=support-depth*.5
    }
  }
  if(enter>0) {
    h.nx=normalX
    h.nz=normalZ
    h.support=extent(a,normalX,normalZ)
    h.depth=-(1-enter)*(normalX*dx+normalZ*dz)
    x-=(1-enter)*dx
    z-=(1-enter)*dz
  } else if(h.depth<=0) return false
  const {nx,nz}=h
  const u=x*nz-z*nx
  const ra=extent(a,nz,-nx),rb=extent(b,nz,-nx)
  const lo=Math.max(-ra,u-rb),hi=Math.min(ra,u+rb)
  // Bei schrägem Kontakt zuerst die vorstehende Ecke belasten. Fast
  // parallele Kanten teilen die Last auf der ganzen Überlappung.
  const edge=(box,sign)=>{
    const w=nx*box.c-nz*box.s,d=nx*box.s+nz*box.c
    return sign*(box.w*Math.sign(w)*d-box.d*Math.sign(d)*w)
  }
  const square=Math.abs(a.s*b.c-b.s*a.c)*Math.abs(a.s*b.s+a.c*b.c)
  const corner=Math.min(Math.abs(nx*a.c-nz*a.s),Math.abs(nx*a.s+nz*a.c))<1e-6
    ?u+edge(b,-1):edge(a,1)
  const t=MathUtils.lerp((lo+hi)*.5,MathUtils.clamp(corner,lo,hi),MathUtils.smoothstep(square,.018,.22))
  h.x=h.support*nx+t*nz
  h.z=h.support*nz-t*nx
  h.otherX=h.x-x
  h.otherZ=h.z-z
  return true
}

function kick(b,x,z,jx,jz,closing) {
  if(!b.massInv) return
  const {vehicle:v,spec}=b
  const spin=(z*jx-x*jz)*b.inertiaInv
  recordImpulse(v,jx*b.massInv,jz*b.massInv)
  if(v.wheels) tripCar(v,(b.c*jx-b.s*jz)*b.massInv,b.s*x+b.c*z)
  v.spin=clamp(v.spin+spin,spec.riderHeight?.76:1.25)
  v.rollKick=clamp(v.rollKick+spin*.022,.055)
  v.yawRate=v.spin
  v.slip=v.rebound=0
  b.vx+=jx*b.massInv
  b.vz+=jz*b.massInv
  // Ein Motorrad wird bei einem seitlichen Stoss kontrolliert abgelenkt.
  // Die Grössen bleiben auch beim Kontakt mit dem schweren Lieferwagen begrenzt.
  // Ein Stoss darf ein Fahrzeug über seine eigene Motorleistung hinaus
  // beschleunigen. Nur der E-Scooter behält seinen bisherigen Begrenzer.
  v.speed=Math.max(-spec.reverseSpeed,b.direction*(b.s*b.vx+b.c*b.vz))
  if(spec.electric) v.speed=Math.min(v.speed,spec.topSpeed)
  v.lateral=clamp(b.c*b.vx-b.s*b.vz,spec.riderHeight?3.8:9)
  b.vx=b.direction*b.s*v.speed+b.c*v.lateral
  b.vz=b.direction*b.c*v.speed-b.s*v.lateral
  v.velocity.set(b.vx,-Math.sin(v.pitch)*b.direction*v.speed,b.vz)
  if(closing>.45) v.impact=Math.max(v.impact,closing)
  v.collisionTime=DYNAMICS.recovery
}

function impulse(a,b,h,memory) {
  const {nx,nz,x,z,otherX:u,otherZ:v}=h
  const dx=a.vx-b.vx+z*(a.vehicle.spin??0)-v*(b.vehicle.spin??0)
  const dz=a.vz-b.vz-x*(a.vehicle.spin??0)+u*(b.vehicle.spin??0)
  const closing=dx*nx+dz*nz
  if(closing<=0) return
  const inv=a.massInv+b.massInv
  const bounce=DYNAMICS.pairBounce*MathUtils.smoothstep(closing,.6,6)
  const normal=(1+bounce)*closing/
    (inv+(z*nx-x*nz)**2*a.inertiaInv+(v*nx-u*nz)**2*b.inertiaInv)
  // Reibung gegen die nach dem Normalimpuls verbleibende Bewegung
  // berechnen. Bei Eckkontakten ändert sich auch die Drehrichtung.
  const along=dx*nz-dz*nx
  const coupling=(z*nx-x*nz)*(z*nz+x*nx)*a.inertiaInv+
    (v*nx-u*nz)*(v*nz+u*nx)*b.inertiaInv
  const tangent=clamp((along-normal*coupling)/
    (inv+(z*nz+x*nx)**2*a.inertiaInv+(v*nz+u*nx)**2*b.inertiaInv),normal*DYNAMICS.pairFriction)
  const jx=nx*normal+nz*tangent,jz=nz*normal-nx*tangent
  if(closing>.45) memory?.pair(a.vehicle,b.vehicle,closing,a.vx*nx+a.vz*nz,-b.vx*nx-b.vz*nz)
  if(a.massInv) damageContact(a.vehicle,x,z,closing,normal,along,'vehicle')
  if(b.massInv) damageContact(b.vehicle,u,v,closing,normal,along,'vehicle')
  kick(a,x,z,-jx,-jz,closing)
  kick(b,u,v,jx,jz,closing)
}

// Eine Korrektur darf weder durch eine Hauskante drücken noch aus der
// geladenen Kollisionsabdeckung oder unter ein Brückendeck springen.
function separate(b,nx,nz,distance,world,chunks) {
  if(!b.massInv || distance<=0) return 0
  const {vehicle:v,p,w,d,spec}=b
  const count=Math.ceil(distance/.08),step=distance/count
  const radius=Math.hypot(w,d)+.1
  let moved=0
  v.contactInfo.vx=b.vx
  v.contactInfo.vz=b.vz
  for(let i=0;i<count;i++) {
    const x=p.x+nx*step,z=p.z+nz*step,y=floorHeight(x,z,p.y)
    if(Math.abs(y-p.y)>.32 || chunks && !chunks.ready(x,z,radius) ||
      !world.clearBox(x,z,v.yaw,w,d,v.rollover?.height??spec.riderHeight??spec.height,v.owner,y+(v.rollover?.bottom??0),true,v)) break
    p.set(x,y,z)
    moved+=step
  }
  if(moved) {
    if(!v.rollover) alignVehicle(v,spec,world)
    if(v.ai && !v.collisionTime) v.collisionTime=.15
  }
  return moved
}

// Sortierte X-Intervalle vermeiden einen vollständigen Paarvergleich.
// Die kurzen Wiederholungen sind für Auffahrunfälle vor einer Wand oder
// in einer Kolonne. Die Puffer werden je Spielwelt wiederverwendet.
const compare=(a,b)=>a.left-b.left
export function resolveTrafficContacts(vehicles,world,chunks,locked=null) {
  const boxes=world.vehicleBoxes??=[]
  const contact=world.vehicleContact??={}
  let count=0,hits=0
  for(const v of vehicles) if(v) {
    const b=boxes[count++]??={}
    prepare(b,v,locked)
  }
  boxes.length=count
  for(let iteration=0;iteration<4;iteration++) {
    if(iteration) for(const b of boxes) {
      b.dx=b.dz=0
      b.left=b.p.x-b.rx
    }
    boxes.sort(compare)
    let changed=false
    for(let i=0;i<count-1;i++) {
      const a=boxes[i]
      for(let j=i+1;j<count;j++) {
        const b=boxes[j]
        if(b.left>a.p.x+a.rx-Math.min(0,a.dx)) break
        const inv=a.massInv+b.massInv
        if(!inv || !intersect(a,b,contact)) continue
        impulse(a,b,contact,world.vehicleMemory)
        hits++
        const {nx,nz}=contact
        const depth=contact.depth+.001
        const first=depth*a.massInv/inv
        const m=separate(a,-nx,-nz,first,world,chunks)
        const n=separate(b,nx,nz,depth-m,world,chunks)
        if(m+n<depth-.001) separate(a,-nx,-nz,depth-m-n,world,chunks)
        if(m+n>.00001) changed=true
      }
    }
    if(!changed) break
  }
  for(const {vehicle:v,p} of boxes) {
    v.lastContactX=p.x
    v.lastContactZ=p.z
    v.stepX=v.stepZ=undefined
  }
  return hits
}
