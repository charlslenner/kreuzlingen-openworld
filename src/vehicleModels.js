// Die GLB enthält alle beweglichen Teile mit den Scharnieren als lokalem
// Ursprung. Das Spiel legt die Räder nach der gemeinsamen Fahrzeugtabelle an.
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { CAR,FLEET_SPECS,HURACAN,SCOOTER,VROD,TRAFFIC_DETAIL } from './config.js'
import { wheelHeight } from './roadSurface.js'
import { steeringAngle } from './driving.js'
import { canvasTexture } from './geometry.js'
import { updateDamageVisuals } from './vehicleDamage.js'

let models,ready,plates
export function loadVehicleModels(data) {
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  return ready??=(data?loader.parseAsync(data,''):
    loader.loadAsync(new URL('./models/fahrzeuge.glb',import.meta.url).href)).then(({scene})=>{
      models=scene
      return scene
    }).catch(error=>{
      if(data) throw error
      console.warn('Fahrzeugdatei nicht verfügbar. Die Ersatzmodelle bleiben aktiv.',error)
    })
}

// Eine analytische Spiegelung spart die sechs Flächen einer Umgebungskarte.
// Spiegelrichtung und Sonnenlicht bleiben auch beim Lenken weltfest.
function surface(glass=false) {
  const material=new T.MeshPhongMaterial({
    vertexColors:true,side:T.DoubleSide,transparent:glass,opacity:glass?.43:1,
    depthWrite:!glass,forceSinglePass:true,specular:glass?0x57616e:0x37383e,
    shininess:glass?88:56
  })
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <envmap_fragment>',`
      vec3 eye=normalize(vViewPosition);
      vec3 bounce=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      float incidence=1.-max(0.,dot(eye,normal));
      vec3 sky=mix(vec3(.69,.75,.79),vec3(.19,.32,.54),smoothstep(0.,.87,bounce.y));
      float skyline=.13+.045*sin(13.*bounce.x)+.08*sin(9.*bounce.z);
      float horizon=smoothstep(skyline-.065,skyline+.032,bounce.y);
      vec3 reflected=mix(vec3(.075,.08,.094),sky,horizon);
      reflected+=.47*vec3(.94,.9,.85)*(1.-smoothstep(0.,.055,abs(bounce.y-.066)));
      outgoingLight+=reflected*(.034+.32*incidence*incidence*incidence);
    `)
  }
  return material
}
const paint=surface(),glass=surface(true),cabrioGlass=surface(true)
cabrioGlass.opacity=.23
const trim=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x24262c,shininess:26})
const lights=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
const sides=[-1,1]
const labels=['Left','Right']

function install(frame,key,asset) {
  const template=asset.getObjectByName(key)
  const parts={frame}
  for(const source of template.children) {
    const id=source.name.slice(key.length+1)
    if(id.startsWith('distant')) continue
    const mesh=source.clone()
    parts[id]=mesh
    mesh.name=id
    const type=source.material.name
    mesh.material=type==='Glas'?(key==='Auto0'?cabrioGlass:glass):type==='Technik'?trim:
      id==='interior'||id==='engine'||id==='frameGlass'?trim:
      /^(tail|signal|head|reverse)/.test(id)?lights:paint
    frame.add(mesh)
  }
  return parts
}

const cars=[CAR,...FLEET_SPECS,HURACAN]
const carKey=spec=>spec===HURACAN?'Huracan':'Auto'+cars.indexOf(spec)

export function distantCar(group,spec,asset=models) {
  if(!asset) return null
  const key=carKey(spec)+'_distant'
  const model=new T.Mesh(asset.getObjectByName(key).geometry,paint)
  const brake=new T.Mesh(asset.getObjectByName(key+'Brake').geometry,lights)
  model.name=spec.label
  brake.name='Bremsleuchten'
  model.add(brake)
  group.add(model)
  return {group,draw(car) {
    model.rotation.set(car.bodyPitch,0,car.bodyRoll)
    brake.visible=car.braking
  }}
}

// Ein Texturatlas für beide Formate. Alle TG-Nummern sind fiktiv.
function plate(parent,index,sign) {
  const rows=cars.length
  if(!plates && typeof document!=='undefined') {
    const map=canvasTexture(320,rows*72,ctx=>{
      ctx.textAlign='center'
      ctx.font='bold 52px Arial'
      for(const [i,spec] of cars.entries()) {
        const number=spec.plate??'060606'
        const y=72*i
        ctx.fillStyle='#f6f8fa'
        ctx.fillRect(0,y,320,72)
        ctx.fillStyle='#151c21'
        ctx.fillText('TG '+number,160,y+55,246)
        ctx.fillStyle='#c52230'
        ctx.fillRect(8,y+19,24,30)
        ctx.fillStyle='#fff'
        ctx.fillRect(17,y+25,6,18)
        ctx.fillRect(11,y+31,18,6)
        ctx.fillStyle='#277444'
        ctx.fillRect(288,y+19,24,30)
        ctx.fillStyle='#f7cd3b'
        ctx.fillRect(292,y+23,14,7)
        ctx.fillRect(292,y+35,14,7)
      }
    })
    plates=new T.MeshBasicMaterial({map})
  }
  const geo=new T.PlaneGeometry(sign===1?(index?.477:.311):.329,.103)
  const uv=geo.attributes.uv
  for(let j=0;j<uv.count;j++) uv.setY(j,1-(index+.97-.94*uv.getY(j))/rows)
  const mesh=new T.Mesh(geo,plates)
  // Die Mulde sitzt am Heckblech des Cabriolets oberhalb des Stossfängers.
  if(!index && sign===1) mesh.position.set(0,.685,2.24)
  mesh.rotation.y=sign<0?Math.PI:0
  parent.add(mesh)
  return mesh
}

function wheels(group,spec,id,asset) {
  const type=spec.model??(id?1+spec.variant:0)
  const hub=asset.getObjectByName('Teile_wheel'+type).geometry
  const brake=asset.getObjectByName('Teile_brake'+(spec.model??'')).geometry
  const result=[]
  for(const end of sides) for(const side of sides) {
    const pivot=new T.Group()
    pivot.name=(end<0?'Front':'Rear')+(side<0?'Left':'Right')
    pivot.position.set(side*spec.halfTrack,spec.tyreRadius,end*spec.wheelbase/2)
    const scale=id && !spec.model?spec.tyreRadius/.315:1
    pivot.scale.set(side,scale,scale)
    const wheel=new T.Mesh(hub,trim)
    wheel.name=pivot.name+'_Roll'
    const caliper=new T.Mesh(brake,trim)
    if(!id) caliper.position.x=-.041
    pivot.add(wheel,caliper)
    group.add(pivot)
    result.push({pivot,wheel,caliper,front:end<0})
  }
  return result
}

export function detailedCar(group,spec=CAR,asset=models) {
  if(!asset) return null
  const id=cars.indexOf(spec)
  const frame=new T.Group()
  frame.name='Karosserie'
  group.add(frame)
  const parts=install(frame,carKey(spec),asset)
  const axles=wheels(group,spec,id,asset)
  parts.body.name='Lack'
  parts.hood.name='Motorhaube'
  parts.frontBumper.name='Stossstange vorne'
  parts.rearBumper.name='Stossstange hinten'
  parts.windshield.name='Windschutzscheibe'
  parts.frontPlate=plate(parts.frontBumper,id,-1)
  parts.rearPlate=plate(id?parts.rearBumper:parts.body,id,1)
  const fittings=[parts.frontPlate,parts.rearPlate,parts.steering,...axles.map(a=>a.caliper)]
  const tail=lights.clone()
  if(parts.tailCentre) parts.tailCentre.material=tail
  const reverse=parts.reverse
  reverse.material=lights.clone()
  reverse.name='Rückfahrleuchten'
  parts.steering.rotation.order='XYZ'
  parts.steering.rotation.x=-.2
  const doors=labels.map((label,i)=>{
    const door=parts['door'+label]
    door.name=i?'Beifahrertür':'Fahrertür'
    const signal=parts['signal'+label]
    signal.name=i?'Blinker rechts':'Blinker links'
    const light=parts['tail'+label]
    light.material=tail
    light.name=i?'Bremsleuchte rechts':'Bremsleuchten'
    for(const child of [parts['mirror'+label],parts['window'+label]]) {
      if(!child) continue
      child.position.sub(door.position)
      door.add(child)
    }
    return {door,signal,side:sides[i],head:parts['head'+label],rear:light}
  })
  return {group,parts,draw(car,time=0,distanceSq=0) {
    const show=distanceSq<(TRAFFIC_DETAIL.fittings+(parts.steering.visible?3:0))**2
    for(const mesh of fittings) mesh.visible=show
    frame.rotation.set(car.bodyPitch??0,0,car.bodyRoll??0)
    tail.color.setScalar(car.braking?2.2:.49)
    reverse.material.color.setScalar(car.speed<-.04?1:.17)
    parts.steering.rotation.z=steeringAngle(car)
    updateDamageVisuals(car,parts)
    reverse.visible=parts.tailLeft.visible || parts.tailRight.visible
    for(const {door,signal,side,head,rear} of doors) {
      door.rotation.y=side===car.doorSide?side*car.doorAngle:0
      signal.visible=car.indicator===side && time%.78<.4 && (head.visible || rear.visible)
    }
    for(let i=0;i<axles.length;i++) {
      const {pivot,wheel,front}=axles[i]
      pivot.position.y=wheelHeight(car,pivot.position,spec.tyreRadius)
      pivot.rotation.y=front?car.steer:0
      pivot.rotation.z=(i%2?1:-1)*(car.damage?.wheelDamage?.[i]??0)*.12
      wheel.rotation.x=car.wheelRoll?.[i]??car.roll
    }
  }}
}

// Bei einem Sturz wandert der Drehpunkt von den Reifen zu Verkleidung,
// Fussraste und Lenker. Die Schwerpunktsverschiebung hält das Motorrad
// dabei mittig auf seiner breiteren, bereits geprüften Kollisionsfläche.
export function motorcycleAttitude(frame,stand,bike) {
  const blend=bike.state==='PARKED'?0:(bike.riderBlend??1)
  const fall=T.MathUtils.clamp(bike.fall??0,0,1)
  const side=bike.fallSide??1
  stand.rotation.x=1.22*T.MathUtils.smoothstep(blend,.04,.46)
  stand.visible=blend<.47 && fall===0
  const normal=bike.lean+.12*(1-T.MathUtils.smoothstep(blend,.04,.48))
  frame.rotation.z=T.MathUtils.lerp(normal,-1.416*side,fall)
  frame.position.x=-side*(.593*Math.sin(1.416*fall)+.072*Math.sin(Math.PI*fall))
  frame.position.y=0
  if(!fall) return
  const s=Math.abs(Math.sin(frame.rotation.z)),c=Math.cos(frame.rotation.z)
  // Am Cruiser stützen der breite Hinterreifen und rechts die beiden
  // Auspuffrohre das Gewicht vor der Fussraste und dem Lenker ab.
  if(bike.spec===VROD) {
    frame.position.y=Math.max(0,.031*s-.002*c,.07*s-.009*c,.102*s-.024*c,
      .125*s-.044*c,.133*s-.066*c,.307*s-.259*c,.406*s-.986*c,
      side<0?.262*s-.16*c:0,side<0?.288*s-.207*c:0)
    return
  }
  frame.position.y=Math.max(0,.051*s-.008*c,.097*s-.045*c,
    .199*s-.14*c,.286*s-.306*c,.416*s-1.089*c)
}

export function detailedBike(frame,spec=SCOOTER,asset=models) {
  if(!asset) return null
  const parts=install(frame,spec===VROD?'Vrod':'Moto',asset)
  const {fork,front,rear,swing,stand,tailLeft:brake}=parts
  parts.body.name=spec.label??'Sportverkleidung'
  parts.windshield.name='Windschild'
  stand.name='Seitenständer'
  fork.name='Lenkkopf'
  front.name='Vorderrad'
  rear.name='Hinterrad'
  swing.name='Hinterradschwinge'
  brake.name='Bremsleuchte'
  brake.material=lights.clone()
  const steering=spec===VROD?[front,parts.windshield,parts.headLeft,parts.headRight,
    parts.mirrorLeft,parts.mirrorRight]:[front]
  for(const part of steering) {
    part.position.sub(fork.position)
    fork.add(part)
  }
  // Pro Vertex merken, wie weit das Tauchrohr dem Radhub folgt. Der
  // Lenker bleibt oben an der Gabelbrücke. Die Geometrie gehört einem Rad.
  const attr=fork.geometry.attributes.position
  const rest=new Float32Array(attr.count)
  const weight=new Float32Array(attr.count)
  for(let i=0;i<attr.count;i++) {
    rest[i]=attr.getY(i)
    weight[i]=1-T.MathUtils.smoothstep(rest[i],.641,.88)
  }
  let previous=0
  return bike=>{
    motorcycleAttitude(frame,stand,bike)
    fork.rotation.y=bike.steer
    const travel=bike.travel?.[2]??0
    if(Math.abs(previous-travel)>.0002) {
      if(fork.geometry.attributes.position===attr) fork.geometry=fork.geometry.clone()
      const position=fork.geometry.attributes.position
      for(let i=0;i<position.count;i++) position.setY(i,rest[i]+weight[i]*travel)
      position.needsUpdate=true
      previous=travel
    }
    front.position.y=spec.tyreRadius+travel
    rear.position.y=spec.tyreRadius+(bike.travel?.[0]??0)
    swing.rotation.x=Math.atan2(rear.position.y-swing.position.y,swing.position.z-rear.position.z)
      -Math.atan2(spec.tyreRadius-swing.position.y,swing.position.z-rear.position.z)
    rear.rotation.x=bike.roll
    front.rotation.x=bike.roll+(bike.frontOffset??0)
    brake.material.color.setHex(bike.braking?0xff5942:0xb10e16)
    updateDamageVisuals(bike,parts)
  }
}

