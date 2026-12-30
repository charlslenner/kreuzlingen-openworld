import { sees } from './attention.js'
import { angle } from './scooterRoute.js'
import { worldY } from './terrain.js'
import { MathUtils } from 'three'

const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))

// Während der Spielerfahrt fehlt die eigene Hülle im Kollisionsraster.
// Den Sichtstrahl deshalb zusätzlich am orientierten Fahrzeug prüfen.
function screened(v,p,q,eye,aim) {
  const shape=v.rollover??v.spec
  if(!shape?.halfLength || shape.riderHeight) return false
  const {position:r,yaw}=v,c=Math.cos(yaw),s=Math.sin(yaw)
  const u=p.x-r.x,w=p.z-r.z,x=q.x-p.x,z=q.z-p.z
  let start=0,end=1
  function slab(a,b,half) {
    if(Math.abs(b)<1e-6) return Math.abs(a)<=half
    const i=(-half-a)/b,j=(half-a)/b
    start=Math.max(start,Math.min(i,j))
    end=Math.min(end,Math.max(i,j))
    return start<=end
  }
  return slab(c*u-s*w,c*x-s*z,shape.halfWidth) && slab(s*u+c*w,s*x+c*z,shape.halfLength) &&
    Math.min(eye+(aim-eye)*start,eye+(aim-eye)*end)<worldY(r)+(shape.height??1.5) &&
    Math.max(eye+(aim-eye)*start,eye+(aim-eye)*end)>worldY(r)
}

// Die Sichtprobe liefert Indizien. Wiedererkennen braucht zusätzlich
// Zeit. Ein Lenker sieht von seinem Sitz, nicht vom letzten Fussweg aus.
export function observe(health,q,world,options={}) {
  if(!health.hp || health.fall>.55 || health.tripState==='AT_HOME' && !health.active) return null
  const {owner,self,height=1.46,range=14,speed=0,airborne=false,returnLook=false}=options
  const p=self?.position??health.pose,dx=q.x-p.x,dz=q.z-p.z
  const sq=dx*dx+dz*dz
  if(sq>range*range || sq<.0001 || !airborne && Math.abs((p.y??0)-(q.y??0))>1.85) return null
  const d=Math.sqrt(sq),traits=health.personality.traits
  const exit=self?.driver?.exit
  const look=self?(self.look||0)+(self.driver?.notice||0)*.94*(1-MathUtils.smoothstep(exit?.progress||0,.1,.59)):
    health.memory?.reaction?.look || health.notice?.look || p.look || p.gaze
  const yaw=self?self.yaw+(self.spec?.riderHeight?0:Math.PI):p.yaw
  const bearing=angle(Math.atan2(dx,dz)-yaw+(exit?.point?.side??0)*Math.PI/2*MathUtils.smoothstep(exit?.progress||0,0,.63))
  const turn=Math.abs(angle(bearing-clamp(look||0,-.85,.85)*.75))
  const busy=health.crossing || p.reach || ['pay','serve','drink','inspect'].includes(p.activity)
  const field=returnLook?2.69:(busy?1.14:1.43)+traits.attention*.21+(d<2?.2:0)
  if(!options.peripheral && (turn>field || Math.abs(bearing)>(returnLook?2.69:2.36))) return null
  const eyes=self?(self.spec?.riderHeight?1.5:1.14):
    health.inSeat?1.19:p.interaction?health.targetHeight+.14:1.53
  const y=worldY(p)+eyes,aim=worldY(q)+height
  if(airborne) {
    // Für die Luftbeobachtung dieselbe Strahlprüfung bis zur Kabine.
    // Die Stockwerkgrenze für Ziele am Boden bleibt unangetastet.
    const length=Math.hypot(d,aim-y)
    const eye={x:p.x,y,z:p.z},dir={x:dx/length,y:(aim-y)/length,z:dz/length}
    if(length>range || world.sight(eye,dir,length,owner,true,options)<length-.02) return null
  } else if(Math.abs(aim-y)>1.3+d*.26 || !sees(world,p,q,d,owner,eyes,height,options)) return null
  const v=world.playerVehicle
  if(v && v!==owner && (!owner || v.owner!==owner) && v!==self && screened(v,p,q,y,aim)) return null
  const confidence=clamp(.94+.1*traits.attention-.48*d/range-.29*(turn/field)**2-
    .012*Math.min(24,Math.abs(speed))-(busy?.095:0),.05,1)
  return {d,bearing,confidence}
}
