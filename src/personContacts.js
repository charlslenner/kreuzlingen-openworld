import { MathUtils } from 'three'
import { angle } from './scooterRoute.js'
import { worldY } from './terrain.js'

const {clamp}=MathUtils
const key=(i,j)=>i*1024+j

// Positionen von Personen und Fahrzeugen vor und nach dem Physikschritt.
// Nur Rasterzellen im überstrichenen Rechteck werden abgefragt.
export class PersonContacts {
  cars=new Map()
  previous=new Map()
  cells=new Map()
  free=[]
  frame=0

  reset() {
    this.cars.clear()
    this.previous.clear()
    this.cells.clear()
  }

  *nearby(x,z,r) {
    const right=Math.floor((x+r)/8),far=Math.floor((z+r)/8)
    for(let i=Math.floor((x-r)/8);i<=right;i++) for(let j=Math.floor((z-r)/8);j<=far;j++) {
      const cell=this.cells.get(key(i,j))
      if(cell) for(const entry of cell) yield entry.health
    }
  }

  index(targets) {
    this.frame++
    for(const cell of this.cells.values()) {
      cell.length=0
      this.free.push(cell)
    }
    this.cells.clear()
    for(const health of targets) {
      const {x,z}=health.pose
      let state=this.previous.get(health)
      if(!state) {
        state={health}
        this.previous.set(health,state)
      }
      const near=state.frame===this.frame-1 && (x-state.x)**2+(z-state.z)**2<1
      state.dx=near?x-state.x:0
      state.dz=near?z-state.z:0
      state.x=x
      state.z=z
      state.frame=this.frame
      const id=key(Math.floor(x/8),Math.floor(z/8))
      let cell=this.cells.get(id)
      if(!cell) this.cells.set(id,cell=this.free.pop()??[])
      cell.push(state)
    }
  }

  trace(vehicle,spec,dt,world,onSound) {
    if(!vehicle || !dt) return
    const {position:p,yaw}=vehicle
    let old=this.cars.get(vehicle)
    if(!old) {
      this.cars.set(vehicle,{x:p.x,z:p.z,yaw,bottom:vehicle.rollover?.bottom??0,contacts:new Map()})
      return
    }
    const dx=p.x-old.x,dz=p.z-old.z,turn=angle(yaw-old.yaw)
    const travel=Math.hypot(dx,dz)
    const range=Math.hypot(spec.halfLength,spec.halfWidth)+1.35
    if(travel<1+Math.max(.25,dt)*35) {
      const x0=Math.floor((Math.min(p.x,old.x)-range)/8),x1=Math.floor((Math.max(p.x,old.x)+range)/8)
      const z0=Math.floor((Math.min(p.z,old.z)-range)/8),z1=Math.floor((Math.max(p.z,old.z)+range)/8)
      for(let i=x0;i<=x1;i++) for(let j=z0;j<=z1;j++) {
        const list=this.cells.get(key(i,j))
        if(!list) continue
        for(const state of list) {
          if(Math.abs(state.x-p.x)>range+travel || Math.abs(state.z-p.z)>range+travel) continue
          this.contact(state,old,vehicle,spec,dx,dz,turn,dt,world,onSound)
        }
      }
    }
    for(const [health,frame] of old.contacts) if(frame!==this.frame) old.contacts.delete(health)
    old.x=p.x
    old.z=p.z
    old.yaw=yaw
    old.bottom=vehicle.rollover?.bottom??0
  }

  contact(state,old,vehicle,spec,dx,dz,turn,dt,world,onSound) {
    const {health,x,z}=state,p=health.pose
    const floor=worldY(vehicle.position)-worldY(p)
    if(Math.abs(floor)>1.25) return
    const bottom=vehicle.rollover?.bottom??0
    const top=health.lift+(health.seated && !health.stand?1.25:1.78-1.38*health.fall)
    const w=spec.halfWidth,l=spec.halfLength
    const rx=dx-state.dx,rz=dz-state.dz
    const steps=Math.max(1,Math.ceil((Math.hypot(rx,rz)+Math.abs(turn)*(w+l))/.18))
    const held=old.contacts.has(health)
    let watch=this.observer && !held && health.hp && !health.impulse &&
      dx*dx+dz*dz>=(dt*12/3.6)**2 && !vehicle.rollover
    for(let i=0;i<=steps;i++) {
      const t=i/steps,a=old.yaw+turn*t,c=Math.cos(a),s=Math.sin(a)
      if((bottom || old.bottom) && floor+old.bottom+(bottom-old.bottom)*t>top) continue
      const px=x-state.dx-old.x-rx*t,pz=z-state.dz-old.z-rz*t
      const u=px*c-pz*s,v=px*s+pz*c
      const edgeU=Math.abs(u)-w,edgeV=Math.abs(v)-l
      const lateral=edgeU>edgeV
      const nx=lateral?(u<0?-c:c):(v<0?-s:s)
      const nz=lateral?(u<0?s:-s):(v<0?-c:c)
      let margin=held?.38:.255
      if(health.seated && !health.stand) {
        // Der Rollator ist ein separates, solides Hindernis. Wenn seine
        // Räder zuerst getroffen werden, erreicht der Stoss auch den Sitz.
        const cs=Math.cos(p.yaw),sn=Math.sin(p.yaw)
        const depth=nx*sn+nz*cs
        margin=.41*Math.abs(nx*cs-nz*sn)+Math.max(-.71*depth,.32*depth)+.068
      }
      // Auch schnelle Vorbeifahrten zwischen zwei Bildern berücksichtigen.
      // Die Wahrnehmung bleibt unabhängig von Stimmen und Tonwiedergabe.
      if(watch && edgeV<=0 && edgeU>margin && edgeU<=.95) {
        this.observer.pass(health,vehicle,Math.hypot(dx,dz)/dt)
        watch=false
      }
      if(Math.max(edgeU,0)**2+Math.max(edgeV,0)**2>margin**2) continue
      if(held || !health.hp || health.impulse) {
        old.contacts.set(health,this.frame)
        // Aus einem zum Stillstand gekommenen Wagen herausgleiten. Keine
        // zweite Schadensberechnung, auch nicht beim Überfahren im Liegen.
        if(i<steps) continue
        // Liegt die Person vollständig unter einem stehenden Auto, reichen
        // die kurzen Platzproben zum Aufstehen nicht bis zum Rand.
        const waiting=health.impulse?.down && health.impulse.elapsed>=1.1 && !health.impulse.rising
        if(Math.max(edgeU,edgeV)<.26 && (!health.impulse || waiting)) {
          const move=Math.min(.28-Math.max(edgeU,edgeV),dt*2.4)
          const tx=x+nx*move,tz=z+nz*move
          if(world.clearBox(tx,tz,0,.22,.22,1.7,vehicle.owner??vehicle,p.y??0)) {
            p.x=tx
            p.z=tz
          }
        }
        return
      }
      const vx=(rx+turn*pz)/dt,vz=(rz-turn*px)/dt
      const towards=nx*vx+nz*vz
      if(towards<.12 || Math.hypot(dx,dz)/dt<.12) return
      const peak=health.seated&&!health.stand?vehicle.impact||0:0
      const speed=Math.min(31,Math.max(peak,towards+.13*Math.abs(nx*vz-nz*vx)))
      const kx=nx*towards*.65+vx,kz=nz*towards*.65+vz
      const length=Math.hypot(kx,kz)
      const high=spec.height>1.7 || l>3
      const spin=clamp((lateral?v/l:u/w)*(high?.82:1.16)+(nx*vz-nz*vx)*.12,-1,1)
      health.onSound=onSound
      const remember=this.observer?.contact(health,vehicle,speed)
      // Eine ruhende Berührung reserviert noch keinen Treffer. Beim
      // Anfahren muss der erste wirkliche Impuls ausgewertet werden.
      if(health.vehicleHit(speed,kx/length,kz/length,spin,vehicle.owner??vehicle,vehicle.position)) {
        remember?.()
        old.contacts.set(health,this.frame)
        onSound?.('impact',p,speed)
      }
      return
    }
  }
}
