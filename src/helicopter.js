import { MathUtils, Vector3 } from 'three'
import { centre, country } from './area.js'
import { BERNEGG, world as garden } from './berneggSite.js'
import { FLIGHT, WORLD } from './config.js'
import { BODY, HEIGHT } from './player.js'
import { floorHeight } from './roadSurface.js'
import { terrain, worldY } from './terrain.js'

// Blender-Y zeigt in den Garten. Die weisse H-Markierung steht 24 mm über dem Asphalt.
const [homeX,homeZ]=garden(25,27)
export const helipad=Object.freeze({
  x:homeX,z:homeZ,h:BERNEGG.y+.024,yaw:BERNEGG.yaw-Math.PI
})
const {damp,clamp,smoothstep}=MathUtils
const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
const approach=(a,b,max)=>a+clamp(b-a,-max,max)
const onPad=(x,z)=>(x-homeX)**2+(z-homeZ)**2<9.825**2

// Die Erweiterungen für Fusswege und Autobahn gehören nicht zum Fluggebiet.
export function inAirspace(x,z,r) {
  return (x-centre[0])**2+(z-centre[1])**2<=(WORLD.radius-r)**2 && country.containsDisc(x,z,r)
}

function ground(x,z) {
  if(onPad(x,z)) return helipad.h
  return terrain(x,z)+Math.max(0,floorHeight(x,z,FLIGHT.ceiling))
}

function local(p,yaw,side,forward) {
  const c=Math.cos(yaw),s=Math.sin(yaw)
  return {x:p.x+side*c+forward*s,z:p.z-side*s+forward*c}
}

export class Helicopter {
  position=new Vector3()
  velocity=new Vector3()

  constructor(world) {
    this.world=world
  }

  get cameraYaw() { return this.yaw+Math.PI }
  get active() { return this.state!=='parked' || this.rotor>0 }

  reset() {
    this.removeFootprint()
    this.position.set(homeX,helipad.h-terrain(homeX,homeZ),homeZ)
    this.yaw=helipad.yaw
    this.rotor=0
    this.park()
  }

  park() {
    this.state='parked'
    this.grounded=true
    this.landingBlocked=false
    this.speed=this.roll=this.pitch=this.altitude=this.turn=0
    this.velocity.set(0,0,0)
    this.addFootprint()
  }

  removeFootprint() {
    this.removeCabin?.()
    this.removeTail?.()
    this.removeCabin=this.removeTail=null
  }

  // Nicht Teil des Strassenverkehrs. Die ruhende Maschine ist für die
  // bestehende Kollisionswelt ein festes Hindernis, auch nach dem Entladen.
  addFootprint() {
    if(this.removeCabin) return
    const add=(w,from,to,base,top)=>{
      const polygon=[[-w,from],[w,from],[w,to],[-w,to]].map(([u,v])=>{
        const {x,z}=local(this.position,this.yaw,u,v)
        return [x,z]
      })
      return this.world.add(polygon,top,base,this,false,worldY(this.position),true,false)
    }
    this.removeCabin=add(FLIGHT.halfWidth,-1.77,FLIGHT.halfLength,0,2.23)
    this.removeTail=add(.38,-5.48,-1.68,.72,2.68)
  }

  door(session,entering=false) {
    const {player,world}=session
    const p=this.position,h=worldY(p)
    if(entering && (this.state!=='parked' || !player.grounded || player.swimming ||
       player.position.distanceToSquared(p)>11 || Math.abs(player.worldY-h)>.42)) return null
    if(!this.grounded && this.altitude<FLIGHT.jumpHeight) return null
    for(const side of [1,-1]) {
      const {x,z}=local(p,this.yaw,side*1.71,.62)
      const y=this.grounded?floorHeight(x,z,p.y):h+.26-terrain(x,z)
      const point={x,y,z,yaw:this.cameraYaw,side}
      if(this.grounded && (Math.abs(worldY(point)-h)>.42 || session.occupied(point))) continue
      const mid=local(p,this.yaw,side*1.32,.62)
      if(!world.clearBox(mid.x,mid.z,this.yaw,.77,.42,HEIGHT,this,worldY(point)-terrain(mid.x,mid.z))) continue
      const {x:u,z:v}=player.position
      if(entering) {
        const d=Math.hypot(x-u,z-v)
        if(d>1.76 || !world.clearBox((u+x)/2,(v+z)/2,Math.atan2(x-u,z-v),BODY,d/2+BODY,HEIGHT,this,y)) continue
      } else if(!this.grounded) {
        // Unter dem Rotorkreis nach aussen abspringen. Keine Wand in der
        // Austrittsbahn und genug Höhe bis zur ersten tragenden Fläche.
        if(!world.clearBox(x,z,this.yaw,.48,.48,HEIGHT+FLIGHT.jumpHeight,this,y-FLIGHT.jumpHeight)) continue
      }
      return point
    }
    return null
  }

  board(player) {
    this.state='pilot'
    player.reset({...this.position,yaw:this.cameraYaw})
    player.ride={helicopter:this}
  }

  // Oberhalb der Gebäude genügt das Höhenraster. In Bodennähe müssen
  // Rumpf, Rotor und Heck separat Platz haben, auch bei reiner Drehung.
  clear(x,z,yaw,h) {
    const y=h-terrain(x,z)
    if(y>85) return true
    const w=this.world
    if(!w.clearBox(x,z,yaw,FLIGHT.halfWidth,FLIGHT.halfLength,2.32,this,y+.015)) return false
    if(!w.clearBox(x,z,0,FLIGHT.rotorRadius,FLIGHT.rotorRadius,1.65,this,y+1.75)) return false
    const t=local({x,z},yaw,0,-3.58)
    if(!w.clearBox(t.x,t.z,yaw,.84,2.04,2.8,this,h+.27-terrain(t.x,t.z))) return false
    if(y>10) return true
    const tip=local({x,z},yaw,0,-5)
    if(ground(tip.x,tip.z)>h+.26) return false
    for(const s of [-1,1]) for(const d of [-1.15,1.15]) {
      const q=local({x,z},yaw,s*.95,d)
      if(ground(q.x,q.z)>h+.13) return false
    }
    return true
  }

  pilot(dt,input,chunks,session) {
    const {forward,turn,lift}=input
    const p=this.position,v=this.velocity
    const h=worldY(p)
    if(this.rotor<.84 || this.grounded && lift<=0 || chunks && !chunks.ready(p.x,p.z,FLIGHT.radius+1)) return
    const response=smoothstep(this.altitude,0,3.2)
    this.turn=damp(this.turn,-turn*FLIGHT.turn*(1-.54*Math.abs(this.speed)/FLIGHT.speed)*response,6,dt)
    const yaw=this.yaw+this.turn*dt
    if(this.clear(p.x,p.z,yaw,h)) this.yaw=yaw
    else this.turn=0
    const target=forward*(forward>0?FLIGHT.speed:FLIGHT.reverse)*response
    const accel=forward?1.32:2.55
    v.x=damp(v.x,Math.sin(this.yaw)*target,accel,dt)
    v.z=damp(v.z,Math.cos(this.yaw)*target,accel,dt)
    const down=Math.min(FLIGHT.sink,1.6+this.altitude*1.55)
    v.y=damp(v.y,lift*(lift>=0?FLIGHT.climb:down),lift?4.6:7,dt)
    const x=p.x+v.x*dt,z=p.z+v.z*dt
    if(inAirspace(x,z,FLIGHT.radius) && this.clear(x,z,this.yaw,h) && ground(x,z)<=h+.015) {
      p.x=x;p.z=z
    } else v.x=v.z=0
    const floor=ground(p.x,p.z)
    // Die Steiggrenze bremst den Aufstieg. Ein abfallender Hang unter
    // der Maschine darf sie im Schwebeflug nicht nach unten ziehen.
    let next=clamp(h+v.y*dt,floor,Math.max(h,floor+FLIGHT.ceiling))
    this.landingBlocked=next===floor && (Math.hypot(v.x,v.z)>1.8 || !!session.occupied(p))
    if(this.landingBlocked) next=Math.max(h,floor+.18)
    if(!this.clear(p.x,p.z,this.yaw,next)) {
      this.landingBlocked=next<h
      next=h
      v.y=0
    }
    if(next>=floor+FLIGHT.ceiling) v.y=Math.min(0,v.y)
    p.y=next-terrain(p.x,p.z)
    this.altitude=Math.max(0,next-floor)
    this.grounded=this.altitude<.0001
    if(this.grounded) {
      this.speed=this.pitch=this.roll=this.turn=0
      v.set(0,0,0)
      this.addFootprint()
    } else {
      this.removeFootprint()
      this.speed=Math.hypot(v.x,v.z)
      this.pitch=damp(this.pitch,response*(.146*forward+.065*(target-this.speed)/FLIGHT.speed),4,dt)
      this.roll=damp(this.roll,-this.turn*(.084+.225*this.speed/FLIGHT.speed),4.5,dt)
    }
  }

  returnHome() {
    this.state='return'
    this.returningSpeed=0
    this.velocity.set(0,0,0)
    this.speed=this.turn=0
    const p=this.position
    const distance=Math.hypot(homeX-p.x,homeZ-p.z)
    // Auch ausser Sicht über dem höchsten Stadtdach bleiben. Direkt über
    // dem freien Platz genügen wenige Meter Abstand zur abspringenden Figur.
    this.cruise=Math.max(worldY(p)+4,helipad.h+(distance<4?12:distance<10?22:58))
    this.departure=1.1
  }

  autopilot(dt,session) {
    const p=this.position,v=this.velocity,h=worldY(p)
    const dx=homeX-p.x,dz=homeZ-p.z,d=Math.hypot(dx,dz)
    this.departure=Math.max(0,this.departure-dt)
    const approachPad=d<.02
    const heading=approachPad?helipad.yaw:Math.atan2(dx,dz)
    const turn=delta(heading,this.yaw)
    this.yaw+=clamp(turn,-2*dt,2*dt)
    const away=!this.departure && h>=this.cruise-.1 && Math.abs(turn)<.42
    const target=away?Math.min(FLIGHT.returnSpeed,Math.sqrt(2*15*d)):0
    this.returningSpeed=approach(this.returningSpeed,target,15*dt)
    const step=approachPad?0:Math.min(d,this.returningSpeed*dt)
    const x=p.x+dx*step/(d||1),z=p.z+dz*step/(d||1)
    const a=session.player.position
    // Auf der Markierung niemals in die Figur oder ein parkiertes Auto sinken.
    const nearby=approachPad && Math.hypot(a.x-homeX,a.z-homeZ)<=FLIGHT.radius
    const free=approachPad && !nearby &&
      this.clear(homeX,homeZ,helipad.yaw,helipad.h)
    const land=approachPad && !this.departure && Math.abs(turn)<.02 && free
    const hold=nearby?Math.max(helipad.h+10,worldY(a)+8):helipad.h+10
    const height=land?helipad.h:approachPad && !this.departure?hold:this.cruise
    const sink=Math.min(FLIGHT.returnSink,1.25+Math.max(0,h-height)*1.15)
    const next=approach(h,height,(height>h?FLIGHT.returnClimb:sink)*dt)
    v.set((x-p.x)/dt,(next-h)/dt,(z-p.z)/dt)
    p.set(x,next-terrain(x,z),z)
    this.altitude=Math.max(0,next-ground(x,z))
    this.speed=step/dt
    this.pitch=damp(this.pitch,.135*this.speed/FLIGHT.returnSpeed,4,dt)
    this.roll=damp(this.roll,-clamp(turn,-.22,.22)*this.speed/FLIGHT.returnSpeed,4,dt)
    if(land && next===helipad.h) {
      this.position.set(homeX,helipad.h-terrain(homeX,homeZ),homeZ)
      this.yaw=helipad.yaw
      this.park()
    }
  }

  update(dt,session,chunks) {
    if(!this.active || dt<=0) return
    const pilot=this.state==='pilot'
    const command=pilot?session.input.flight():null
    const n=Math.ceil(dt*120),step=dt/n
    for(let i=0;i<n;i++) {
      if(this.state==='parked') this.rotor=Math.max(0,this.rotor-step/FLIGHT.spinDown)
      else {
        this.rotor=Math.min(1,this.rotor+step/FLIGHT.spool)
        if(pilot) this.pilot(step,command,chunks,session)
        else this.autopilot(step,session)
      }
    }
    if(pilot) {
      session.player.position.copy(this.position)
      session.player.grounded=this.grounded
      session.player.yaw=this.cameraYaw
    }
  }
}

