import { ConeGeometry, CylinderGeometry, IcosahedronGeometry } from 'three'
import { project,rotation } from './area.js'
import { randomSequence } from './geometry.js'
import { fieldHeight,roadDistance } from './a7Landscape.js'
import scenery from './a7Scenery.json' with { type:'json' }

const pasture=[0x7e9450,0x879952,0x92a459,0x84994c,0x9d9f55,0x809351,0x8b9b52,0xa9a45f]
const leaves=[0x526f42,0x789050,0x597d44,0x658547,0x799541,0x547944]
const wood=[0x425f37,0x56753c,0x4b7340,0x608249,0x5c7641,0x3f653a]
const plaster=[0xe4dcd0,0xd4c6ae,0xc4bfad,0xe9e3d6,0xcda887]
const roof=[0x975e49,0x825541,0x59616a,0x87614f]
const hash=(x,z)=>(Math.imul(x,73856093)^Math.imul(z,19349663))>>>0
const key=(i,j)=>i*65536+j
const fields=new Map()

// Die Lage der Einzelobjekte wird einmalig indiziert. Die eigentliche
// Geometrie gehört dem Feld und wird mit dem Feld wieder freigegeben.
function index(size) {
  for(const kind of ['trees','woods','buildings']) for(const item of scenery[kind]) {
    const [x,z]=project(item),id=key(Math.floor(x/size),Math.floor(z/size))
    if(!fields.has(id)) fields.set(id,[])
    fields.get(id).push({x,z,item,kind})
  }
}

const crown=new IcosahedronGeometry(1)
const fir=new ConeGeometry(1,1,6).toNonIndexed()
const trunk=new CylinderGeometry(.65,1,1,4,1,true).toNonIndexed()
function tree(b,x,y,z,forest,seed) {
  const rand=randomSequence(seed),pine=forest&&rand()<.22
  const h=forest?11+rand()*8:5.8+rand()*5.4
  const r=h*(pine?.24:forest?.39:.34),a=rand()*Math.PI
  const color=forest?wood[seed%wood.length]:leaves[seed%leaves.length]
  b.shape(trunk,x,y+h*.17,z,.026*h,.4*h,.026*h,0x664c37,a)
  if(pine) {
    b.shape(fir,x,y+h*.45,z,r,h*.59,r,0x36583c,a)
    b.shape(fir,x,y+h*.71,z,r*.78,h*.58,r*.78,0x426a49,a+.5)
  } else {
    b.shape(crown,x,y+h*.61,z,r,h*.43,r*(.82+rand()*.25),color,a,rand()*.5-.25)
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
  const pitch=w*d<620&&h>=4?Math.min(h*.36,d*.28):0
  const wall=plaster[seed%plaster.length],cap=pitch?roof[seed%roof.length]:0x70767a
  const eave=top-pitch
  b.box(x,(base+eave)/2,z,w,eave-base,d,wall,-a)
  if(pitch) {
    const vertices=outline.map(([u,v])=>[u,eave,v])
    for(const t of [-w/2,w/2]) {
      const [u,v]=at(t,0)
      vertices.push([u,top,v])
    }
    b.triangles(vertices,[0,4,1,4,5,1,3,2,4,4,2,5],cap)
    b.triangles(vertices,[0,3,4,1,5,2],wall)
  } else b.box(x,top,z,w+.3,.3,d+.3,cap,-a)
  const count=Math.min(8,Math.floor(w/3.4)),floors=Math.min(3,Math.max(1,Math.floor((h-pitch)/2.9)))
  for(const side of [-1,1]) for(let i=0;i<count;i++) {
    const [u,v]=at(w*((i+.5)/count-.5),side*(d/2+.08))
    for(let j=0;j<floors;j++)
      b.face(u,eave-1.36-j*2.9,v,1.54,1.32,0x48585d,-a+(side<0?Math.PI:0))
  }
}

// Weltfestes 8-m-Netz. An einer Feldgrenze werden dieselben Stützpunkte
// wiederverwendet. Farbwechsel und Mähstreifen sind stilisierte Flächen.
const faces=[0,2,1,2,3,1]
export function drawField(batch,left,top,size) {
  if(!fields.size) index(size)
  const step=8,n=size/step,points=[]
  for(let j=0;j<=n;j++) for(let i=0;i<=n;i++) {
    const x=left+i*step,z=top+j*step
    points.push([x,fieldHeight(x,z),z])
  }
  for(let j=0;j<n;j++) for(let i=0;i<n;i++) {
    const k=j*(n+1)+i,a=points[k],b=points[k+1],c=points[k+n+1],d=points[k+n+2]
    if(a[1]===null||b[1]===null||c[1]===null||d[1]===null) continue
    const row=Math.floor(a[2]/88),column=Math.floor((a[0]+row*48)/144)
    const seed=hash(column,row)
    const stripe=Math.floor((seed&8?a[0]:a[2])/step)&1
    const color=Math.abs(a[1]-d[1])>2.6?0x788b4b:pasture[seed%pasture.length]+stripe*0x030302
    batch.triangles([a,b,c,d],faces,color)
  }
  const objects=fields.get(key(left/size,top/size))
  if(!objects) return
  for(const {x,z,item,kind} of objects) {
    if(roadDistance(x,z)<9) continue
    // Fuss und Stamm liegen auf dem gezeichneten Dreieck, auch am Hang.
    const u=(x-left)/step,v=(z-top)/step,i=Math.floor(u),j=Math.floor(v)
    const k=j*(n+1)+i,t=u-i,r=v-j
    const a=points[k][1],b=points[k+1][1],c=points[k+n+1][1],d=points[k+n+2][1]
    if(a===null||b===null||c===null||d===null) continue
    const y=t+r<=1?a*(1-t-r)+b*t+c*r:d*(t+r-1)+b*(1-r)+c*(1-t)
    const seed=hash(Math.round(x*10),Math.round(z*10))
    if(kind==='buildings') house(batch,x,y,z,item,seed)
    else tree(batch,x,y,z,kind==='woods',seed)
  }
}
