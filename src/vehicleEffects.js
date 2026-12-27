import * as T from 'three'
import { vehicleGround } from './roadSurface.js'
import { CAR } from './config.js'

const capacity=144,tracks=256
const jitter=()=>Math.random()-.5
const edges=[0,2,1,1,2,3]

// Ein Punktpuffer für Staub, Rauch, Glas und Funken. Ein zweiter Puffer
// hält die Streifen der einzelnen Reifen. Beide gehören zur Spielsitzung.
function batch(size,dots) {
  const geometry=new T.BufferGeometry()
  for(const [key,n] of [['position',3],['tint',4],['radius',1]]) {
    geometry.setAttribute(key,new T.BufferAttribute(new Float32Array(n*size),n).setUsage(T.DynamicDrawUsage))
  }
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{pixels:{value:500}},
    vertexShader:`
      uniform float pixels;
      attribute vec4 tint;
      attribute float radius;
      varying vec4 colour;
      void main(){
        colour=tint;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=clamp(radius*pixels/max(.1,gl_Position.w),1.,112.);
      }`,
    fragmentShader:`
      varying vec4 colour;
      void main(){
        gl_FragColor=colour;
        ${dots?'gl_FragColor.a*=1.-smoothstep(.07,.5,distance(gl_PointCoord,vec2(.5)));':''}
        #include <colorspace_fragment>
      }`
  })
  const mesh=dots?new T.Points(geometry,material):new T.Mesh(geometry,material)
  mesh.frustumCulled=mesh.visible=false
  if(dots) mesh.onBeforeRender=renderer=>material.uniforms.pixels.value=renderer.domElement.height*.97
  return mesh
}

function finish(mesh,count) {
  mesh.visible=count>0
  if(!count) return
  mesh.geometry.setDrawRange(0,count)
  for(const a of Object.values(mesh.geometry.attributes)) {
    a.clearUpdateRanges()
    a.addUpdateRange(0,count*a.itemSize)
    a.needsUpdate=true
  }
}

export class VehicleEffects {
  particles=Array.from({length:capacity},()=>({life:0}))
  rubber=Array.from({length:tracks},()=>({life:0}))
  fragments=Array.from({length:8},()=>({velocity:new T.Vector3()}))
  dots=batch(capacity,true)
  marks=batch(tracks*6,false)
  index=0
  track=0
  states=new WeakMap()
  rotation=new T.Euler()
  point=new T.Vector3()

  constructor(scene,world) {
    this.scene=scene
    this.world=world
    scene.add(this.dots,this.marks)
  }

  reset() {
    this.states=new WeakMap()
    for(const pool of [this.particles,this.rubber]) for(const p of pool) p.life=0
    for(const piece of this.fragments) this.remove(piece)
    this.dots.visible=this.marks.visible=false
  }

  dispose() {
    this.reset()
    for(const mesh of [this.dots,this.marks]) {
      mesh.removeFromParent()
      mesh.material.dispose()
      mesh.geometry.dispose()
    }
  }

  remove(piece) {
    piece.mesh?.removeFromParent()
    piece.mesh?.geometry.dispose()
    piece.mesh=null
  }

  release(v,part) {
    const piece=this.fragments.find(e=>!e.mesh)
    if(!piece) return
    part.updateWorldMatrix(true,false)
    const g=part.geometry.clone()
    // Die lose Geometrie rotiert um die eigene Mitte, nicht ums Scharnier.
    g.computeBoundingBox()
    const centre=g.boundingBox.getCenter(new T.Vector3())
    const mesh=piece.mesh=new T.Mesh(g.center(),part.material)
    part.matrixWorld.decompose(mesh.position,mesh.quaternion,mesh.scale)
    mesh.position.copy(centre.applyMatrix4(part.matrixWorld))
    piece.velocity.copy(v.velocity).multiplyScalar(.46)
    if(v.spec===CAR) {
      // Bei einem harten Stopp ist die Wagenbewegung schon abgeklungen.
      // Haube und Schürzen rutschen trotzdem vom jeweiligen Ende weg.
      const rear=part.position.z>0
      const kick=rear?2.1:part.position.y>.7?-3.4:-2.3
      const side=jitter()*1.6,c=Math.cos(v.yaw),s=Math.sin(v.yaw)
      piece.velocity.x+=side*c+kick*s
      piece.velocity.z+=kick*c-side*s
    } else piece.velocity.x+=jitter()*2
    piece.velocity.y=1.6+Math.random()
    piece.speed=jitter()*5
    piece.floor=v.contact
    piece.life=7
    this.scene.add(mesh)
  }

  debris(dt,focus,visible) {
    for(const piece of this.fragments) {
      const {mesh,velocity}=piece
      if(!mesh) continue
      const p=mesh.position
      piece.life-=dt
      if(piece.life<0 || p.distanceToSquared(focus)>80**2 ||
         piece.life<5.8 && !visible(p)) {
        this.remove(piece)
        continue
      }
      const x=p.x+velocity.x*dt,z=p.z+velocity.z*dt
      piece.floor=vehicleGround(x,z,piece.floor,this.world,.15)
      p.set(x,Math.max(piece.floor+.14,p.y+dt*velocity.y),z)
      if(p.y<=piece.floor+.141) {
        velocity.multiplyScalar(Math.exp(-dt*5.4))
        velocity.y=0
        mesh.rotation.x*=Math.exp(-dt*11)
        mesh.rotation.z*=Math.exp(-dt*11)
        piece.speed*=Math.exp(-dt*7)
      } else {
        velocity.y-=dt*10.7
        mesh.rotateX(dt*3.8)
      }
      mesh.rotateY(dt*piece.speed)
      if(piece.life<.55) mesh.scale.multiplyScalar(Math.max(0,piece.life)/(piece.life+dt))
    }
  }

  spawn(x,y,z,r,g,b,life,size,gravity,power) {
    const p=this.particles[this.index++%capacity]
    Object.assign(p,{x,y,z,r,g,b,life,size,gravity,total:life,
      vx:jitter()*power,vz:jitter()*power,vy:(.3+Math.random())*power*.55})
  }

  // Dasselbe Bezugssystem wie beim Nahmodell, auch auf der Seite und
  // auf dem Dach. Drei Effekte teilen sich den temporären Vektor.
  location(v,x,y,z) {
    const roll=v.rollover
    const point=this.point.set(x,y,z)
    point.applyEuler(this.rotation.set(v.pitch??0,v.yaw,v.bank??0,'YXZ'))
    point.x+=v.position.x+(roll?.offsetX??0)
    point.z+=v.position.z+(roll?.offsetZ??0)
    point.y+=v.contact
    return point
  }

  emit(v,dt) {
    const {position:p,yaw,spec,damage:d}=v
    const c=Math.cos(yaw),s=Math.sin(yaw)
    const dir=spec.riderHeight?1:-1
    let state=this.states.get(v)
    if(!state) {
      state={wheels:[],timer:0,smoke:0}
      this.states.set(v,state)
    }
    if(d && state.revision!==d.revision) {
      state.revision=d.revision
      const {last}=d
      if(d.time-last.time<.13 && last.severity>5.7) {
        const h=last.roof?spec.height:last.arch?.71:.44
        const {x,y,z}=this.location(v,last.px,h,last.pz)
        const count=8+Math.round(last.crush*10)
        for(let i=0;i<count;i++) this.spawn(x,y,z,1,.52,.06,.12+Math.random()*.19,.047,10,4+last.crush*2)
        const q=d.crack
        if(!state.glass && d.zones.windshield>=1.4 && (!q || d.time-q.time<.13)) {
          // Am offenen Wagen fällt Glas nur an der Windschutzscheibe an.
          const glass=this.location(v,q?.x??last.px,q?.y??spec.height*.78,q?.z??last.pz)
          for(let i=0;i<9;i++) this.spawn(glass.x,glass.y,glass.z,.71,.91,1,.36,.055,12,3)
          state.glass=true
        }
      }
    }
    // Direkt nach dem Treffer kurz ausdampfen. Danach gibt es nur einzelne
    // Stösse unter Last, auch wenn die KI lange an einem Vortritt wartet.
    const engineAge=d && d.time-(d.engineTime??d.last.time)
    if(d?.zones.engine>=3 && (engineAge<(v.disabled?6:2.5) ||
       !v.disabled && (v.throttle || Math.abs(v.speed)>1) && engineAge%6<.9) &&
       (state.smoke-=dt)<=0) {
      const {x,y,z}=this.location(v,0,.87,dir*spec.halfLength*.66)
      this.spawn(x,y,z,.105,.114,.13,1.05,v.disabled?.81:.55,-.42,.8)
      state.smoke=.17+Math.random()*.3
    }
    const loose=v.surface==='grass' || v.surface==='gravel'
    const sliding=v.tyreSlip>.47 || v.lockup>.5
    if(v.rollover || v.airborne || !(sliding || loose || v.wheels?.some(w=>w.surface?.drag>2)) || Math.abs(v.speed)<3.4) {
      state.tracing=false
      return
    }
    const emit=(state.timer-=dt)<=0
    if(emit) state.timer=.079
    for(let i=0;i<(spec.riderHeight?1:4);i++) {
      const wheel=v.wheels?.[i]
      const dust=wheel?.surface?wheel.surface.drag>2:loose
      const prev=state.wheels[i]??={}
      if(wheel && (!wheel.grounded || !dust && !wheel.locked && wheel.slide<.38)) {
        prev.x=undefined
        continue
      }
      const u=spec.riderHeight?0:(i%2?1:-1)*spec.halfTrack
      const b=spec.wheelbase*(spec.riderHeight || i<2?-.5:.5)
      const x=p.x+c*u+s*b,z=p.z-s*u+c*b
      const y=vehicleGround(x,z,v.contact,this.world,spec.tyreRadius)+.022
      if(emit) {
        if(dust) this.spawn(x,y+.09,z,.32,.25,.134,.55,.34,1.7,1.9)
        else this.spawn(x,y+.14,z,.7,.71,.73,.62,.49,-.14,1)
      }
      const step=(prev.x-x)**2+(prev.z-z)**2
      if(state.tracing && step<.004) continue
      if(state.tracing && step<Math.max(3.7,(dt*v.speed*1.25)**2) && !dust && !prev.dust) {
        const mark=this.rubber[this.track++%tracks]
        Object.assign(mark,{x,y,z,c,s,px:prev.x,py:prev.y,pz:prev.z,pc:prev.c,ps:prev.s,life:11})
      }
      Object.assign(prev,{x,y,z,c,s,dust})
    }
    state.tracing=true
  }

  update(dt,vehicles,focus,visible) {
    this.debris(dt,focus,visible)
    for(const v of vehicles) if(v.spec?.mass && v.position.distanceToSquared(focus)<65**2)
      this.emit(v,dt)
    const a=this.dots.geometry.attributes,b=this.marks.geometry.attributes
    let i=0,j=0
    for(const p of this.particles) if(p.life>0 && (p.life-=dt)>0) {
      const alpha=p.life/p.total
      p.vy-=dt*p.gravity
      a.position.setXYZ(i,p.x+=dt*p.vx,p.y+=dt*p.vy,p.z+=dt*p.vz)
      a.tint.setXYZW(i,p.r,p.g,p.b,alpha*(p.gravity>2?1:.4))
      a.radius.setX(i++,p.gravity>2?p.size:p.size*(1.68-alpha))
    }
    for(const m of this.rubber) if(m.life>0 && (m.life-=dt)>0) {
      for(const k of edges) {
        const w=k%2?.081:-.081
        if(k<2) b.position.setXYZ(j,m.x+w*m.c,m.y,m.z-w*m.s)
        else b.position.setXYZ(j,m.px+w*m.pc,m.py,m.pz-w*m.ps)
        b.tint.setXYZW(j++,.012,.014,.016,Math.min(.42,m.life*.16))
      }
    }
    finish(this.dots,i)
    finish(this.marks,j)
    this.active=i+j>0 || this.fragments.some(piece=>piece.mesh)
  }
}
