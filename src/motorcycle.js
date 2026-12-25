import * as T from 'three'
import { SCOOTER } from './config.js'
import { Batch } from './geometry.js'
import { column, peg, scooterGrip, seatY } from './motorcyclePose.js'

const axle=SCOOTER.wheelbase/2, radius=SCOOTER.tyreRadius
const red=0xe21b23, cherry=0xa50e1b, bright=0xff3934, ivory=0xfffaf1
const black=0x10141b, graphite=0x303641, shadow=0x171b22
const alloy=0xbec7ce, steel=0x788590, gold=0xc08539, amber=0xff8818
const sides=[-1,1], circle=Math.PI*2, mix=T.MathUtils.lerp
const quad=[0,1,2,0,2,3]

// Die Reifen, Felgen, Bremsscheiben und der vordere Kotflügel entstehen
// aus Querschnitten entlang der Radachse. Der Luftspalt bleibt offen.
function rim(b,profile,start=0,end=circle,count=32) {
  let prev
  for(let i=0;i<=count;i++) {
    const a=mix(start,end,i/count)
    const row=profile.map(([x,r])=>[x,r*Math.cos(a),r*Math.sin(a)])
    if(prev) for(let k=1;k<row.length;k++)
      b.triangles([prev[k-1],row[k-1],row[k],prev[k]],quad,profile[k][2])
    prev=row
  }
}

// Entlang der Längsachse von hinten nach vorne. Je ein Querschnitt
// bezeichnet Unterkante, Schulter, Oberkante und halbe Breite.
function shell(b,rows,coat,edge,base,cap=coat,bevel=.18) {
  const sections=rows.map(([z,w,low,high,slope=0])=>[
    [-w*.72,low,z],[-w,mix(low,high,bevel),z],[-w,mix(high,low,bevel),z],[-w*.72,high,z],
    [ w*.72,high,z],[ w,mix(high,low,bevel),z],[ w,mix(low,high,bevel),z],[ w*.72,low,z]
  ].map(([x,y,v])=>[x,y,v-slope*(y-low)]))
  const colours=[base,coat,edge,cap,edge,coat,base,base]
  for(let i=1;i<sections.length;i++) {
    const a=sections[i-1],d=sections[i]
    for(let j=0;j<8;j++) {
      const k=(j+1)%8
      b.triangles([a[j],d[j],d[k],a[k]],quad,colours[j])
    }
  }
  for(const row of [sections[0],sections.at(-1)]) for(let i=0;i<3;i++)
    b.triangles([row[i],row[i+1],row[6-i],row[7-i]],quad,coat,row!==sections[0])
}

function makeComponents(b) {
  const tube=new T.CylinderGeometry(1,1,1,10).rotateZ(-Math.PI/2).toNonIndexed()
  const disc=new T.CylinderGeometry(1,1,1,20).rotateZ(-Math.PI/2).toNonIndexed()
  function pipe([x,y,z],[u,v,t],r,colour) {
    const run=Math.hypot(u-x,t-z)
    b.shape(tube,(x+u)/2,(y+v)/2,(z+t)/2,Math.hypot(run,v-y),r,r,colour,
      -Math.atan2(t-z,u-x),Math.atan2(v-y,run))
  }
  function cap(x,y,z,w,r,colour) {
    b.shape(disc,x,y,z,w,r,r,colour)
  }
  return {pipe,cap,dispose(){ tube.dispose(); disc.dispose() }}
}

function wheel(b,parts,front) {
  const {cap,pipe}=parts
  const w=front?.061:.097,lip=w*.82
  rim(b,[
    [-lip,.214],[-w,.247,shadow],[-w,.267,black],
    [-w*.82,.29,0x1f232a],[-w*.51,.307,0x22252a],[-w*.21,radius,0x25282b],
    [ w*.21,radius,0x22252a],[ w*.51,.307,0x25282b],[w*.82,.29,0x22252a],
    [ w,.267,0x1f232a],[w,.247,black],[lip,.214,shadow]
  ])
  rim(b,[[-lip,.214],[-lip-.004,.226,alloy],[-lip-.004,.236,red],[-lip-.004,.241,ivory],
    [lip+.004,.241,shadow],[lip+.004,.236,ivory],[lip+.004,.226,red],[lip,.214,alloy],[-lip,.214,graphite]])
  // Fünf gebogene Doppelspeichen, jeweils aus einem gemeinsamen Fuss.
  const radial=(x,a,r)=>[x,r*Math.cos(a),r*Math.sin(a)]
  for(let i=0;i<5;i++) {
    const a=i*circle/5
    const joint=radial(0,a-.18,.135)
    pipe(radial(0,a,.041),joint,.026,graphite)
    for(const side of sides) {
      const tip=radial(0,a-.24+side*.17,.219)
      pipe(joint,tip,.015,0x454b57)
      pipe(radial(side*.021,a,.045),radial(side*.015,a-.18,.132),.005,alloy)
    }
  }
  cap(0,0,0,2*w+.02,.047,graphite)
  for(const s of sides) {
    const outer=front?.154:s<0?.125:.105
    const x=s*(front?.066:.106)
    rim(b,[[x-.003,.072],[x-.003,outer-.041,steel],[x-.003,outer,alloy],
      [x+.003,outer,steel],[x+.003,outer-.041,alloy],[x+.003,.072,steel],[x-.003,.072,graphite]],0,circle,24)
    for(let j=0;j<6;j++) {
      const a=j*circle/6
      pipe(radial(x,a,.035),radial(x,a+.13,.083),.011,steel)
      // Kleine dunkle Bohrungen sitzen nur auf der Aussenseite der Scheibe.
      for(let k=0;k<3;k++) {
        const theta=a+k*circle/18
        const pt=radial(x+s*.0036,theta,outer-.018)
        b.triangles([[-.006,0],[0,-.006],[.006,0],[0,.006]].map(([y,z])=>[pt[0],pt[1]+y,pt[2]+z]),
          quad,graphite,s<0)
      }
    }
  }
}

function frame(b,{pipe,cap}) {
  // Motor, Zylinder und Kühler zwischen den beiden Rahmenzügen.
  shell(b,[[-.268,.14,.31,.57],[-.13,.164,.214,.694],[.187,.168,.23,.704],[.324,.15,.31,.571]],
    graphite,steel,shadow)
  for(let i=0;i<6;i++) b.box(0,.459+i*.034,.1,.366,.011,.301,steel)
  b.box(0,.511,.336,.315,.301,.044,black)
  for(let i=0;i<10;i++) b.box(0,.39+i*.025,.36,.296,.005,.008,graphite)
  for(const s of sides) {
    cap(s*.167,.411,-.046,.044,.134,black)
    cap(s*.196,.411,-.046,.021,.104,steel)
    cap(s*.21,.411,-.046,.012,.082,graphite)
    cap(s*.22,.411,-.046,.012,.049,0x846646)
    // Schwinge mit Achskappe, Fussraste und Lochblech.
    pipe([s*.136,radius,-axle],[s*.143,.44,-.133],.046,steel)
    pipe([s*.136,radius+.027,-axle],[s*.148,.458,-.133],.017,alloy)
    cap(s*.174,radius,-axle,.03,.024,graphite)
    cap(s*.192,radius,-axle,.013,.014,alloy)
    pipe([s*.147,.398,-.211],[s*.157,.792,.381],.048,alloy)
    pipe([s*.148,.39,-.21],[s*.129,.706,-.508],.036,steel)
    pipe([s*.176,.47,-.218],[s*.186,peg.y,peg.z],.021,alloy)
    pipe([s*.176,.384,-.366],[s*.186,peg.y,peg.z],.017,alloy)
    pipe([s*.16,peg.y,peg.z],[s*(peg.x+.035),peg.y,peg.z],.014,graphite)
    pipe([s*(peg.x+.028),peg.y,peg.z],[s*(peg.x+.042),peg.y,peg.z],.015,alloy)
  }
  for(const y of [-1,1]) pipe([.114,radius+y*.103,-axle],[.114,.413+y*.046,-.153],.009,0x826748)
  pipe([.132,.526,-.68],[.13,.525,-.18],.023,graphite)
  // Sammler und schräg ansteigender Schalldämpfer, mit vertiefter Mündung.
  pipe([-.128,.192,.084],[-.206,.281,-.387],.044,0x68584a)
  const silencer=t=>[-.207-.034*t,.277+.24*t,-.356-.535*t]
  for(const [a,d,r,c] of [[0,.17,.046,steel],[.1,.86,.069,alloy],[.17,.21,.072,graphite],
    [.73,.775,.072,graphite],[.84,.89,.07,steel],[.89,.96,.053,alloy],[.96,.964,.042,black]])
    pipe(silencer(a),silencer(d),r,c)
  pipe([-.139,.724,-.506],silencer(.75),.016,steel)
}

function body(b,{pipe}) {
  // Die seitliche Verkleidung lässt Motor und Radläufe frei. Die
  // Farbfelder teilen sich Kanten, auch an den schmalen weissen Linien.
  shell(b,[[-.327,.128,.157,.241],[-.08,.199,.123,.25],[.241,.19,.145,.264],[.331,.125,.214,.29]],
    cherry,red,black)
  shell(b,[[-.146,.1,.719,.83],[-.039,.157,.68,.94],[.144,.207,.697,1.012],
    [.278,.19,.721,1.006],[.365,.105,.79,.918]],red,bright,cherry,red,.29)
  b.pole(0,1.011,.198,.05,.009,graphite)
  b.pole(0,1.017,.198,.038,.004,alloy)
  // Ansteigender Sitz und keilförmiges Heck.
  shell(b,[[-.975,.105,.804,.894],[-.82,.18,.724,.913],[-.581,.188,.664,.862],
    [-.304,.152,.613,.758],[-.115,.141,.64,.728]],red,bright,cherry)
  shell(b,[[-.81,.125,.872,.925],[-.653,.15,.835,.924],[-.517,.16,.77,.898],
    [-.413,.149,.717,.816],[-.247,.133,.709,seatY],[-.157,.126,.698,seatY],[-.067,.109,.731,.835]],
    shadow,graphite,black,0x252933,.23)
  b.box(0,.779,-.97,.192,.103,.034,black)
  b.box(0,.692,-.983,.112,.136,.025,shadow)
  b.box(0,.657,-1.001,.177,.114,.008,ivory)
  // Fiktives zweizeiliges Schild, Buchstaben und Ziffern im selben Puffer.
  const letters=['111010010010010','111100101101111']
  const digits=['111101101101111','111100111101111','111101101101111']
  for(const [row,chars] of [letters,digits].entries()) for(const [n,glyph] of chars.entries()) {
    const x=((chars.length-1)/2-n)*.041
    for(let i=0;i<glyph.length;i++) if(glyph[i]==='1')
      b.face(x-(i%3-1)*.008,.7-.049*row-.008*Math.floor(i/3),-1.006,.008,.008,black,Math.PI)
  }
  for(const s of sides)b.face(.063*s,.684,-1.006,.019,.023,s===1?red:0x349052,Math.PI)
  b.face(.063,.684,-1.007,.013,.004,ivory,Math.PI)
  b.face(.063,.684,-1.007,.004,.013,ivory,Math.PI)
  for(const s of sides) {
    const patch=(points,colour)=>b.triangles(points.map(([x,y,z])=>[s*x,y,z]),quad,colour,s<0)
    patch([[.192,.711,-.581],[.192,.765,-.581],[.16,.686,-.33],[.16,.669,-.33]],ivory)
    patch([[.184,.778,-.82],[.184,.843,-.82],[.192,.765,-.581],[.192,.711,-.581]],ivory)
    patch([[.129,.843,-.934],[.129,.859,-.934],[.184,.843,-.82],[.184,.778,-.82]],ivory)
    patch([[.184,.856,-.82],[.184,.868,-.82],[.192,.785,-.581],[.192,.774,-.581]],black)
    pipe([s*.057,.735,-.944],[s*.203,.735,-.922],.013,shadow)
    b.box(s*.19,.736,-.931,.079,.044,.047,black)
    b.box(s*.192,.736,-.958,.067,.035,.021,amber)
    // Unterteil und Seitenblende mit Kiemen.
    const panel=[
      [[.132,.17,-.32],[.21,.182,-.051],[.209,.19,.236],[.136,.228,.344]],
      [[.193,.227,-.122],[.217,.244,.035],[.22,.27,.229],[.161,.29,.35]],
      [[.193,.261,-.101],[.217,.282,.035],[.22,.306,.229],[.17,.345,.354]],
      [[.197,.344,.091],[.236,.44,.166],[.244,.534,.281],[.215,.643,.406]],
      [[.205,.415,.097],[.238,.491,.161],[.244,.584,.29],[.221,.681,.423]],
      [[.206,.571,.062],[.236,.605,.122],[.249,.68,.348],[.21,.739,.55]],
      [[.209,.679,.065],[.237,.72,.166],[.25,.762,.39],[.209,.786,.731]],
      [[.192,.811,.212],[.223,.829,.331],[.241,.877,.481],[.202,.887,.801]],
      [[.167,.849,.352],[.194,.908,.47],[.236,.991,.557],[.197,.941,.788]]
    ]
    const colours=[null,black,ivory,red,ivory,red,cherry,red,bright]
    for(let j=1;j<panel.length;j++) {
      const a=panel[j-1],d=panel[j]
      for(let i=0;i<3;i++) {
        patch([a[i],d[i],d[i+1],a[i+1]],colours[j])
        patch([a[i+1],d[i+1],d[i],a[i]],cherry)
      }
      if(j<6) {
        const inner=pt=>[.136,pt[1],.328]
        patch([a[3],d[3],inner(d[3]),inner(a[3])],shadow)
      }
    }
    // Oberer Lufteinlass mit Steg, der hinter der Seitenwand liegt.
    patch([[.248,.723,.208],[.249,.758,.234],[.255,.817,.449],[.258,.768,.392]],black)
    patch([[.251,.739,.258],[.252,.746,.265],[.26,.801,.438],[.26,.78,.408]],steel)
    pipe([s*.192,.954,.638],[s*.335,1.091,.52],.017,black)
    b.oval(s*.349,1.104,.522,.066,.042,.046,black,s*.24)
    b.oval(s*.34,1.104,.503,.062,.033,.034,0x9db6cd,s*.24)
    b.oval(s*.228,.837,.676,.024,.026,.05,amber)
  }
  // Frontmaske. Die beiden Scheinwerfer sitzen in einem geneigten Band.
  shell(b,[[.512,.215,.767,.965],[.666,.228,.77,1.049],[.778,.208,.803,1.036],
    [.979,.174,.824,1.006,.54]],red,bright,cherry)
  for(const s of sides) {
    const fairing=[[.24,.902,.547],[.232,.94,.666],[.212,.95,.778],[.193,.922,.851]]
    const stripe=[.004,.035,.043,.018]
    for(let i=1;i<fairing.length;i++) {
      const p=(j,top)=>{
        const [x,y,z]=fairing[j]
        return [s*x,y+(top?stripe[j]:0),z]
      }
      b.triangles([p(i-1,false),p(i-1,true),p(i,true),p(i,false)],quad,ivory,s<0)
    }
    const lens=(inner,outer,low,high,d,colour)=>{
      const p=(x,y)=>[s*x,y,.982-.54*(y-.824)+d]
      b.triangles([p(inner,low),p(outer,low+.005),p(outer,high),p(inner,high+.009)],quad,colour,s<0)
    }
    lens(0,.164,.853,.974,0,black)
    lens(.009,.151,.86,.968,.003,steel)
    lens(.016,.145,.864,.96,.005,0xffefc8)
    lens(.018,.142,.905,.951,.007,ivory)
    for(let j=0;j<4;j++)lens(.037+j*.026,.041+j*.026,.877,.947,.008,0xe3e4dc)
  }
  b.box(0,.934,.559,.225,.111,.091,graphite)
  for(const s of sides) {
    pipe([s*.054,.952,.542],[s*.054,.954,.506],.046,black)
    pipe([s*.054,.954,.506],[s*.054,.955,.504],.038,ivory)
    pipe([s*.054,.954,.503],[s*.067,.973,.501],.003,red)
  }
}

function windscreen(root,b,parts) {
  const rows=[[.808,1.005,.166],[.689,1.119,.171],[.537,1.196,.145],[.46,1.214,.126]]
  for(let i=1;i<rows.length;i++) {
    const [z,y,w]=rows[i-1],[v,h,u]=rows[i]
    const p=(x,d,e,r)=>[x*r,d-.063*x*x,e-.031*x*x]
    for(let j=-3;j<3;j++) {
      const a=j/3,c=(j+1)/3
      b.triangles([p(a,y,z,w),p(c,y,z,w),p(c,h,v,u),p(a,h,v,u)],quad,
        j===1?0x7292ae:0x34536b)
    }
    for(const s of sides) parts.pipe(p(s,y,z,w),p(s,h,v,u),.008,black)
  }
  const mat=new T.MeshPhongMaterial({side:T.DoubleSide,transparent:true,opacity:.79,
    depthWrite:false,vertexColors:true,shininess:45})
  mat.forceSinglePass=true
  b.flush(root,false,mat).name='Windschild'
}

function steering(b,{pipe,cap}) {
  // Die gesamte Einheit dreht um den Lenkkopf. Das Rad dreht zusätzlich
  // um die eigene Querachse, während Sättel und Gabel stehen bleiben.
  const z=axle-column
  for(const s of sides) {
    const x=.105*s
    pipe([x,radius-.038,z+.017],[x,.623,z-.097],.03,steel)
    pipe([x,.566,z-.076],[x,.995,-.061],.021,alloy)
    pipe([x,.768,.031],[x,.994,-.059],.027,gold)
    cap(s*.132,radius,z,.012,.02,alloy)
    b.box(.083*s,.366,z-.134,.056,.105,.055,gold)
    for(const y of [.344,.388]) cap(.114*s,y,z-.135,.015,.019,gold)
    pipe([x,.988,-.067],[s*.304,scooterGrip.y,scooterGrip.z-column],.011,steel)
    pipe([s*.223,scooterGrip.y,scooterGrip.z-column],[s*.36,scooterGrip.y,scooterGrip.z-column],.02,black)
    pipe([s*.224,scooterGrip.y,scooterGrip.z-column],[s*.246,scooterGrip.y,scooterGrip.z-column],.029,graphite)
    pipe([x,.993,-.066],[s*.337,.994,-.052],.007,alloy)
  }
  b.box(0,.985,-.055,.272,.043,.095,graphite)
  b.pole(0,1.009,-.055,.02,.011,steel)
}

export function motorcycle(root) {
  const b=new Batch(),parts=makeComponents(b)
  frame(b,parts)
  body(b,parts)
  const finish=new T.MeshPhongMaterial({vertexColors:true,shininess:19,specular:0x353237})
  b.flush(root,false,finish).name='Sportverkleidung'
  windscreen(root,b,parts)
  const light=new T.MeshBasicMaterial({color:0xb10e16})
  b.box(0,.8,-.99,.174,.061,.025,ivory)
  b.flush(root,false,light).name='Bremsleuchte'
  parts.pipe([-.177,.362,-.168],[-.329,.049,-.276],.014,steel)
  b.box(-.332,.044,-.282,.048,.012,.071,graphite,0,-.12)
  const stand=b.flush(root,false)
  stand.name='Seitenständer'
  stand.position.set(-.177,.362,-.168)
  stand.geometry.translate(.177,-.362,.168)
  const fork=new T.Group()
  fork.name='Lenkkopf'
  fork.position.z=column
  root.add(fork)
  rim(b,[[-.083,.321],[-.079,.34,cherry],[-.052,.35,red],[.052,.35,bright],
    [.079,.34,red],[.083,.321,cherry],[-.083,.321,shadow]],-1.23,.75,13)
  for(let i=1;i<b.positions.length;i+=3) {
    b.positions[i]+=radius
    b.positions[i+1]+=axle-column
  }
  steering(b,parts)
  b.flush(fork,false,finish).name='Vordergabel'
  const wheels=[]
  for(const front of [false,true]) {
    wheel(b,parts,front)
    const mesh=b.flush(front?fork:root,false)
    mesh.name=front?'Vorderrad':'Hinterrad'
    mesh.position.set(0,radius,front?axle-column:-axle)
    wheels.push(mesh)
  }
  parts.dispose()

  return pose=>{
    const blend=pose.state==='PARKED'?0:(pose.riderBlend??1)
    stand.rotation.x=1.22*T.MathUtils.smoothstep(blend,.04,.46)
    stand.visible=blend<.47
    root.rotation.z=pose.lean+.12*(1-T.MathUtils.smoothstep(blend,.04,.48))
    fork.rotation.y=pose.steer
    for(const [i,wheel] of wheels.entries()) {
      wheel.rotation.x=pose.roll
      wheel.position.y=radius+(pose.travel?.[i*2]??0)
    }
    light.color.setHex(pose.braking?0xff5942:0xb10e16)
  }
}
