import * as T from 'three'
import { BODY, HEIGHT } from './player.js'
import { fadeSunShadows } from './shadowFade.js'

const black=0x252526, chrome=0xb7b4ab
const white=0xe3e0d9, glass=0x9fc1c9

// Hauskoordinaten in Metern. Die lokale X-Achse eines Blatts zeigt vom
// Band zum Anschlag, die lokale Z-Achse steht senkrecht auf dem Blatt.
function offset({x,y,z,yaw},u,v=0) {
  const c=Math.cos(yaw),s=Math.sin(yaw)
  return {x:x+u*c+v*s,y,z:z-u*s+v*c,yaw}
}
function section(frame,u,v,width,depth) {
  const w=width/2,d=depth/2
  return [[-w,-d],[w,-d],[w,d],[-w,d]].map(([a,b])=>{
    const {x,z}=offset(frame,u+a,v+b)
    return [x,z]
  })
}

// Instanzen aller Türen teilen einen undurchsichtigen und einen gläsernen
// Zeichenaufruf. Nur bewegte Bauteile erhalten neue Matrizen.
function panels(parent,title,centre,radius) {
  const cube=new T.BoxGeometry()
  const parts=[[],[]],meshes=[]
  const matrix=new T.Matrix4(),color=new T.Color()
  function box(frame,u,h,v,w,b,d,paint) {
    const list=parts[Number(paint===glass)]
    const part={u,h,v,w,b,d,paint,index:list.length}
    list.push(part)
    ;(frame.parts??=[]).push(part)
  }
  function draw(frame,pose=frame,rise=0) {
    const cos=Math.cos(pose.yaw),sin=Math.sin(pose.yaw)
    for(const part of frame.parts) {
      const {h,v,b,d,paint,index}=part
      let {u,w}=part
      if(frame.pocket) {
        const left=u-w/2
        w=Math.max(0,Math.min(w,frame.width*(1-frame.amount)-left))
        u=left+w/2
      }
      // Lamellen des Rolltors verschwinden im Sturzkasten, auch die
      // geschlossene Schlupftür. Kein Überstand im darüberliegenden EG.
      const height=Math.max(0,Math.min(b,(frame.rise??2.31)-h+b/2-rise))
      const dy=rise>0?rise-(b-height)*.5:0
      const mesh=meshes[Number(paint===glass)]
      if(!w || height===0 && rise>0) matrix.makeScale(0,0,0)
      else matrix.set(w*cos,0,d*sin,pose.x+u*cos+v*sin,
        0,rise>0?height:b,0,pose.y+h+dy,
        -w*sin,0,d*cos,pose.z-u*sin+v*cos,0,0,0,1)
      mesh.setMatrixAt(index,matrix)
      mesh.instanceMatrix.needsUpdate=true
    }
  }
  function build() {
    for(const [i,list] of parts.entries()) {
      const material=i ? new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.21})
        : new T.MeshLambertMaterial()
      if(!i) material.onBeforeCompile=fadeSunShadows
      const mesh=new T.InstancedMesh(cube,material,list.length)
      mesh.name=title+(i?' · Türglas':' · Türen und Beschläge')
      mesh.receiveShadow=!i
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.boundingSphere=new T.Sphere(centre,radius)
      for(const {index,paint} of list) mesh.setColorAt(index,color.setHex(paint))
      parent.add(mesh)
      meshes.push(mesh)
    }
  }
  function dispose() {
    for(const mesh of meshes) {
      mesh.removeFromParent()
      mesh.dispose()
      mesh.material.dispose()
    }
    cube.dispose()
  }
  return {box,build,draw,dispose}
}

function handle(box,door) {
  for(const side of [-1,1]) {
    box(door,door.width-.07,1.04,side*.03,.047,.16,.02,black)
    box(door,door.width-.07,1.086,side*.055,.021,.022,.06,chrome)
    box(door,door.width-.126,1.086,side*.084,.132,.021,.02,chrome)
  }
}

function number(box,door,id,side) {
  // Schmale Ziffern auf dem Flurschild, ohne Canvas oder Schriften zu laden.
  const digits=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
  box(door,door.width/2,1.57,side*.029,.186,.126,.014,black)
  for(const [i,n] of [...id].entries()) {
    const x=door.width/2+side*(i-.5)*.071
    for(const l of digits[n]) {
      const row='agd'.indexOf(l)
      if(row>=0) box(door,x,1.57+(1-row)*.04,side*.038,.042,.008,.005,white)
      else box(door,x+side*('bc'.includes(l)?.023:-.023),1.57+('bf'.includes(l)?.02:-.02),side*.038,.008,.04,.005,white)
    }
  }
}

// Verschiebung, Drehung und Kollision benutzen stets dieselbe Pose.
function pose(door,amount) {
  const frame=offset(door,(door.slide||0)*amount)
  frame.yaw+=(door.angle||0)*amount
  return frame
}

function obstructed(door,amount,player) {
  if(!player || player.y>door.y+door.height || player.y+HEIGHT<door.y) return false
  const a=pose(door,amount),dx=player.x-a.x,dz=player.z-a.z
  const width=door.width*(door.pocket?1-amount:1)
  const along=Math.abs(Math.cos(a.yaw)*dx-Math.sin(a.yaw)*dz-width/2)
  const across=Math.abs(Math.sin(a.yaw)*dx+Math.cos(a.yaw)*dz)
  const u=Math.max(0,along-width/2),v=Math.max(0,across-door.depth/2)
  return u*u+v*v<BODY*BODY-1e-7
}

export function houseDoors(parent,add,visible,title,centre,layout,radius=28) {
  const {box,build,draw,dispose}=panels(parent,title,centre,radius)
  const fixed=[],doors=[],release=[]
  function solid(frame,u,v,width,depth,base,top) {
    release.push(add(section(frame,u,v,width,depth),frame.y+top,frame.y+base))
  }
  function leaf(name,frame,width,height,motion) {
    const door={...frame,name,width,height,depth:.045,...motion,amount:0,open:false,bodies:[]}
    doors.push(door)
    return door
  }
  const {gate,slip}=layout({fixed,box,solid,leaf})??{}
  let automatic=false,wait=0
  build()
  for(const frame of fixed) draw(frame)

  function clear(door) {
    for(const remove of door.bodies) remove?.()
    door.bodies.length=0
  }
  function place(door) {
    clear(door)
    const root=pose(door,door.amount)
    const rise=door===slip||door===gate?gate.amount*gate.rise:0
    draw(door,root,rise)
    function body(u,width,base,top) {
      if(base>=top-.0001) return
      door.bodies.push(add(section(root,u,0,width,door.depth),door.y+top,door.y+base,door))
    }
    if(door===gate && slip) {
      // Nur die beiden Friesstücke links und rechts der Schlupftür
      // sperren die ganze Höhe. Über dem Durchgang bleibt der Sturz.
      const a=slip.x-gate.x,b=a+slip.width
      body(a/2,a,rise,gate.height)
      body((b+gate.width)/2,gate.width-b,rise,gate.height)
      body((a+b)/2,b-a,slip.height+rise,gate.height)
    } else {
      const width=door.width*(door.pocket?1-door.amount:1)
      if(width>0) body(width/2,width,rise,door===slip?Math.min(gate.height,door.height+rise):door.height)
    }
  }
  function reset(saved) {
    automatic=false
    wait=0
    for(const [i,door] of doors.entries()) {
      door.open=!!saved?.[i]
      door.amount=Number(door.open)
      door.blocked=false
    }
    for(const door of doors) place(door)
  }
  reset()

  function action(player) {
    if(!player || player.y>10 || player.y< -4) return null
    const fx=-Math.sin(player.yaw),fz=-Math.cos(player.yaw)
    let best=Infinity,chosen
    for(const door of doors) {
      if(Math.abs(door.y-player.y)>1.05 ||
         Math.abs(door.x-player.x)>door.width+1.55 || Math.abs(door.z-player.z)>door.width+1.55) continue
      if(door===slip && (gate.amount>0 || gate.open)) continue
      const moving=door.amount>0 && door.angle
      for(const frame of moving?[door,pose(door,door.amount)]:[door]) {
        const dx=player.x-frame.x,dz=player.z-frame.z
        const u=dx*Math.cos(frame.yaw)-dz*Math.sin(frame.yaw)
        if(slip && door===gate && !gate.open && !gate.amount && u>1.277 && u<2.163) continue
        const edge=Math.min(door.width-.09,Math.max(.09,u))
        const point=offset(frame,edge)
        const x=point.x-player.x,z=point.z-player.z,d=Math.hypot(x,z)
        if(d>1.48) continue
        const facing=(x*fx+z*fz)/(d||1)
        if(facing<-.23 && d>.48) continue
        const score=d+(1-facing)*.55+Math.abs(u-edge)*.28
        point.y+=1.10
        if(score>=best || !visible(player,point,door)) continue
        best=score
        chosen=door
      }
    }
    if(!chosen) return null
    return {
      label:chosen.blocked?(chosen.slide?'Durchgang freigeben':'Schwenkbereich freigeben'):
        chosen.name+(chosen.open?' schliessen':' öffnen'),
      run() {
        chosen.open=!chosen.open
        if(chosen.partner) chosen.partner.open=chosen.open
        if(chosen===gate) {
          if(gate.open && slip) slip.open=false
          automatic=false
          wait=0
        }
      }
    }
  }

  function automaticGate(dt,player,vehicles) {
    // Längs- und Querabstand jedes Fahrzeugs in der Ebene des Tors.
    const mid=offset(gate,gate.width/2)
    const along=Math.cos(gate.yaw),across=Math.sin(gate.yaw)
    function near(v,edge,front,back) {
      const dx=v.x-mid.x,dz=v.z-mid.z
      const u=dx*along-dz*across,w=dx*across+dz*along
      return Math.abs(u)<gate.width*.5+edge && w<front && w> -back
    }
    const approach=vehicles.some(v=>{
      if(gate.approach) return gate.approach(v)
      if(v.y>-.65 || v.y< -4) return false
      const c=Math.abs(Math.cos(v.yaw-gate.yaw)),s=Math.abs(Math.sin(v.yaw-gate.yaw))
      const dx=(c*v.width+s*v.length)*.5,dz=(s*v.width+c*v.length)*.5
      return near(v,dx+.35,dz+5,dz+10)
    })
    const inGate=player && Math.abs(player.y-gate.y)<1.3 && near(player,BODY,BODY+.39,BODY+.39)
    if(approach) {
      if(!gate.open) automatic=true
      if(slip) slip.open=false
      gate.open=true
      wait=3
    } else if(automatic) {
      if(inGate) wait=3
      else wait-=dt
      if(wait<=0) {
        gate.open=false
        automatic=false
      }
    }
    return {inGate,approach}
  }

  function update(dt,player,vehicles=[]) {
    const {inGate,approach}=gate?automaticGate(dt,player,vehicles):{}
    let changed=false
    for(const door of doors) {
      const goal=Number(door.open)
      door.blocked=false
      if(door.amount===goal) continue
      if(door===gate && (slip?.amount>0 || !gate.open && inGate)) continue
      const before=door.amount,duration=door===gate?1.28:(door.slide ? .67 : .48)
      const travel=dt/duration
      const target=goal?Math.min(1,before+travel):Math.max(0,before-travel)
      // Auch bei einem langen Bild nie mit dem Türblatt durch die
      // stehende Figur schwenken. Nach Freigabe selbständig fortsetzen.
      const steps=Math.ceil(Math.abs(target-before)*door.width/.025)
      for(let k=1;k<=steps;k++) {
        const next=k===steps?target:before+(target-before)*k/steps
        if(door!==gate && (obstructed(door,next,player) ||
          door.partner && obstructed(door.partner,next,player))) { door.blocked=true;break }
        door.amount=next
      }
      if(before!==door.amount) {
        place(door)
        if(door===gate && slip) place(slip)
        changed=true
      }
    }
    return changed || automatic && !approach
  }

  return {action,update,reset,
    save:()=>doors.map(d=>d.open && !(d===gate && automatic)),
    dispose() {
      for(const door of doors) clear(door)
      for(const remove of release) remove?.()
      release.length=0
      dispose()
    }
  }
}

export {offset,handle,number,glass}
