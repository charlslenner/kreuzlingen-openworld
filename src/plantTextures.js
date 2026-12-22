import { CanvasTexture, RepeatWrapping, Texture } from 'three'
import { randomSequence } from './geometry.js'

// Vier freigestellte Motive auf einem Atlas. Helligkeitsunterschiede, Blattadern
// und Schatten im Inneren sind eingebacken. Die Farbe kommt von der Instanz.
const tau=2*Math.PI
function texture(size,draw) {
  if(typeof window==='undefined') return new Texture()
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  draw(canvas.getContext('2d'))
  return new CanvasTexture(canvas)
}

function leaf(c,x,y,angle,length,width,value) {
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  for(const side of [-1,1]) {
    const l=Math.round(value*(side<0?.78:1))
    c.fillStyle='rgb('+l+','+l+','+Math.round(l*.91)+')'
    c.beginPath()
    c.moveTo(0,0)
    c.bezierCurveTo(length*.27,width*side,length*.59,width*side,length,0)
    c.fill()
  }
  c.restore()
}

function spray(c,rand,pine) {
  const stroke=(x,y,u,v,width)=>{
    c.lineWidth=width
    c.strokeStyle=pine?'#736453':'#897557'
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(u,v)
    c.stroke()
  }
  for(let j=0;j<16;j++) {
    const a=j*2.4,r=85+Math.sqrt(rand())*128
    const x=256+Math.cos(a)*r,y=249+Math.sin(a)*r*.89
    const u=256+(x-256)*.45+rand()*42-21,v=455+(y-455)*.62
    stroke(256,507,u,v,5)
    stroke(u,v,x,y,2.5)
    for(let k=0;k<(pine?14:8);k++) {
      const t=k/(pine?14:8),p=u+(x-u)*t,q=v+(y-v)*t
      const dir=Math.atan2(y-v,x-u)+(k%2?1:-1)*(.55+rand()*.63)
      const len=27+rand()*32
      stroke(p,q,p+Math.cos(dir)*len,q+Math.sin(dir)*len,1.9)
      const n=pine?15:7
      for(let m=0;m<n;m++) {
        const s=m/n
        leaf(c,p+Math.cos(dir)*len*s,q+Math.sin(dir)*len*s,
          dir+(m%2?1:-1)*(.36+rand()*.97),pine?15+rand()*16:12+rand()*15,
          pine?2.1:5+rand()*6,110+rand()*103+t*35)
      }
    }
  }
}

function meadow(c,rand) {
  for(let j=0;j<31;j++) {
    const x=256+rand()*101-50,y=15+rand()*290
    const lean=rand()*420-210
    c.fillStyle=['#99998a','#e5e5bb','#74746a','#ffffe8'][j%4]
    c.beginPath()
    c.moveTo(x,512)
    c.quadraticCurveTo(x+lean*.19,216,x+lean,y)
    c.quadraticCurveTo(x+lean*.22,226,x+12,512)
    c.fill()
  }
}

function blossom(c,rand) {
  for(let j=0;j<7;j++){
    const a=j*tau/6,x=256+(j?Math.cos(a)*148:0),y=256+(j?Math.sin(a)*141:0)
    const r=j?69+rand()*20:112
    for(let k=0;k<9;k++) leaf(c,x,y,k*tau/9,r,r*.47,198+rand()*57)
    c.fillStyle='#df983e'
    c.beginPath()
    c.arc(x,y,r*.29,0,tau)
    c.fill()
  }
}

let atlas,hedge
export function leafAtlas() {
  return atlas??=texture(1024,c=>{
    const rand=randomSequence(1976)
    for(const [i,draw] of [spray,meadow,blossom,spray].entries()) {
      c.save()
      c.translate(i%2*512,i>1?512:0)
      c.beginPath()
      c.rect(4,4,504,504)
      c.clip()
      draw(c,rand,i===3)
      c.restore()
    }
  })
}

// Nahtloser, dichter Hintergrund für geschnittene Hecken. Auch die über
// den Rand ragenden Blätter auf der gegenüberliegenden Seite zeichnen.
export function hedgeMap() {
  if(hedge) return hedge
  hedge=texture(512,c=>{
    const rand=randomSequence(1204)
    c.fillStyle='#454941'
    c.fillRect(0,0,512,512)
    for(let j=0;j<620;j++) {
      const x=rand()*512,y=rand()*512,shade=105+rand()*94
      for(let i=0;i<9;i++) {
        const a=i*2.4+rand(),r=rand()*22,l=12+rand()*16,w=5+rand()*7
        const u=x+r*Math.cos(a),v=y+r*Math.sin(a),value=shade+rand()*56
        for(const dx of [-512,0,512]) for(const dy of [-512,0,512])
          if(u+dx>-30&&u+dx<542&&v+dy>-30&&v+dy<542)
            leaf(c,u+dx,v+dy,a,l,w,value)
      }
    }
  })
  hedge.wrapS=hedge.wrapT=RepeatWrapping
  hedge.anisotropy=2
  return hedge
}
