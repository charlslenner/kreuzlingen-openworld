import * as T from 'three'
import { Batch,canvasTexture } from './geometry.js'
import { attachDoor } from './carModel.js'
import { wheelHeight } from './roadSurface.js'
import { FLEET_SPECS,HURACAN,TRAFFIC_DETAIL } from './config.js'
import { detailedCar,distantCar } from './vehicleModels.js'

const sides=[-1,1],dark=0x19202a,tyre=0x17191e,trim=0x35404c,steel=0xafbcc6,glass=0x426379
const paint=new T.MeshPhongMaterial({vertexColors:true,specular:0x282c35,shininess:42,side:T.DoubleSide})
const windows=new T.MeshPhongMaterial({vertexColors:true,transparent:true,opacity:.32,depthWrite:false,
  specular:0x485563,shininess:52,side:T.DoubleSide,forceSinglePass:true})
const lit=new T.MeshBasicMaterial({vertexColors:true})
const quad=(b,color,a,c,d,e)=>b.triangles([a,c,d,e],[0,1,2,0,2,3],color)
const cylinder=new T.CylinderGeometry(.5,.5,1,18).rotateZ(Math.PI/2).toNonIndexed()
const steering=new T.TorusGeometry(.165,.017,5,18).rotateX(-.2).toNonIndexed()
const wheelCache=new Map()
const roofProfiles={
  // Windschutzscheibe unten / oben, hintere Dachkante / Heckscheibe unten, Dacheinzug
  city:   [-.61,-.26,.67,.91,.17],
  hatch:  [-.58,-.21,.64,.93,.16],
  saloon: [-.55,-.21,.41,.71,.15],
  estate: [-.56,-.235,.775,.935,.135],
  car:    [-.20,.08,.407,.78,.278],
  suv:    [-.585,-.23,.72,.905,.13],
  van:    [-.76,-.54,.923,.957,.07]
}

let plateMaterial
const numbered=[...FLEET_SPECS,HURACAN]
function plates(parent,spec) {
  // Alle fiktiven Kontrollschilder teilen sich eine einzige kleine Textur.
  if(typeof document==='undefined') return
  if(!plateMaterial) {
    const tex=canvasTexture(256,numbered.length*64,g=>{
      g.textAlign='center'
      g.font='bold 44px Arial'
      for(const [i,s] of numbered.entries()) {
        const y=i*64
        g.fillStyle='#f6f8fa';g.fillRect(0,y,256,64)
        g.fillStyle='#17202a';g.fillText('TG '+s.plate,128,y+48,203)
        g.fillStyle='#c52230';g.fillRect(5,y+19,19,24)
        g.fillStyle='#fff';g.fillRect(12,y+23,5,15);g.fillRect(7,y+28,15,5)
        g.fillStyle='#276843';g.fillRect(232,y+19,18,24)
        g.fillStyle='#f7cd3b';g.fillRect(236,y+23,10,6);g.fillRect(236,y+33,10,6)
      }
    })
    plateMaterial=new T.MeshBasicMaterial({map:tex})
  }
  const index=numbered.indexOf(spec)
  for(const side of sides) {
    const geo=new T.PlaneGeometry(.456,.114)
    const uv=geo.attributes.uv
    for(let j=0;j<uv.count;j++) uv.setY(j,1-(index+.96-.92*uv.getY(j))/numbered.length)
    const plate=new T.Mesh(geo,plateMaterial)
    plate.rotation.y=side<0?Math.PI:0
    plate.position.set(0,side<0?.395:.5,side*(spec.halfLength-.012))
    parent.add(plate)
  }
}

function roadWheel(variant) {
  if(wheelCache.has(variant)) return wheelCache.get(variant)
  const b=new Batch()
  b.shape(cylinder,0,0,0,.202,.626,.626,tyre)
  b.shape(cylinder,.1,0,0,.012,.455,.455,steel)
  b.shape(cylinder,.106,0,0,.014,.396,.396,trim)
  b.shape(cylinder,.119,0,0,.017,.115,.115,steel)
  const count=variant?8:5
  for(let i=0;i<count;i++) {
    const a=i*2*Math.PI/count
    b.limb([.112,.034*Math.sin(a),.034*Math.cos(a)],[.114,.205*Math.sin(a+.15),.205*Math.cos(a+.15)],
      variant?.026:.041,variant?0xb5bac2:0xdadfe3)
  }
  const mesh=b.flush(new T.Group(),true,paint)
  wheelCache.set(variant,mesh)
  return mesh
}

function seats(b,{seatX,seatY:y,seatZ:z,kind}) {
  b.box(0,y-.24,0,1.38,.065,2.18,dark)
  b.box(0,y+.165,z-.718,1.4,.242,.29,trim)
  for(const s of sides) {
    const x=s*Math.abs(seatX)
    b.oval(x,y-.077,z-.13,.263,.083,.295,trim)
    b.oval(x,y+.162,z+.164,.254,.318,.103,dark)
    b.oval(x,y+.47,z+.175,.142,.114,.079,trim)
    b.limb([x,y+.4,z+.175],[x,y+.23,z+.163],.036,steel)
    if(kind!=='van') b.oval(x,y+.154,z+.836,.33,.307,.142,dark)
  }
  b.shape(steering,seatX,y+.315,z-.42,1,1,1,tyre)
  b.box(seatX,y+.315,z-.42,.309,.036,.028,dark)
  b.box(seatX,y+.315,z-.42,.109,.106,.063,trim)
  b.limb([seatX,y+.315,z-.42],[seatX,y+.195,z-.694],.054,dark)
}

function shell(spec,body,pane,doors,near) {
  const {color,kind,halfWidth:width,halfLength:l,height:h,tyreRadius:r,wheelbase,seatZ,seatY}=spec
  const [a,t,u,f,inset]=roofProfiles[kind]
  const van=kind==='van', w=width-.084,top=w-inset,y=seatY+.34,ax=wheelbase/2
  const rear=van || kind==='suv' || kind==='estate'
  const hinge=Math.max(-ax+r+.075,seatZ-.772),end=seatZ+.319
  const low=van?.24:kind==='suv'?.226:.155
  const front=a*l,back=f*l,rise=h-(rear?.07:.028)
  const windshield=t*l,roofEnd=u*l
  const cuts=[-l+.04,-l+.183,front,hinge,end,back,l-.163,l-.04]
  for(const sign of sides) {
    const radius=r+.04
    for(let n=0;n<=10;n++) cuts.push(sign*ax+Math.cos(n*Math.PI/10)*radius)
    cuts.push(sign*ax-radius-.001,sign*ax+radius+.001)
  }
  const stations=[...new Set(cuts)].sort((a,b)=>a-b)
  const blackRoof=kind==='city' && !spec.variant
  body.box(0,low+.05,0,w*1.48,.11,l*1.91,dark)
  body.box(0,rise-.039,(roofEnd+windshield)/2,top*2,.074,roofEnd-windshield,blackRoof?dark:color)
  for(const s of sides) {
    const panel=near?new Batch():body,window=near?new Batch():pane
    const pt=(x,y,z)=>[x*s,y,z]
    let previous,last
    for(const z of stations) {
      const delta=Math.abs(z)-ax
      const arch=Math.abs(delta)<=r+.04001
      const taper=Math.max(0,Math.abs(z)-l+.183)
      const base=arch?r+Math.sqrt(Math.max(0,(r+.04)**2-delta**2)):low
      const shoulder=y-Math.max(0,front-z)*.11-taper*.25
      const row=[pt(w-.07-.3*taper,base,z),pt(w-.32*taper,base+.045,z),
        pt(w-.28*taper,shoulder-.065,z),pt(w-.049-.36*taper,shoulder,z),pt(0,shoulder+.007,z)]
      if(previous) {
        const door=last>=hinge && z<=end
        for(let n=0;n<4;n++) {
          if(n===3 && last>=front && z<=back) continue
          quad(door?panel:body,n===0 && (rear||arch)?trim:color,previous[n],row[n],row[n+1],previous[n+1])
        }
      }
      last=z;previous=row
    }
    const base=w-.049, cap=pt(top,rise-.064,windshield),tail=pt(top,rise-.064,roofEnd)
    const nose=pt(base,y,front),boot=pt(base,y,back)
    quad(pane,glass,nose,cap,pt(0,rise-.04,windshield),pt(0,y+.006,front))
    quad(van?body:pane,van?color:glass,boot,tail,pt(0,rise-.04,roofEnd),pt(0,y+.006,back))
    const bTop=pt(top,rise-.064,end),bLow=pt(base,y,end)
    quad(window,glass,nose,cap,bTop,bLow)
    quad(van?body:pane,van?color:glass,bLow,bTop,tail,boot)
    body.limb(nose,cap,.052,color)
    body.limb(boot,tail,van?.084:.066,color)
    panel.limb(bLow,bTop,.044,dark)
    panel.limb(cap,bTop,.02,dark)
    panel.limb(nose,bLow,.022,trim)
    if(rear) {
      body.limb(pt(top-.02,rise+.027,windshield+.083),pt(top-.02,rise+.027,roofEnd-.08),.025,trim)
      if(!van) body.limb(pt(top,rise-.055,roofEnd-.35),pt(base,y,back-.425),.03,dark)
    }
    if(near) {
      panel.box(s*(w-.084),(low+y)/2,(hinge+end)/2,.07,y-low-.05,end-hinge,trim)
      panel.box(s*w,y-.156,end-.141,.024,.032,.164,steel)
      panel.box(s*(w+.002),y-.154,end-.132,.012,.011,.111,dark)
      panel.box(s*(w-.03),y+.015,hinge+.116,.165,.083,.104,dark)
      panel.oval(s*(width-.077),y+.056,hinge+.113,.076,.056,.086,color)
      panel.oval(s*(width-.077),y+.056,hinge+.164,.067,.042,.036,steel)
      for(const z of [hinge,end]) panel.box(s*w,(low+y)/2,z,.006,y-low-.111,.009,trim)
      if(van) {
        body.box(s*w,y-.26,l*.47,.022,.039,l*.87,trim)
        body.box(s*w,y-.164,end+.21,.026,.045,.18,dark)
      } else if(kind!=='city') body.box(s*w,y-.159,ax-r-.15,.024,.032,.145,steel)
      doors[s]=attachDoor(doors.parent,s,panel,window,w,hinge,paint,windows)
    }
  }
  for(const s of sides) {
    const ht=y-(s<0?(front+l)*.11:.024)
    body.box(0,(low+ht)/2,s*(l-.096),w*1.895,ht-low-.04,.119,color)
    body.box(0,low+.069,s*(l-.072),w*1.91,.12,.113,rear?trim:dark)
    body.box(0,s<0?.395:.5,s*(l-.026),.498,.137,.016,dark)
  }
  body.box(0,y-.23,-l+.034,w*.752,.154,.03,dark)
  for(const v of [-.046,.005,.058]) body.box(0,y-.23+v,-l+.016,w*.682,.012,.009,trim)
  if(!van) body.box(0,y-.12,l-.031,w*1.2,.029,.016,steel)
  else body.box(0,(rise+low)/2,l-.031,.016,rise-low-.047,.01,trim)
  if(kind==='hatch'||kind==='suv') body.box(0,rise-.022,roofEnd+.06,top*2.04,.056,.18,color)
}

function lamps(parent,spec,near,body) {
  const {halfLength:l,halfWidth:w,seatY,variant,kind}=spec
  const y=seatY+.126,van=kind==='van',x=(w-.095)*.69
  const lights=new Batch(),reverse=new Batch(),brakes=new Batch(),flash={}
  for(const side of sides) {
    const s=side*x
    const indicator=new Batch()
    const h=variant?.066:.103,dy=van?.27:.09
    body.box(s,y,-l+.029,.386,h+.055,.039,dark)
    lights.box(s,y,-l+.014,.31,h,.02,0xe6f2fb)
    lights.box(s+side*.125,y+.033,-l+.014,.041,.077,.019,0xffffff)
    body.box(s,y+dy,l-.027,.358,van?.64:.139,.022,0x8c111b)
    brakes.box(s,y+dy,l-.012,.258,variant?.051:.093,.016,0xff3023)
    if(!near) continue
    if(van) brakes.box(s+side*.116,y+dy,l-.012,.054,.593,.015,0xff3023)
    reverse.box(s-side*.158,y+dy,l-.009,.056,.064,.014,0xffffff)
    for(const end of sides) indicator.box(s+side*.148,y+(end>0?dy:0),end*(l-.011),.046,.078,.018,0xffa51e)
    flash[side]=indicator.flush(parent,false,lit)
    flash[side].name=side===-1?'Blinker links':'Blinker rechts'
    flash[side].visible=false
  }
  lights.flush(parent,false,lit).name='Scheinwerfer'
  const red=brakes.flush(parent,false,lit)
  red.name='Bremsleuchten'
  const white=reverse.flush(parent,false,lit)
  if(white) white.name='Rückfahrleuchten'
  return (car,time)=>{
    red.visible=car.braking
    if(!near) return
    white.visible=car.speed<-.04
    for(const side of sides) flash[side].visible=car.indicator===side && time%.78<.4
  }
}

function model(root,spec,near,asset) {
  const group=new T.Group(),frame=new T.Group()
  root.add(group)
  const detail=near?detailedCar(group,spec,asset):distantCar(group,spec,asset)
  if(detail) return detail
  group.add(frame)
  const body=new Batch(),pane=near?new Batch():body,doors={parent:frame},wheels=[]
  shell(spec,body,pane,doors,near)
  const signals=lamps(frame,spec,near,body)
  if(near) {
    seats(body,spec)
    plates(frame,spec)
    pane.flush(frame,false,windows).name='Verglasung'
  }
  for(const side of sides) for(const end of sides) {
    const x=side*spec.halfTrack,y=spec.tyreRadius,z=end*spec.wheelbase/2
    if(!near) {
      body.shape(cylinder,x,y,z,.206,2*y,2*y,tyre)
      body.shape(cylinder,x+side*.097,y,z,.026,1.23*y,1.23*y,steel)
      continue
    }
    const mesh=roadWheel(spec.variant).clone(),pivot=new T.Group()
    pivot.name=(end<0?'Front':'Rear')+(side===-1?'Left':'Right')
    pivot.position.set(x,y,z)
    pivot.scale.set(side,y/.313,y/.313)
    pivot.add(mesh)
    group.add(pivot)
    wheels.push({pivot,mesh,front:end<0})
  }
  body.flush(frame,true,paint).name=spec.label
  return {group,draw(car,time) {
    signals(car,time)
    frame.rotation.set(car.bodyPitch,0,car.bodyRoll)
    if(!near) return
    for(const s of sides) doors[s].rotation.y=s===car.doorSide?car.doorAngle*s:0
    for(const {pivot,mesh,front} of wheels) {
      pivot.position.y=wheelHeight(car,pivot.position,spec.tyreRadius)
      pivot.rotation.y=front?car.steer:0
      const i=(front?0:2)+(pivot.position.x>0?1:0)
      pivot.rotation.z=(i%2?1:-1)*(car.damage?.wheelDamage?.[i]??0)*.12
      mesh.rotation.x=car.wheelRoll?.[i]??car.roll
    }
  }}
}

export function trafficModels(parent,fleet,asset) {
  const models=fleet.map(car=>{
    const root=new T.Group()
    root.name=car.spec.label+' · TG '+car.spec.plate
    root.visible=false
    parent.add(root)
    return {car,root}
  })
  const {carModel,medium,view,margin}=TRAFFIC_DETAIL
  return (position,time)=>{
    let moving=false
    for(const entry of models) {
      const {root,car}=entry
      const distance=position.distanceToSquared(car.position)
      root.visible=distance<view*view
      if(!root.visible) continue
      moving ||= car.ai || !!car.speed || !!car.collisionTime || !!car.settling
      const full=distance<((car.damage?medium:carModel)+(entry.high?.group.visible?margin:0))**2
      const current=full?(entry.high??=model(root,car.spec,true,asset)):(entry.low??=model(root,car.spec,false,asset))
      if(entry.high) entry.high.group.visible=full
      if(entry.low) entry.low.group.visible=!full
      root.position.set(car.position.x+(car.rollover?.offsetX??0),car.contact,car.position.z+(car.rollover?.offsetZ??0))
      root.rotation.set(car.pitch,car.yaw,car.bank,'YXZ')
      current.draw(car,time,distance)
    }
    return moving
  }
}
