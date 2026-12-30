import { CylinderGeometry, DoubleSide, Float32BufferAttribute, MeshPhongMaterial } from 'three'
import { Batch } from './geometry.js'
import { fadeSunShadows } from './shadowFade.js'

const steel=0x506471,alu=0xb7c2c5,edge=0x57949c,iron=0x2f3c46
const wood=[0xc88a4c,0xb87542,0xc08045,0xd18e53,0xac6537]
const tube=new CylinderGeometry(1,1,1,6,1,true).rotateZ(-Math.PI/2).toNonIndexed()
const girder=new CylinderGeometry(1,1,1,8).rotateZ(-Math.PI/2).toNonIndexed()
export const seats=[47,52,58,63]
export const seatSide=s=>s<55?-1:1
const platformPosts=[43,45,47,49,50,52,54,56,58,60,61,63,65,67]

export function registerShelter(solid) {
  // Das hohe Fachwerk sitzt nur über der Mittelachse. Zwischen den
  // Windschutzgruppen bleibt insbesondere der Durchgang bei der Uhr frei.
  solid(55,0,24.2,3.94,3.31,3.01)
  solid(55,0,24.24,1.05,3.643,3.31)
  solid(55,0,.194,1.116,3.05,2.475)
  for(const s of platformPosts) solid(s,0,.126,.126,3.04)
  for(const s of seats) {
    solid(s,0,4,.064,2.834)
    solid(s,seatSide(s)*.32,2.68,.512,1.082)
  }
}

// Die Glasflächen teilen sich einen Zeichenaufruf. Wie bei den Stahlteilen
// passt placeDetails die Eckpunkte ans Gefälle an, auch zwischen zwei Feldern.
export function shelterGlass(parent,lod,e) {
  const b=new Batch(),f=e.draw(b),rgba=[]
  function pane(points,color,alpha) {
    const start=b.colors.length
    f.surface(points,[0,1,2,0,2,3],color)
    for(let i=start;i<b.colors.length;i+=3) rgba.push(b.colors[i],b.colors[i+1],b.colors[i+2],alpha)
  }
  const step=lod===2?24:2
  for(let s=43;s<67;s+=step) {
    const a=s+.009,c=s+step-.009
    pane([[a,-1.96,3.249],[c,-1.96,3.249],[c,1.96,3.249],[a,1.96,3.249]],0x82c4da,.39)
  }
  for(const s of seats) for(const mid of lod===2?[s]:[s-1,s+1]) {
    const half=lod===2?1.94:.94,a=mid-half,c=mid+half
    function panel(bottom,top,band=false) {
      pane([[a,0,bottom],[c,0,bottom],[c,0,top],[a,0,top]],
        band?0xd6ebed:0x92c4d0,band?.79:.23)
    }
    let y=.315
    // Bedruckte Streifen ersetzen das Klarglas an gleicher Stelle.
    if(lod<2) for(const h of [.79,1.27,1.74,2.21]) {
      panel(y,h-.037)
      panel(h-.037,h+.037,true)
      y=h+.037
    }
    panel(y,2.812)
  }
  const material=new MeshPhongMaterial({vertexColors:true,side:DoubleSide,
    transparent:true,depthWrite:false,specular:0x71929e,shininess:54})
  material.forceSinglePass=true
  material.onBeforeCompile=fadeSunShadows
  const mesh=b.flush(parent,false,material)
  mesh.geometry.setAttribute('color',new Float32BufferAttribute(rgba,4))
  mesh.name='Glas der Wartehalle'
}

// Blender-Entwurf in lokalen Metern. Rundstäbe liegen zusammen mit den
// Profilen im statischen Abschnitt, ohne Einzelobjekte für die Diagonalen.
export function drawShelter(b,lod,e) {
  const f=e.draw(b)
  function rod(s,d,h,u,v,y,r,color=steel,shape=tube) {
    const [x,z]=e.point(s,d),[a,c]=e.point(u,v)
    const run=Math.hypot(a-x,c-z)
    b.shape(shape,(x+a)/2,(h+y)/2,(z+c)/2,Math.hypot(run,y-h),r,r,color,
      -Math.atan2(c-z,a-x),Math.atan2(y-h,run))
  }

  f.box(55,0,3.107,24.19,.275,.132,steel)
  for(const side of [-1,1]) {
    const d=side*.468
    f.box(55,side*1.909,3.205,24.18,.068,.094,alu)
    rod(42.88,d,3.589,67.12,d,3.589,.054,steel,girder)
    if(lod===2) continue
    rod(42.9,d,3.29,67.1,d,3.29,.032,alu,girder)
    f.box(55,side*1.959,3.246,24,.016,.031,edge)
    f.box(55,side*.44,3.158,24.16,.063,.066,steel)
    const pitch=lod?1:.5
    for(let s=43;s<67;s+=2*pitch) {
      rod(s,d,3.29,s+pitch,d,3.589,.022)
      rod(s+pitch,d,3.589,s+2*pitch,d,3.29,.022)
    }
    if(!lod) for(let s=44;s<67;s+=4) {
      f.box(s,side*.44,3.112,1.72,.077,.036,iron)
      f.box(s,side*.44,3.091,1.61,.061,.013,0xf3f5ed)
    }
  }
  for(let s=43;s<=67;s+=lod===2?4:2) {
    f.box(s,0,3.15,.087,3.93,.097,steel)
    rod(s,-.468,3.589,s,.468,3.589,.027)
    for(const side of [-1,1]) {
      const d=side*.468
      rod(s,d,3.565,s,side*1.86,3.298,lod===2?.039:.023)
      if(lod===2) continue
      f.pole(s,d,3.393,.03,.392,iron)
      f.pole(s,side*1.856,3.248,.046,.129,alu)
    }
    if(!lod) {
      f.box(s,0,3.195,.102,3.9,.018,alu)
      f.box(s,0,3.265,.032,3.928,.026,alu)
    }
  }
  for(const s of platformPosts) {
    f.pole(s,0,1.62,.063,2.92,0xa7b2b7)
    if(lod) continue
    f.pole(s,0,.175,.129,.03,steel)
    f.pole(s,0,.217,.074,.06,alu)
    f.box(s,0,3.036,.252,.267,.044,steel)
  }

  // Das Ziffernnetz sitzt beidseitig knapp vor dem schwarzen Uhrglas.
  f.box(55,0,2.707,.187,1.116,.464,iron)
  if(!lod) {
    f.box(55,0,2.707,.193,1.062,.411,0x0c151f)
    for(const d of [-.36,.36]) f.pole(55,d,2.997,.023,.19,alu)
  }
  for(const s of seats) {
    const dir=seatSide(s)
    for(const u of [s-.973,s+.973]) {
      f.box(u,dir*.306,.353,.183,.412,.387,0xb4b2a9)
      f.box(u,dir*.128,.776,.064,.06,.567,steel)
      if(!lod) f.box(u,dir*.305,.544,.203,.442,.034,steel)
    }
    if(lod===2) {
      f.box(s,dir*.338,.59,2.68,.47,.08,wood[1])
      f.box(s,dir*.17,.9,2.68,.06,.32,wood[2])
      continue
    }
    for(const h of [.315,2.821]) f.box(s,0,h,4,.038,.026,alu)
    if(!lod) for(const u of [s-1,s+1]) for(const side of [-1,1]) {
      f.box(u+side*.938,0,1.567,.012,.018,2.496,edge)
      for(const h of [.425,1.295,2.686]) f.box(u+side*.906,0,h,.109,.064,.064,alu)
    }
    for(let i=0;i<5;i++) f.box(s,dir*(.146+i*.096),.591,2.68,.087,.067,wood[i])
    for(let i=0;i<3;i++) f.box(s,dir*(.186-i*.015),.792+i*.119,2.68,.054,.103,wood[3-i])
  }
}
