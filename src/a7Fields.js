import { Color, ConeGeometry, CylinderGeometry, IcosahedronGeometry, OctahedronGeometry } from 'three'
import { project,rotation } from './area.js'
import { A7 } from './config.js'
import { randomSequence } from './geometry.js'
import { fieldHeight,roadDistance } from './a7Landscape.js'
import { besidePath,drawLandmarks,landClass,prepareLand } from './a7Land.js'
import scenery from './a7Scenery.json' with { type:'json' }

const groundColors={
  G:0x7d9a4b,M:0x97a857,D:0x658849,E:0x9d8056,S:0xbba65a,H:0x536e41,
  F:0x4f683c,W:0x527d85,P:0xab9e7a,R:0x648256,N:0x93954c,O:0x88a04e
}
const grass=Object.fromEntries(Object.entries(groundColors).map(([id,color])=>[id,new Color(color)]))
const leaves=[0x577c40,0x719544,0x60843e,0x5d8239,0x7b983d,0x508241]
const wood=[0x426639,0x527037,0x416539,0x5c7d3c,0x4d7739,0x3d6934]
const plaster=[0xe4dcd0,0xd4c6ae,0xc4bfad,0xe9e3d6,0xcda887]
const roof=[0x975e49,0x825541,0x59616a,0x87614f]
const hash=(x,z)=>(Math.imul(x,73856093)^Math.imul(z,19349663))>>>0
const key=(i,j)=>i*65536+j
const fields=new Map()

// Die Lage der Einzelobjekte wird einmalig indiziert. Die eigentliche
// Geometrie gehört dem Feld und wird mit dem Feld wieder freigegeben.
function* index(size) {
  let count=0
  for(const kind of ['trees','woods','buildings']) for(const item of scenery[kind]) {
    const [x,z]=project(item),id=key(Math.floor(x/size),Math.floor(z/size))
    if(!fields.has(id)) fields.set(id,[])
    fields.get(id).push({x,z,item,kind})
    if(++count%512===0) yield
  }
  yield
  while(!prepareLand(size)) yield
}

// Vor dem ersten Feld nach prepareLandscape schrittweise abarbeiten.
// Beim Direkteinstieg kann drawField einen begonnenen Aufbau abschliessen.
let job,ready=false
export function prepareFields(size=A7.field) {
  if(!ready) {
    job??=index(size)
    ready=job.next().done
  }
  return ready
}

const crown=new IcosahedronGeometry(1)
const fir=new ConeGeometry(1,1,6,1,true).toNonIndexed()
const trunk=new CylinderGeometry(.65,1,1,4,1,true).toNonIndexed()
const sapling=new OctahedronGeometry(1)
// Ikosaeder und Oktaeder haben pro Dreiecksfläche eine gemeinsame
// Normale. Einmal je Fläche mit der inversen Skalierung drehen. Der
// Stamm und die Fichten behalten ihre geglätteten Einzelnormalen.
const tint=new Color()
function canopy(batch,g,x,y,z,w,h,d,color,angle,tilt=0) {
  const p=g.attributes.position.array,n=g.attributes.normal.array
  const c=Math.cos(angle),s=Math.sin(angle),u=Math.cos(tilt),v=Math.sin(tilt)
  const {r,g:green,b}=tint.setHex(color)
  for(let i=0;i<p.length;i+=9) {
    const a=n[i]/w,bn=n[i+1]/h,t=n[i+2]/d
    const factor=1/Math.sqrt(a*a+bn*bn+t*t)
    const side=(u*a-v*bn)*factor,l=t*factor
    const nx=c*side+s*l,ny=(v*a+u*bn)*factor,nz=c*l-s*side
    for(let j=i;j<i+9;j+=3) {
      const px=p[j]*w,py=p[j+1]*h,pz=p[j+2]*d,offset=u*px-v*py
      batch.positions.push(x+c*offset+s*pz,y+v*px+u*py,z+c*pz-s*offset)
      batch.normals.push(nx,ny,nz)
      batch.colors.push(r,green,b)
    }
  }
}

function tree(b,x,y,z,forest,seed,near) {
  const rand=randomSequence(seed),pine=forest&&rand()<.26
  const h=forest?12+rand()*11:5.8+rand()*6.4
  const r=h*(pine?.235:forest?.415:.34),a=rand()*Math.PI
  const color=forest?wood[seed%wood.length]:leaves[seed%leaves.length]
  b.shape(trunk,x,y+h*.18,z,.021*h,.44*h,.021*h,0x5a4431,a)
  if(pine) {
    b.shape(fir,x,y+h*.44,z,r,h*.54,r,0x31583f,a)
    b.shape(fir,x,y+h*.63,z,r*.81,h*.52,r*.81,0x386144,a+.28)
    b.shape(fir,x,y+h*.77,z,r*.61,h*.46,r*.61,0x436f4a,a+.4)
  } else {
    canopy(b,crown,x,y+h*.615,z,r,h*.414,r*(.82+rand()*.25),color,a,rand()*.5-.25)
    if(near) {
      // Versetzte Nebenkronen bringen das Licht bis in den Waldrand.
      for(let i=0;i<3;i++) {
        const angle=a+2.1*i,t=i===0?.25:.68
        const u=x+r*t*Math.cos(angle),v=z+r*t*Math.sin(angle)
        const height=h*(i===0?.87:.45+.13*rand())
        canopy(b,i===0?crown:sapling,u,y+height,v,r*.57,h*.235,r*.64,color+(i===0?0x101403:0x060900),angle,.23)
      }
    }
  }
  if(forest&&near) {
    const u=x+Math.cos(a)*2.6,v=z+Math.sin(a)*2.6
    canopy(b,sapling,u,y+1.45,v,3.35,2.65,2.85,0x567337,a)
  }
}

function house(b,x,y,z,[,,w,d,h,angle],seed) {
  const a=angle+rotation,c=Math.cos(a),s=Math.sin(a)
  const at=(u,v)=>[x+c*u-s*v,z+s*u+c*v]
  const outline=[at(-w/2,-d/2),at(w/2,-d/2),at(w/2,d/2),at(-w/2,d/2)]
  if(outline.some(p=>roadDistance(...p)<9)) return
  const heights=outline.map(p=>fieldHeight(...p)??y)
  const base=Math.min(y,...heights)-.6
  const top=Math.max(y,...heights)+h
  const pitch=w*d<1150&&h>=4?Math.min(h*.36,d*.29):0
  const shed=w*d>220&&h<10
  const wall=plaster[seed%plaster.length],cap=pitch?roof[seed%roof.length]:0x70767a
  const eave=top-pitch
  b.box(x,(base+eave)/2,z,w,eave-base,d,wall,-a)
  b.box(x,Math.min(...heights)+.28,z,w+.2,1.02,d+.2,0xaaa192,-a)
  if(pitch) {
    const vertices=outline.map(([u,v])=>[u,eave,v])
    for(const t of [-w/2,w/2]) {
      const [u,v]=at(t,0)
      vertices.push([u,top,v])
    }
    b.triangles(vertices,[0,4,1,4,5,1,3,2,4,4,2,5],cap)
    b.triangles(vertices,[0,3,4,1,5,2],wall)
    b.box(x,top,z,w+.35,.21,.28,cap,-a)
    for(const side of [-1,1]) {
      const [u,v]=at(0,side*(d/2+.12))
      b.box(u,eave,v,w+.66,.31,.55,0x715347,-a)
    }
    if(!shed) {
      const [u,v]=at(w*.26,d*.11)
      b.box(u,top-.42,v,.77,2.65,.8,0xb39d81,-a)
      b.box(u,top+.9,v,.94,.16,.96,0x585452,-a)
    }
  } else {
    b.box(x,top,z,w+.3,.3,d+.3,cap,-a)
    if(w>12) for(const f of [-.22,.16]) {
      const [u,v]=at(f*w,0)
      b.box(u,top+.45,v,w*.19,.6,d*.32,0x9c9f9d,-a)
    }
  }
  if(shed) for(const side of [-1,1]) {
    const [u,v]=at(0,side*(d/2+.05))
    b.box(u,eave-1,v,w+.16,1.8,.18,0x7b543b,-a)
    const [p,q]=at(w*.5*side,0)
    b.box(p,eave-2.12,q,.21,4.14,Math.min(4.8,d*.62),0x544d42,-a)
  }
  const count=Math.min(8,Math.floor(w/3.4)),floors=Math.min(3,Math.max(1,Math.floor((h-pitch)/2.9)))
  for(const side of [-1,1]) for(let i=0;i<count;i++) {
    const [u,v]=at(w*((i+.5)/count-.5),side*(d/2+.2))
    const angle=-a+(side<0?Math.PI:0)
    for(let j=0;j<(shed?1:floors);j++) {
      const y=eave-1.55-j*2.9
      if(!shed&&pitch)
        b.face(u-side*s*.075,y,v+side*c*.075,2.54,1.48,seed%2?0x506454:0x865547,angle)
      b.face(u-side*s*.12,y,v+side*c*.12,1.63,1.48,0xe4dfca,angle)
      b.face(u-side*s*.15,y,v+side*c*.15,1.36,1.26,0x435863,angle)
    }
  }
}

// Niedriger Bewuchs im Einschnitt und im lichten Wald. Der Saum
// hat keine Kollisionskörper und hält auch den Pannenstreifen frei.
const blade=[0,1,2,2,1,0]
const hay=new CylinderGeometry(.76,.76,1.36,8).toNonIndexed().rotateZ(Math.PI/2)
function bank(b,x,y,z,seed,kind,dist,ground,size) {
  const bale=kind==='S'&&dist>25&&seed%35===0
  if(kind==='W'||dist<3||dist>27&&kind!=='O'&&kind!=='N'&&!bale) return
  if(besidePath(x,z,size,1.65)) return
  const rand=randomSequence(seed),a=rand()*Math.PI
  if(bale) {
    b.shape(hay,x,y+.62,z,1,1,1,0xc1a264,a)
    b.shape(hay,x,y+.62,z,1.02,.78,.78,0xb99551,a)
  } else if((kind==='O'||kind==='N')&&dist>9) {
    const h=kind==='O'?4.5:2.95
    b.shape(trunk,x,y+h*.15,z,.14,h*.45,.14,0x644c30,a)
    canopy(b,crown,x,y+h*.59,z,h*.46,h*.43,h*.47,leaves[seed%6],a,.17)
  } else if(dist>7&&dist<27&&(seed%5===0||kind==='F'||kind==='H')) {
    const h=kind==='F'||kind==='H'?2+rand()*2.7:1+rand()*1.4
    canopy(b,crown,x,y+h*.29,z,h*1.15,h*.86,h,wood[seed%6],a)
    canopy(b,sapling,x-h*.76,y+h*.16,z-h*.52,h*.92,h*.65,h*.86,leaves[(seed+1)%6],a+.3)
  } else if(dist>=3&&dist<18) {
    const h=.23+rand()*.36
    for(let i=0;i<7;i++) {
      const u=x+(rand()-.5)*1.5,v=z+(rand()-.5)*1.5
      const base=ground(u,v),dx=.092*Math.sin(a+i),dz=.092*Math.cos(a+i)
      b.triangles([[u-dx,base-.09,v-dz],[u+dx,base-.09,v+dz],[u+dz*2.1,base+h*(.78+.49*rand()),v-dx*2.1]],
        blade,i===0?0xd7ca73:i%2?0xa6b959:0x829a43)
    }
  }
}

// Pro Stützpunkt dieselbe Farbe und Normale auf beiden Seiten der
// Feldgrenze. Die Höhen eines 128-m-Feldes stehen nur während des
// synchronen Aufbaus im Arbeitsraster. Die Dreiecksdiagonale bleibt
// für den Boden, den Bewuchs und die Gewässer identisch.
const step=8
let heights=new Float64Array(0),ids=new Int32Array(0)

function drawGrid(batch,left,top,n) {
  const stride=n+1,count=stride*stride
  if(count>heights.length) {
    heights=new Float64Array(count)
    ids=new Int32Array(count)
  }
  ids.fill(-1)
  for(let j=0;j<=n;j++) for(let i=0;i<=n;i++) {
    heights[j*stride+i]=fieldHeight(left+i*step,top+j*step)??NaN
  }

  // Die äusseren Differenzen verwenden den ersten Nachbarpunkt des
  // angrenzenden Feldes. Bei fehlender Abdeckung die Höhe fortsetzen.
  function sample(i,j,k,h) {
    if(i<0||j<0||i>n||j>n) return fieldHeight(left+i*step,top+j*step)??h
    return Number.isFinite(heights[k])?heights[k]:h
  }
  const indexed=batch.indexGround&&!batch.positions.length
  const indices=indexed?new Uint16Array(6*n*n):null
  let next=0
  function vertex(i,j,k) {
    if(indexed&&ids[k]>=0) return ids[k]
    const x=left+i*step,z=top+j*step,h=heights[k]
    const dx=sample(i-1,j,k-1,h)-sample(i+1,j,k+1,h)
    const dz=sample(i,j-1,k-stride,h)-sample(i,j+1,k+stride,h)
    const scale=1/Math.sqrt(dx*dx+dz*dz+4*step*step)
    const d=roadDistance(x,z)
    const {r,g,b}=grass[d<5?'M':d<10?'G':landClass(x,z)]
    const factor=.94+(hash(x/step,z/step)%13)*.01
    batch.positions.push(x,h,z)
    batch.normals.push(dx*scale,2*step*scale,dz*scale)
    batch.colors.push(r*factor,g*factor,b*factor)
    return ids[k]=batch.positions.length/3-1
  }
  for(let j=0;j<n;j++) for(let i=0;i<n;i++) {
    const k=j*stride+i
    if(!Number.isFinite(heights[k]+heights[k+1]+heights[k+stride]+heights[k+stride+1])) continue
    const a=vertex(i,j,k),c=vertex(i,j+1,k+stride),b=vertex(i+1,j,k+1)
    if(indexed) {
      const d=vertex(i+1,j+1,k+stride+1)
      indices[next++]=a; indices[next++]=c; indices[next++]=b
      indices[next++]=c; indices[next++]=d; indices[next++]=b
    } else {
      // Unindizierte Standard-Batches erhalten die gleiche Dreiecksfolge.
      vertex(i,j+1,k+stride)
      vertex(i+1,j+1,k+stride+1)
      vertex(i+1,j,k+1)
    }
  }
  if(indexed) {
    batch.groundIndices=indices.subarray(0,next)
    batch.groundVertices=batch.positions.length/3
  }
}

export function drawField(batch,left,top,size) {
  // Über dem städtischen Teil der Girsbergröhren gilt das Stadtgelände.
  // Ein zusätzliches Geländenetz würde die alte Tunnelsohle schneiden.
  if(Math.hypot(Math.abs(left+size/2)+size/2,Math.abs(top+size/2)+size/2)<A7.cityLimit) return
  while(!ready) prepareFields(size)
  const n=size/step,stride=n+1
  drawGrid(batch,left,top,n)
  const ground=(x,z)=>{
    const u=Math.max(0,Math.min(n,(x-left)/step)),v=Math.max(0,Math.min(n,(z-top)/step))
    const i=Math.min(Math.floor(u),n-1),j=Math.min(Math.floor(v),n-1)
    const k=j*stride+i,t=u-i,r=v-j
    const a=heights[k],b=heights[k+1],c=heights[k+stride],d=heights[k+stride+1]
    if(!Number.isFinite(a+b+c+d)) return null
    return t+r<=1?a*(1-t-r)+b*t+c*r:d*(t+r-1)+b*(1-r)+c*(1-t)
  }
  for(let j=0;j<n;j++) for(let i=0;i<n;i++) {
    const k=j*stride+i,b=heights[k+1],c=heights[k+stride]
    if(!Number.isFinite(heights[k]+b+c+heights[k+stride+1])) continue
    const x=left+i*step,z=top+j*step,seed=hash(x/step,z/step)
    bank(batch,x+4,(b+c)/2,z+4,seed,landClass(x+4,z+4),roadDistance(x+4,z+4),ground,size)
  }
  drawLandmarks(batch,left,top,size,ground)
  const objects=fields.get(key(left/size,top/size))
  if(!objects) return
  for(const {x,z,item,kind} of objects) {
    const distance=roadDistance(x,z)
    if(distance<9) continue
    const y=ground(x,z)
    if(y===null) continue
    const seed=hash(Math.round(x*10),Math.round(z*10))
    if(kind==='buildings') house(batch,x,y,z,item,seed)
    else tree(batch,x,y,z,kind==='woods',seed,distance<36)
  }
}
