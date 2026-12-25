import { plantInstances } from './foliage.js'
import { fadeSunShadows } from './shadowFade.js'
import * as T from 'three'
import { randomSequence } from './geometry.js'
import { elevation } from './landmarks.js'
import { board } from './bahnhofFacades.js'

const iron=0x414a4b,silver=0xbdbfb7

// Schablonenschrift. Jede Kontur ist ein tatsächlicher Durchbruch.
// Die offenen Stege halten auch die Innenflächen von 9, 4, A und D.
const letters={
  '1':[[.42,0],[.56,0],[.56,1],[.42,1]],
  '9':[[.22,0],[.68,.44],[.82,.7],[.72,.84],[.5,.91],[.25,.82],[.2,.69],[.31,.55],[.54,.5],[.51,.4],[.15,.51],[.05,.69],[.12,.87],[.33,1],[.69,1],[.91,.88],[.98,.7],[.88,.48],[.4,0]],
  '4':[[.62,0],[.76,0],[.76,1],[.64,1],[.02,.43],[.02,.35],[.49,.35],[.49,.43],[.19,.43],[.62,.81]],
  '7':[[.15,0],[.31,0],[.98,.91],[.98,1],[.02,1],[.02,.91],[.81,.91]],
  S:[[0,.15],[.22,0],[.78,0],[1,.15],[1,.44],[.17,.71],[.17,.82],[.8,.82],[.88,.72],[1,.83],[.8,1],[.17,1],[0,.86],[0,.59],[.82,.32],[.82,.17],[.23,.17],[.13,.27]],
  T:[[.42,0],[.58,0],[.58,.84],[1,.84],[1,1],[0,1],[0,.84],[.42,.84]],
  A:[[0,0],[.19,0],[.5,.78],[.67,.35],[.4,.35],[.35,.21],[.73,.21],[.82,0],[1,0],[.59,1],[.41,1]],
  D:[[0,0],[.7,0],[1,.24],[1,.78],[.7,1],[0,1],[0,.56],[.17,.56],[.17,.84],[.59,.84],[.82,.69],[.82,.3],[.58,.16],[.17,.16],[.17,.42],[0,.42]]
}

function panels(f) {
  for(const [a,b,text] of [[-3,-1.5,'19'],[-1.47,.54,'47S'],[.57,3,'TADT']]) {
    const outline=[[a,.24],[b,.24],[b,3.16],[a,3.16]]
    const holes=[...text].map((ch,i)=>{
      const digit=ch<='9',x=digit?a+.18+i*.69:ch==='S'?.2:.74+i*.5
      return letters[ch].map(([u,v])=>[x+u*(digit?.57:.245),(digit?1.64:1.31)+v*(digit?1.32:.32)])
    })
    const vector=p=>p.map(([x,y])=>new T.Vector2(x,y))
    const indices=T.ShapeUtils.triangulateShape(vector(outline),holes.map(vector)).flat()
    const vertices=[outline,...holes].flat()
    for(const side of [-1,1]) f.surface(vertices.map(([x,y])=>[-x,.061*side,y]),indices,0xd6d5ca,side<0)
    for(const edge of [outline,...holes]) for(let i=0;i<edge.length;i++) {
      const [x,y]=edge[i],[u,h]=edge[(i+1)%edge.length]
      const face=[[-x,-.061,y],[-u,-.061,h],[-u,.061,h],[-x,.061,y]]
      for(const reverse of [true,false]) f.surface(face,[0,1,2,0,2,3],0x73756f,reverse)
    }
  }
}

function instances(parent,name,geometry,count,place) {
  const mesh=new T.InstancedMesh(geometry,new T.MeshLambertMaterial(),count)
  mesh.material.onBeforeCompile=fadeSunShadows
  const pose=new T.Object3D(),color=new T.Color()
  for(let i=0;i<count;i++) {
    mesh.setColorAt(i,color.set(place(pose,i)))
    pose.updateMatrix()
    mesh.setMatrixAt(i,pose.matrix)
  }
  mesh.name=name
  mesh.computeBoundingSphere()
  mesh.receiveShadow=mesh.castShadow=true
  parent.add(mesh)
}

export function sculpture({ring,point},owner,add) {
  const {s,v,at}=ring,centre=point(s,v)
  const e=elevation(centre,point(s-.86,v-.51))
  const circle=r=>Array.from({length:64},(_,i)=>at(i*Math.PI/32,r))
  const cell=owner(...centre)
  const label=board(e,-2.84,.014,2.28,.148,1.62,'STADT BAHNHOF')
  Object.assign(label.labels[0],{vertical:true,decal:true,paint(c){
    c.fillStyle='#272b2a'
    c.font='bold 79px Arial'
    c.fillText('STADT  BAHNHOF',5,79,500)
  }})
  cell.signs.push(label)
  add(centre,(b,lod)=>{
    b.prism(circle(7.47),-.03,.088,iron,0xa8a59c)
    const bed=b.positions.length
    b.prism(circle(6.74),.08,.22,0x86857d,0x667942)
    b.hedgeFrom(bed)
    panels(e.draw(b))
    for(let i=0;i<(lod===2?38:78);i++) {
      const [x,z]=at(i*2.4,6.02*Math.sqrt((i*.618)%1))
      b.plant(x,.34,z,.64+lod*.14,.23+.11*Math.cos(i),.61+lod*.14,i%2?0x617b35:0x809342,0,'cover')
    }
  },[{p:circle(7.46),top:.22},{p:e.rect(0,0,6,.14),top:3.16}])
  cell.details??=[]
  cell.details.push((parent,lod)=>{
    if(lod===2) return
    const random=randomSequence(1947)
    plantInstances(parent,'Ziergras','grass',lod,lod?202:402,(pose,i)=>{
      const [x,z]=at(i*2.4,6.44*Math.sqrt(random())),h=.36+random()*.57
      pose.position.set(x,.23+h/2,z)
      pose.scale.set(.208+lod*.08,h*.5,.208+lod*.08)
      pose.rotation.set(.22*Math.sin(i),i,.23*Math.cos(i*2))
      return [0x849d4a,0xacc05d,0x516829,0x6a8735][i%4]
    })
    const bloom=randomSequence(74)
    plantInstances(parent,'Helle Blüten','perennial',lod,lod?80:245,(pose,i)=>{
      const [x,z]=at(i*2.4,6.32*Math.sqrt(bloom()))
      pose.position.set(x,.55+bloom()*.14,z)
      pose.rotation.y=i
      pose.scale.set(.067,pose.position.y-.22,.067)
      return i%3?0xfff9db:0xe3dc96
    })
  })
}

// Ein gemeinsamer Satz von Stäben und Rädern je 64-m-Abschnitt.
// Gleise, Kontakte, Velorahmen und Bügel teilen sich das Einheitsprofil.
export function fittings(owner) {
  const cells=new Map()
  function bucket(p) {
    const cell=owner(...p)
    if(!cells.has(cell)) cells.set(cell,{bars:[],wheels:[]})
    return cells.get(cell)
  }
  function bar([x,z],y,[u,v],h,width,color,maxLod=1,depth=width) {
    const p=[(x+u)/2,(z+v)/2]
    bucket(p).bars.push({p,y:(y+h)/2,dx:u-x,dz:v-z,dy:h-y,width,depth,color,maxLod})
  }
  function bicycles(e,count) {
    for(let i=0;i<count;i++) {
      const u=i*.81
      const pt=d=>e.point(u,d)
      const rod=(v,y,d,h,c=iron,w=.038)=>bar(pt(v),y,pt(d),h,w,c,0)
      for(const d of [-.39,.39]) bar(pt(d),0,pt(d),.81,.054,silver)
      bar(pt(-.39),.81,pt(.39),.81,.054,silver)
      if(i%6===4) continue
      const col=[0xb54436,iron,0x417f9a,0xe6d6ab,0x778c74][i%5]
      const o=i%2?.19:-.04
      for(const d of [o-.54,o+.54]) {
        const p=pt(d),q=pt(d+1)
        bucket(p).wheels.push({p,yaw:Math.atan2(q[0]-p[0],q[1]-p[1])+Math.PI/2})
      }
      rod(o-.54,.34,o,.32,col)
      rod(o-.54,.34,o-.14,.78,col)
      rod(o-.14,.78,o+.35,.77,col)
      rod(o,.32,o-.16,.94,col)
      rod(o,.32,o+.35,.77,col)
      rod(o+.54,.34,o+.28,1.09,silver)
      rod(o-.28,.94,o-.04,.94,iron,.09)
      bar(e.point(u-.25,o+.28),1.09,e.point(u+.25,o+.28),1.09,.05,iron,0)
    }
  }
  function finish() {
    for(const [cell,{bars,wheels}] of cells) {
      cell.details??=[]
      cell.details.push((parent,lod)=>{
        const parts=bars.filter(b=>b.maxLod>=lod)
        if(parts.length) instances(parent,'Gleis- und Platzdetails',new T.BoxGeometry(),parts.length,(pose,i)=>{
          const {p,y,dx,dz,dy,width,depth,color}=parts[i]
          pose.position.set(p[0],y,p[1])
          pose.rotation.set(0,-Math.atan2(dz,dx),Math.atan2(dy,Math.hypot(dx,dz)),'YXZ')
          pose.scale.set(Math.hypot(dx,dz,dy),depth,width)
          return color
        })
        if(!lod&&wheels.length) instances(parent,'Veloräder',new T.TorusGeometry(.326,.029,4,12),wheels.length,(pose,i)=>{
          const {p,yaw}=wheels[i]
          pose.position.set(p[0],.352,p[1])
          pose.rotation.y=yaw
          return 0x282d30
        })
      })
    }
  }
  return {bar,bicycles,finish}
}
