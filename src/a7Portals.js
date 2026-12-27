import { Color } from 'three'
import { roadPoint, a7 } from './a7.js'

const concrete=0xb1b2ad,shade=0x737a7d,cap=0xc5c5bd
const green=new Color(.035,3.2,.86)
const indices=[0,1,2,0,2,3]

// Die beiden Röhren enden an unterschiedlichen Stationen. Ein schräger
// Mittelpfeiler verbindet die zwei Stirnwände ohne die Fahrbahn zu verengen.
function median(batch,f,height,entrance) {
  const {frames,tunnels,step}=a7.route
  const [from,to]=tunnels[7-f.tunnel]
  const other=frames[entrance?Math.floor(to/step):Math.ceil(from/step)]
  const edge=(q,y,run=0)=>{
    const [x,h,z]=roadPoint(q,-q.left-.86,y)
    const s=(entrance?-1:1)*(q===f?1:-1)
    return [x+q.dx*s*run,h,z+q.dz*s*run]
  }
  const band=(low,high,color)=>batch.triangles(
    [edge(other,low),edge(f,low),edge(f,high),edge(other,high)],indices,color,!entrance)
  band(-1,.52,shade)
  band(.52,height,0x9ca29e)
  band(height,height+.16,cap)
  batch.triangles([edge(other,height),edge(f,height),edge(f,height,-18),edge(other,height,-18)],
    indices,0x778447,!entrance)
}

// Pfeile als farbige Flächen im statischen Portalnetz.
export function laneSignal(batch,p,x,y,angle) {
  batch.box(...p(x,y,.61),.99,.94,.18,0x1b2329,angle)
  batch.box(...p(x,y+.464,.68),1.12,.084,.34,0x343b3f,angle)
  const arrow=[[-.055,.308],[-.055,-.064],[-.211,.085],[-.286,.008],[0,-.292],
    [.286,.008],[.211,.085],[.055,-.064],[.055,.308]]
  batch.triangles(arrow.map(([d,h])=>p(x+d,y+h,.71)),[0,1,7,0,7,8,1,2,3,1,3,4,1,4,7,4,5,7,5,6,7],green)
}

export function drawPortal(batch,{f,w,h,girsberg,id},entrance) {
  const outside=entrance?-1:1,angle=Math.atan2(f.dx,f.dz)
  const top=h+(girsberg?1.65:id===1||id===6?1:1.27)
  const p=(d,y,u=0)=>{
    const [x,v,z]=roadPoint(f,d,y)
    return [x+u*outside*f.dx,v,z+u*outside*f.dz]
  }
  const quad=(a,b,c,d,color)=>batch.triangles([a,b,c,d],indices,color,!entrance)
  const box=(x,y,u,b,h,t,color)=>batch.box(...p(x,y,u),b,h,t,color,angle)
  const edge=w+1.04
  box(0,(h+top)/2,-.2,2*edge,top-h,1.4,concrete)
  box(0,h+.095,.47,2*edge+.08,.19,.19,shade)
  box(0,top-.11,.47,2*edge+.17,.24,.29,cap)
  for(const side of [-1,1]) {
    const x=side*(w+.51)
    // Der abgeschrägte Innenrand endet genau an der Untersicht.
    batch.triangles([p(side*w,4.43),p(side*(w-.09),h-.3),p(side*(w-.46),h),
      p(side*w,h)],[0,1,3,1,2,3],0x929a9c,(side>0)===entrance)
    box(x,(h-1)*.5,-.2,1.02,h+1,1.4,concrete)
    box(x,.254,.515,1.01,.55,.042,shade)
    box(x,h-.15,.521,1.01,.34,.045,0x989d9b)
    box(x-side*.43,h/2,.55,.1,h,.12,cap)
    // Sichtbare Schalungsstösse und Leitmarke auf dem Widerlager.
    for(let i=1;i<5;i++) box(x,i*1.14,.518,.96,.025,.046,0x909896)
    box(x,1.25,.571,.24,1.22,.13,0x293237)
    for(let i=0;i<3;i++) box(x,.87+i*.38,.645,.18,.146,.042,0xf3f3ed)
    if(girsberg&&entrance) laneSignal(batch,p,side*1.79,h+.79,angle)
  }
  if(id<4) median(batch,f,top,entrance)

  // Hang und Flügelmauer schliessen den Einschnitt am Aussenrand.
  // Die Überdeckungen tragen einen begrünten Aufsatz mit Wildschutzzaun.
  const length=girsberg?14:8.7,foot=girsberg?9.25:7.9
  const start=edge-.044
  const wing=(t,offset=0,base=false)=>p(start+t*(foot-start)+offset,
    base?-1.8:top+(.93-top)*t,.24+length*t)
  for(let i=0;i<4;i++) {
    const l=i/4,r=(i+1)/4
    quad(wing(l,0,true),wing(r,0,true),wing(r),wing(l),i%2?0xa6aba8:concrete)
  }
  quad(wing(0),wing(1),wing(1,.43),wing(0,.43),cap)
  quad(wing(0,.43),wing(1,.43),p(26,-2,length+2),p(25,-2,-2),0x809452)
  quad(wing(1),p(foot+1.2,-1.8,length+2),p(26,-2,length+2),wing(1,.43),0x758949)
  batch.triangles([wing(1,0,true),p(foot+1.2,-1.8,length+2),wing(1)],[0,1,2],shade,!entrance)
  quad(p(start,top,-18),wing(0),p(25,-2,-2),p(23,-2,-21),0x788947)
  quad(p(-w-.95,top,0),p(start,top,0),p(start,top+.84,-4),p(-w-.95,top+.84,-4),0x8a9e52)
  quad(p(-w-.95,top+.84,-4),p(start,top+.84,-4),p(start,top,-18),p(-w-.95,top,-18),0x78934d)
  if(girsberg) {
    for(let k=-2;k<=2;k++) {
      batch.oval(...p(k*1.92,top+.6,-5+Math.sin(k)),1.5,1.13+.26*Math.cos(k),1.44,
        k%2?0x718543:0x587640,k*.7)
    }
  } else {
    for(let k=-3;k<=3;k++) box(k*1.57,top+.83,-.77,.065,1.54,.07,0x535e5e)
    for(const rise of [.57,.99,1.53]) box(0,top+rise,-.77,9.54,.049,.055,0x707c7b)
    // Stilisierte Sträucher, keine zusätzlich vermessenen Einzelgehölze.
    for(let k=-3;k<=3;k++) {
      const height=.55+.31*Math.sin(3.72*k+id)
      batch.oval(...p(k*1.55,top+.72,-3.9+Math.sin(k)),1.38,height,.95,
        k%2?0x627d40:0x516f3d,k*.8)
    }
  }
}
