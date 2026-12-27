import { MathUtils } from 'three'
import { FLIGHT } from './config.js'
import { BODY } from './player.js'
import { terrain, worldY } from './terrain.js'
import { floorHeight } from './roadSurface.js'
import { inAirspace } from './helicopter.js'

const {damp,smoothstep}=MathUtils
const down={x:0,y:-1,z:0}

export function jumpOut(player,heli,point) {
  player.reset(point)
  player.grounded=false
  const side=point.side
  // Beim Verlassen den Vorwärtsimpuls übernehmen und unter dem Rotor
  // seitlich wegdrücken. Der Autopilot gewinnt zuerst vertikalen Abstand.
  const v=player.velocity.copy(heli.velocity)
  v.x+=side*4.7*Math.cos(heli.yaw)
  v.z-=side*4.7*Math.sin(heli.yaw)
  v.y=-1.45
  player.parachute={open:0,bank:0,age:0,deploy:false,altitude:heli.altitude,turn:0}
  heli.returnHome()
}

export function descend(dt,session,chunks) {
  const {player,world,input}=session
  const {position:p,velocity:v,parachute:chute}=player
  const {turn,forward}=input.flight()
  const n=Math.ceil(dt*120),step=dt/n
  for(let i=0;i<n;i++) {
    const {x,z}=p,h=worldY(p)
    if(chunks && !chunks.ready(x,z,1)) return
    chute.age+=step
    if(chute.age>=FLIGHT.freefall || chute.altitude<19) chute.deploy=true
    if(chute.deploy && chute.age>.28) chute.open=Math.min(1,chute.open+step/FLIGHT.deploy)
    const lift=smoothstep(chute.open,0,1)
    const steer=FLIGHT.canopyTurn*(.22+.78*lift)
    chute.turn=damp(chute.turn,turn*steer,5,step)
    player.yaw-=step*chute.turn
    chute.bank=damp(chute.bank,-.19*chute.turn,5,step)
    const glide=FLIGHT.glide+forward*(forward>0?FLIGHT.fastGlide-FLIGHT.glide:FLIGHT.glide-FLIGHT.brake)
    const airspeed=glide*(.42+.58*lift)
    const drag=.44+2.17*lift
    v.x=damp(v.x,-Math.sin(player.yaw)*airspeed,drag,step)
    v.z=damp(v.z,-Math.cos(player.yaw)*airspeed,drag,step)
    const sink=FLIGHT.descent+forward*.86+Math.abs(chute.bank)*1.7
    const flare=smoothstep(chute.altitude,0,3.1)
    v.y=damp(v.y-9.81*step*(1-lift),-sink*(.48+.52*flare),lift*5.6,step)

    p.x+=v.x*step
    p.z+=v.z*step
    if(!inAirspace(p.x,p.z,BODY)) {
      p.x=x;p.z=z
      v.x=v.z=0
    }
    // Höhenwechsel zwischen zwei Geländedreiecken nicht als Sprung
    // werten. Dieselben Dach-, Brücken- und Bodenkontakte wie zu Fuss.
    const old=h-terrain(p.x,p.z)
    p.y=old+v.y*step
    const landed=world.resolve(p,old,v,false)
    if(!inAirspace(p.x,p.z,BODY)) {
      p.y+=terrain(p.x,p.z)-terrain(x,z)
      p.x=x;p.z=z
    }
    player.speed=Math.hypot(v.x,v.z)
    player.airTime=chute.age
    if(landed) {
      player.reset({...p,yaw:player.yaw})
      player.landing=1
      player.landForce=.76
      input.setMode(false)
      session.follow.switchMode(false)
      return
    }
  }
  // Auch über einem Dach die verbleibende Höhe bis zum Aufsetzen
  // anzeigen und den Schirm kurz über der Fläche abbremsen.
  const height=Math.max(0,p.y-floorHeight(p.x,p.z,p.y))
  chute.altitude=world.rayDistance(p,down,height)
}

