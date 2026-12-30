import { haldenFloor } from './haldenLevels.js'
import { berneggFloor } from './berneggLevels.js'
import { unusFloor } from './unusLevels.js'
import { egelseeFloor } from './egelseeLevels.js'
import { dreispitzFloor } from './dreispitzLevels.js'
import { siteOffset } from './siteGround.js'
import { doldenFloor } from './doldenLevels.js'
import { passageOffset } from './passages.js'
import { roadHeight } from './underpass.js'
import { terrain } from './terrain.js'
import { deckOffset } from './bridges.js'
import { kerbProfile } from './kerbProfile.js'
import { DYNAMICS, SURFACES } from './config.js'
import { a7Position } from './a7.js'

export function floorHeight(x,z,y=0) {
  const road=a7Position(x,z)
  if(road&&!road.span.city) return road.h-terrain(x,z)
  const house=dreispitzFloor(x,z,y)??doldenFloor(x,z,y)??haldenFloor(x,z,y)??unusFloor(x,z,y)??egelseeFloor(x,z,y)??berneggFloor(x,z,y)
  if(house!==undefined) return house
  const deck=deckOffset(x,z)
  return deck>0 && y>=deck-.38 ? deck : passageOffset(x,z,y)||roadHeight(x,z,y)||siteOffset(x,z)
}

export function wheelHeight(vehicle,{x,z},radius) {
  const index=(z>0?2:0)+(x>0?1:0)
  return radius+(vehicle.travel?.[index]??0)
}

// Räder und Kontaktschatten bleiben auch an einer Brückenkante auf
// derselben Ebene. Die untere Strasse kann mehrere Meter tiefer liegen.
export function vehicleGround(x,z,base,world,radius) {
  const ground=terrain(x,z)
  const floor=floorHeight(x,z,base-ground)
  const height=ground+floor
  if(Math.abs(height-base)>.85) return base
  if(!world) return height
  const raised=world.wheelRise?.(x,z,floor,radius)??0
  return height+Math.max(raised,floor===0?kerbProfile(world,x,z,radius):0)
}

const clamp=(a,l)=>Math.max(-l,Math.min(l,a))

// Vier Aufstandspunkte, beim Motorrad zwei auf der Mittellinie.
// Erst die Ebene der Achsen bestimmen, dann das Fahrwerk dagegen abfedern.
// Ohne Zeitschritt erhalten platzierte Fahrzeuge sofort ihre Ruhelage.
export function alignVehicle(vehicle,spec,world,dt=0) {
  const {wheelbase,halfTrack:w,axleCentre=0,suspension,tyreRadius}=spec
  const {x,y,z}=vehicle.position
  const base=terrain(x,z)+y
  const c=Math.cos(vehicle.yaw),s=Math.sin(vehicle.yaw)
  const roughness=SURFACES[vehicle.surface]?.unevenness
  const sample=(u,v)=>{
    const px=x+u*c+v*s,pz=z-u*s+v*c
    const ground=vehicleGround(px,pz,base,world,tyreRadius)
    // Ortsfeste Unebenheiten, damit auch ein ruhendes Rad ruhig bleibt.
    const wheel=vehicle.wheels?.[(v>axleCentre?2:0)+(u>0?1:0)]
    const rough=wheel?.surface ? wheel.surface.unevenness : roughness
    return rough?ground+rough*(.5+.25*Math.sin(px*5+pz*2)+.25*Math.sin(pz*4-px*1.7)):ground
  }
  const back=axleCentre-wheelbase/2,front=axleCentre+wheelbase/2
  const bike=!!spec.riderHeight,track=bike?0:w
  const a=sample(-track,back),b=bike?a:sample(track,back)
  const l=sample(-track,front),r=bike?l:sample(track,front)
  const rear=(a+b)/2,nose=(l+r)/2
  const slopeAngle=-Math.atan((nose-rear)/wheelbase)
  // Beim Bremsen taucht die Gabel ein. Die Radaufstandsfläche und damit
  // die Referenzhöhe bleiben unverändert, auch unter einer Brücke.
  const pitch=slopeAngle-(bike && dt?clamp((vehicle.accel??0)*spec.forkDive,.049):0)
  const bank=bike?0:Math.atan(clamp((r+b-a-l)/(4*w),.12))
  const target=(rear+nose)/2+axleCentre*Math.tan(slopeAngle)
  const prev=vehicle.spring
  if(!dt || !prev || (x-prev.x)**2+(z-prev.z)**2>9 || Math.abs(target-prev.target)>1) {
    vehicle.contact=target
    vehicle.pitch=pitch
    vehicle.bank=bank
    vehicle.airborne=vehicle.settling=false
    if(dt) vehicle.spring={x,z,a,b,l,r,target,velocity:0}
    else vehicle.spring=null
  } else {
    // Eine gleichmässige Steigung ist kein Schlag. Nur der Wechsel
    // der vertikalen Radgeschwindigkeit löst ein Federgeräusch aus.
    const va=(a-prev.a)/dt,vb=(b-prev.b)/dt,vl=(l-prev.l)/dt,vr=(r-prev.r)/dt
    const impulse=Math.max(Math.abs(va-(prev.va??va)),Math.abs(vb-(prev.vb??vb)),
      Math.abs(vl-(prev.vl??vl)),Math.abs(vr-(prev.vr??vr)))
    if(impulse>1.05) vehicle.bump=Math.max(vehicle.bump??0,Math.min(6,impulse))
    const rate=spec.suspensionRate??DYNAMICS.suspensionRate
    const response=1-Math.exp(-rate*dt)
    vehicle.pitch+=(pitch-vehicle.pitch)*response
    vehicle.bank+=(bank-vehicle.bank)*response
    // Impliziter Dämpfer mit begrenzter Ausfederung. Überschreitet die
    // Karosserie den Federweg, zieht sie nur noch die Schwerkraft zurück.
    const n=Math.ceil(dt*120),h=dt/n
    for(let i=0;i<n;i++) {
      const goal=prev.target+(target-prev.target)*(i+1)/n
      const error=goal-vehicle.contact
      if(error< -suspension) prev.velocity-=DYNAMICS.gravity*h
      else {
        if(vehicle.airborne && prev.velocity<-.8) {
          vehicle.landing=Math.max(vehicle.landing??0,-prev.velocity)
          vehicle.bump=Math.max(vehicle.bump??0,vehicle.landing)
        }
        prev.velocity=(prev.velocity+rate*rate*error*h)/(1+1.36*rate*h)
      }
      vehicle.contact+=prev.velocity*h
    }
    Object.assign(prev,{x,z,a,b,l,r,target,va,vb,vl,vr})
    vehicle.settling=Math.abs(prev.velocity)>.003 || Math.abs(vehicle.contact-target)>.0003 ||
      Math.abs(vehicle.pitch-pitch)>.0003 || Math.abs(vehicle.bank-bank)>.0003
    if(!vehicle.settling) {
      vehicle.contact=target
      vehicle.pitch=pitch
      vehicle.bank=bank
      prev.velocity=0
    }
  }
  const travel=vehicle.travel??=new Float32Array(4)
  const tilt=track*Math.tan(vehicle.bank),slope=Math.tan(vehicle.pitch)
  const backY=vehicle.contact-back*slope,frontY=vehicle.contact-front*slope
  travel[0]=a-backY+tilt
  travel[1]=b-backY-tilt
  travel[2]=l-frontY+tilt
  travel[3]=r-frontY-tilt
  const compressed=Math.max(travel[0],travel[1],travel[2],travel[3])-suspension
  vehicle.airborne=compressed< -2*suspension
  // Am Anschlag hebt auch das Chassis an. Beim Ausfedern dürfen einzelne
  // Räder kurz über dem Boden bleiben, aber nie darin versinken.
  const lift=Math.max(0,compressed)
  vehicle.contact+=lift
  for(let i=0;i<4;i++) {
    const stroke=travel[i]-lift
    if(vehicle.wheels) vehicle.wheels[i].grounded=stroke>=-suspension
    travel[i]=clamp(stroke,suspension)
  }
}
