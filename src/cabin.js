import { MathUtils } from 'three'
import { CAR,FLEET_SPECS,HURACAN } from './config.js'
import { steeringAngle } from './driving.js'

// Lokale Anker der Modelle aus vehicles.py und studioCars.py.
// Die X-Koordinaten werden für die linke Tür gespiegelt. Die Scharnierachse
// und beide Griffe bleiben auch während des Öffnens im selben Bezugssystem.
const cabins=new Map([
  [.827,-.600,.851,.743,.599,.682,.721,1.06,-.184],
  [.7916,-.765,.8084,.8149,.261,.6637,.7588,1.07],
  [.7867,-.765,.7946,.7730,.243,.6521,.7446,1.07],
  [.8398,-.795,.8416,.8196,.166,.6997,.7703,1.12],
  [.8217,-.795,.8391,.8398,.161,.6920,.7732,1.12],
  [.8639,-.715,.8746,.8165,.262,.7315,.7769,1.09],
  [.8899,-.715,.9032,.7969,.279,.7594,.7683,1.09],
  [.8810,-.785,.8870,.8235,.187,.7445,.7776,1.11],
  [.8799,-.785,.8971,.8094,.179,.7525,.7826,1.11],
  [.8962,-.765,.9079,.9689,.204,.7626,.9433,1.14],
  [.9571,-1.053,.9715,1.0699,-.26,.8277,1.0503,1.18],
  [.922,-.771,.954,.879,.141,.737,.835,1.10,-.41],
  [.916,-.264,.974,.823,.735,.719,.735,1.04,.141]
].map(([hingeX,hingeZ,outerX,outerY,outerZ,innerX,innerY,opening,innerZ=hingeZ+.331],i)=>
  [i?FLEET_SPECS[i-1]:CAR,{hingeX,hingeZ,outerX,outerY,outerZ,innerX,innerY,opening,innerZ}]))
cabins.set(HURACAN,{hingeX:.923,hingeZ:-.712,outerX:.942,outerY:.758,outerZ:.483,
  innerX:.751,innerY:.678,innerZ:-.317,opening:1.065})

export const cabin=spec=>cabins.get(spec)??cabins.get(CAR)

export function doorHandle(out,car,side,inside=false) {
  const q=cabin(car.spec)
  const a=car.doorAngle??0,c=Math.cos(a),s=Math.sin(a)
  const x=(inside?q.innerX:q.outerX)-q.hingeX
  const z=(inside?q.innerZ:q.outerZ)-q.hingeZ
  return out.set(side*(q.hingeX+x*c+z*s),inside?q.innerY:q.outerY,q.hingeZ+z*c-x*s)
}

// Der leicht geneigte Kranz hat einen Radius von 15,7 cm. Beide Skelett-
// typen greifen am selben Punkt relativ zur Sitzmitte.
export function wheelPoint(out,car,side) {
  const a=steeringAngle(car)
  const dy=side*.157*Math.sin(a)
  return out.set(side*.157*Math.cos(a),.315+dy*Math.cos(.2),-.42-dy*Math.sin(.2))
}

// Kopf und Brust folgen der Trägheit des Körpers. Die gemessenen
// Kontaktimpulse wirken nur kurz und relativ zur eigenen Fahrtrichtung.
export function occupantMotion(out,car,time) {
  const {clamp,smoothstep}=MathUtils
  const rest=1-smoothstep(Math.abs(car.speed),.2,2)
  const forward=clamp((car.accel??0)*.006+(car.impactForward??0)*.011,-.19,.115)
  const turn=clamp(car.speed*car.yawRate*.009+(car.impactSide??0)*.014,-.18,.18)
  const reverse=smoothstep(-car.speed,.25,1.45)
  out.brace=clamp(-forward*7,0,1)
  out.pitchBody=forward+.009*Math.sin(2.2*time)
  out.rollBody=turn+.009*rest*Math.sin(time*1.35)
  out.look=clamp((car.look??0)+.82*car.steer+.29*car.yawRate-.96*reverse+
    .13*rest*Math.sin(time*.93)*Math.cos(time*.51),-1.04,1.04)
  return out
}
