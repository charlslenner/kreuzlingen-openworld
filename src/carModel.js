import * as T from 'three'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { wheelHeight, vehicleGround } from './roadSurface.js'
import { worldY } from './terrain.js'
import { Batch, canvasTexture } from './geometry.js'
import { CAR } from './config.js'
import { detailedCar } from './vehicleModels.js'

const black=0x10141b, graphite=0x242a32, joint=0x040508, rim=0xbac1c8
const sides=[-1,1], turns=Math.PI*2
const quad=[0,1,2,0,2,3]
const face=(b,color,a,c,d,e,reverse=false)=>b.triangles([a,c,d,e],quad,color,reverse)
const lerp=T.MathUtils.lerp

function ribbon(b,a,c,colors,reverse) {
  for(let i=0;i<a.length-1;i++) face(b,colors[i],a[i],a[i+1],c[i+1],c[i],reverse)
}

// Die Reflexion hängt von der Blickrichtung ab. Himmel, helle Horizontlinie
// und Strassenbelag genügen für den schwarzen Lack, ohne zweite Szenenkamera.
function finish(glass=false) {
  const material=new T.MeshPhongMaterial({
    vertexColors:true, transparent:glass, opacity:glass ? .63 : 1, depthWrite:!glass,
    shininess:64, specular:0x424650
  })
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <envmap_fragment>',`
      vec3 eye=normalize(vViewPosition);
      vec3 reflection=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      float incidence=1.0-max(dot(eye,normal),0.0);
      float height=reflection.y;
      vec3 sky=mix(vec3(.63,.72,.81),vec3(.24,.38,.58),smoothstep(.0,.88,height));
      vec3 environment=mix(vec3(.105,.102,.1),sky,smoothstep(-.11,.11,height));
      environment+=.4*vec3(.9,.86,.8)*(1.0-smoothstep(0.,.067,abs(height-.08)));
      outgoingLight+=environment*(.023+.32*incidence*incidence*incidence);
    `)
  }
  return material
}

// Die Profilstationen laufen von der Nase (-Z) zum Heck. Spalte zwei
// beschreibt die äussere Wölbung, die nächsten drei die Schulter und Haube.
const sections=[
  [-2.20,.842,.534,.761,.54],[-2.125,.907,.569,.787,.561],
  [-1.95,.946,.635,.803,.591],[-1.73,.958,.705,.798,.624],
  [-1.52,.975,.763,.792,.661],[-1.29,.978,.787,.791,.691],
  [-1.12,.967,.782,.79,.717],[-.94,.945,.764,.79,.735],
  [-.78,.93,.754,.79,.738],[.06,.923,.757,.79,.759],
  [.53,.945,.784,.79,.78],[.83,.986,.821,.79,.798],
  [1.29,1.013,.873,.8,.811],[1.65,1.008,.862,.804,.816],
  [1.98,.984,.845,.823,.825],[2.12,.959,.822,.812,.818],
  [2.195,.899,.77,.803,.767]
]
function profile(z) {
  const i=sections.findIndex(p=>p[0]>=z)
  if(i<=0) return i===0?sections[0]:sections.at(-1)
  const a=sections[i-1],b=sections[i],t=(z-a[0])/(b[0]-a[0])
  return a.map((v,k)=>lerp(v,b[k],t))
}

// Die Gürtellinie steigt von der Front zum Heck an. Oben und unten
// laufen die Flanken ein, damit das Streiflicht die zwei Flächen trennt.
const belt=z=>.468+.046*z
const flankWidth=(w,y,z)=>w-.122*Math.abs(y-belt(z))
const hoodFold=z=>.014*T.MathUtils.smoothstep(-z,.94,1.29)

function shell(paint,trim,doors) {
  const half=CAR.wheelbase/2,r=CAR.tyreRadius+.047
  const stops=new Set(sections.map(row=>row[0]))
  for(const side of sides) {
    const z=side*half
    for(let i=0;i<=18;i++) stops.add(z+r*Math.cos(i*Math.PI/18))
    // Senkrechter Auslauf des Radkastens bis hinunter zur Schwellerkante.
    stops.add(z-r-.003)
    stops.add(z+r+.003)
  }
  const sorted=[...stops].sort((a,b)=>a-b)
  const colors=[joint,graphite,black,black,black,graphite,black,black,black,black]
  for(const s of sides) {
    let last
    for(const z of sorted) {
      const [,w,h,u,y]=profile(z)
      const offset=Math.abs(z)-half
      const arch=Math.abs(offset)<r+.0001
      const low=arch?CAR.tyreRadius+Math.sqrt(Math.max(0,r*r-offset*offset)):.149+.056*T.MathUtils.smoothstep(z,1.67,2.20)
      const p=(x,y)=>[s*x,y,z]
      const side=y=>p(flankWidth(w,y,z),y)
      const base=low+(arch ? .027 : .112)
      const fold=Math.max(base,belt(z))
      const row=[
        p(.49,low),p(w+(arch ? .008 : -.076),low),p(w+(arch ? .011 : -.019),low+(arch ? .013 : .042)),
        side(base),side(fold),side(h-.058),p(w-.041,h-.024),p(w-.074,h),p(u,y),
        p(.48,y-hoodFold(z)),p(0,y-.004)
      ]
      if(last) {
        // Die offene Fahrgastzelle lässt die beiden Sitze und das Cockpit sehen.
        const cavity=last.z>=-.94 && z<=.83
        const edge=cavity?9:11
        const panel=last.z>=-.78 && z<=.53?doors[s].panel:paint
        ribbon(panel,last.row.slice(0,edge),row.slice(0,edge),colors,s<0)
        face(trim,joint,[s*.49,.148,last.z],last.row[0],row[0],[s*.49,.148,z],s<0)
      }
      if(z===sections[0][0] || z===sections.at(-1)[0]) {
        const centre=p(0,low)
        for(let i=0;i<row.length-1;i++) paint.triangles([centre,row[i],row[i+1]],[0,1,2],
          i<2?graphite:black,s*z<0)
      }
      last={row,z}
    }
  }
  trim.box(0,.152,-.19,.986,.02,3.96,joint)
}

function glazing(paint,glass,trim,doors) {
  // Leicht gewölbte Front, schmale A-Säulen und ein nach hinten
  // auslaufendes Dach mit zwei seitlichen Finnen über dem Motorraum.
  const pane=0x264257
  const roof=[
    [-.94,.79,.735,.731],[-.135,.644,1.119,1.164],[-.035,.631,1.151,1.188],
    [.264,.627,1.161,1.203],[.554,.632,1.143,1.18],[.651,.648,1.11,1.149],
    [1.18,.728,.812,.813]
  ]
  for(const s of sides) {
    const line=roof.map(([z,w,h,c])=>[[s*w,h,z],[s*(w-.054),c-.014,z],[s*.366,c-.003,z],[0,c,z]])
    for(let i=1;i<line.length;i++){
      const paneSection=i===1||i===line.length-1
      ribbon(paneSection?glass:paint,line[i-1],line[i],paneSection?[pane,pane,pane]:[graphite,black,black],s<0)
    }
    const [a,b,c,d,e,f,g]=line.map(row=>row[0])
    const p=(x,y,z)=>[x*s,y,z]
    const h=p(.79,.78,.53),j=p(.79,.798,.83),k=p(.8,.811,1.29)
    const a1=p(.79,.737,-.814),b1=p(.651,1.102,-.067)
    const d1=p(.635,1.133,.39),e1=p(.64,1.127,.496),h1=p(.79,.774,.405)
    const side=(batch,col,...points)=>face(batch,col,...points,s<0)
    side(paint,black,a,b,b1,a1)
    side(paint,graphite,b,c,d,b1)
    side(paint,black,b1,d,e,d1)
    side(paint,black,d1,e,f,e1)
    side(paint,black,h1,d1,e1,h)
    const door=doors[s]
    side(door.pane,pane,a1,b1,d1,h1)
    door.panel.limb(a1,b1,.012,joint)
    door.panel.limb(b1,d1,.012,joint)
    door.panel.limb(d1,h1,.012,joint)
    side(glass,pane,h,e1,f,j)
    side(paint,black,j,f,p(.73,.988,1.023),k)
    side(paint,graphite,k,p(.73,.988,1.023),p(.802,.832,1.56),p(.803,.815,1.56))
    side(paint,black,p(.73,.988,1.023),f,g,p(.802,.832,1.56))
    // Dichtungen und ein schmaler Fuss für das Spiegelgehäuse.
    trim.limb(a,b,.023,graphite)
    for(let i=0;i<3;i++) trim.limb(line[1][i],line[1][i+1],.012,black)
    trim.limb(f,g,.012,graphite)
    door.panel.limb(a1,h,.014,joint)
    door.panel.limb(p(.784,.77,-.53),p(.973,.84,-.56),.033,graphite)
    door.panel.oval(s*.964,.86,-.548,.109,.057,.082,black,s*.15)
    door.panel.oval(s*.968,.861,-.492,.086,.039,.026,rim,s*.15)
    trim.limb(p(.065,.753,-.9),p(.639,.751,-.892),.007,joint)
  }
  trim.box(0,1.071,-.14,.183,.064,.042,graphite)
  trim.box(0,1.073,-.117,.166,.049,.011,rim)
}

function flank(paint,trim,s) {
  const side=(y,z,extra=.004)=>[s*(flankWidth(profile(z)[1],y,z)+extra),y,z]
  const door=[side(.694,-.79),side(.434,-.765),side(.281,-.737),side(.225,-.68),side(.218,.06),side(.216,.4),
    side(.271,.495),side(.497,.553),side(.648,.593),side(.712,.595)]
  for(let i=1;i<door.length;i++) trim.limb(door[i-1],door[i],.007,joint)
  trim.box(s*.912,.687,.34,.015,.043,.187,joint,s*.045)
  trim.box(s*.924,.696,.34,.011,.017,.139,0x707b86,s*.045)
  // Die seitliche Luftführung zieht sich unter der Tür bis vor das Hinterrad.
  face(paint,graphite,side(.244,-.837),side(.281,-.836),side(.636,.832,.018),side(.588,.791,.055),s<0)
  face(paint,black,side(.224,-.837),side(.244,-.837),side(.588,.791,.055),side(.225,.784,.049),s<0)
  face(trim,joint,side(.28,.293,.054),side(.546,.525,.052),
    side(.625,.827,.031),side(.296,.768,.044),s<0)
  for(let i=0;i<3;i++) {
    const y=.34+i*.083
    trim.limb(side(y,.357+i*.078,.055),side(y+.018,.785,.056),.01,0x444b55)
  }
  trim.limb(side(.193,-.89,.026),side(.193,.89,.027),.037,graphite)
}

function bonnet(trim,s) {
  const top=(x,z,dy=.005)=>{
    const y=profile(z)[4]
    const t=lerp(y-.004,y-hoodFold(z),x/.48)
    return [s*x,t+dy,z]
  }
  for(let i=1;i<=7;i++){
    const z=sections[i][0],v=sections[i-1][0]
    trim.limb(top(.448,v),top(.448,z),.005,joint)
  }
  for(let i=0;i<4;i++) {
    const z=-1.432+i*.052
    face(trim,joint,top(.214,z),top(.213,z+.033),top(.411,z+.033),top(.412,z),s<0)
    trim.limb(top(.212,z,.01),top(.413,z,.01),.006,graphite)
  }
  // Belüftung über dem Mittelmotor.
  for(let i=0;i<8;i++) {
    const z=1.214+.087*i,y=profile(z)[4]+.013
    trim.box(s*.31,y,z,.601,.024,.063,0x0a0c10)
    trim.box(s*.31,y+.015,z+.016,.605,.007,.026,0x363f47)
  }
}

// Schweizer Format mit fiktiver Nummer. Buchstaben, Ziffern und Wappen
// werden zusammen mit der Zierleiste gezeichnet, ohne Schriftdatei.
function numberPlate(trim,sign,y,z,width) {
  const plate=(x,h,d,w,t,c)=>trim.box(sign*x*width,y+h*width,z+sign*d,w*width,t*width,.002,c)
  plate(0,0,0,1.04,.241,joint)
  plate(0,0,.002,1,.213,0xf7f8f1)
  const stroke=(x,v,w,h)=>plate(x,v,.004,w,h,joint)
  stroke(-.344,.06,.073,.027)
  stroke(-.344,0,.02,.126)
  stroke(-.163,-.04,.022,.024)
  for(const [i,k] of [...'G060606'].entries()) {
    const x=i===0?-.263:-.117+(i-1)*.085+(i>3 ? .017:0)
    stroke(x,0,.018,.128)
    stroke(x+.028,.06,.067,.021)
    stroke(x+.028,-.06,.067,.021)
    if(k==='0') stroke(x+.057,0,.018,.128)
    else {
      stroke(x+.057,-.03,.018,.071)
      stroke(x+.038,0,k==='G' ? .045:.065,.018)
    }
  }
  plate(-.441,0,.005,.082,.105,0xee2226)
  plate(-.441,0,.007,.049,.017,0xffffff)
  plate(-.441,0,.007,.017,.053,0xffffff)
  plate(.44,0,.005,.082,.105,0x168040)
  plate(.42,.022,.007,.038,.063,0xfdfcf6)
}

function fascias(paint,trim,brakes,reverse) {
  // Frontschürze mit tiefem mittleren Gitter und seitlichen Kühlkanälen.
  const grille=(x,y,z,w,h,n)=>{
    trim.box(x,y,z,w,h,.018,joint)
    for(let i=1;i<n;i++) trim.box(x,y-h/2+h*i/n,z+Math.sign(z)*.011,w-.009,.009,.01,graphite)
  }
  grille(0,.276,-2.205,.853,.153,4)
  grille(0,.601,2.204,1.672,.203,6)
  numberPlate(trim,-1,.285,-2.224,.314)
  numberPlate(trim,1,.395,2.217,.487)
  const pipe=new T.CylinderGeometry(.053,.049,.146,16).rotateX(Math.PI/2).toNonIndexed()
  for(const s of sides) {
    const p=(x,y,z)=>[s*x,y,z]
    grille(s*.652,.277,-2.205,.289,.132,3)
    // Doppelte rechteckige Reflektoren unter einem gemeinsamen Deckglas.
    trim.box(s*.583,.449,-2.206,.469,.135,.023,joint)
    for(const x of [.468,.672]) {
      trim.box(s*x,.45,-2.22,.196,.108,.01,0x7a8691)
      trim.box(s*x,.448,-2.226,.171,.087,.005,0xe1e4de)
      trim.box(s*x,.46,-2.23,.163,.036,.003,0xf9feff)
      for(let j=-3;j<=3;j++) trim.box(s*(x+j*.022),.445,-2.233,.003,.08,.003,0xaab9c5)
    }
    trim.box(s*.794,.447,-2.229,.032,.103,.011,0xf8962a)
    face(trim,0xff9231,p(.948,.421,-1.95),p(.944,.456,-1.95),p(.951,.456,-1.81),p(.955,.421,-1.81),s<0)
    face(paint,graphite,p(0,.153,-2.249),p(0,.194,-2.218),p(.87,.191,-2.218),p(.894,.145,-2.244),s<0)
    face(paint,black,p(.894,.145,-2.244),p(.87,.191,-2.218),p(.952,.176,-1.781),p(.968,.142,-1.781),s<0)
    trim.box(s*.414,.369,-2.217,.827,.017,.013,graphite)
    face(paint,graphite,p(.437,.195,-2.228),p(.433,.357,-2.223),p(.577,.357,-2.228),p(.477,.195,-2.229),s<0)
    face(paint,black,p(.894,.145,-2.244),p(.87,.191,-2.218),p(.815,.188,-2.17),p(.822,.142,-2.15),s<0)
    // Zwei rote Rippen links und rechts, innen zwei helle Rückfahrfelder.
    trim.box(s*.59,.607,2.216,.481,.153,.016,0x610512)
    for(const y of [.573,.641]) {
      brakes.box(s*.579,y,2.228,.425,.057,.012,0xffffff)
      trim.box(s*.579,y+.018,2.235,.417,.009,.004,0xec2824)
    }
    trim.box(s*.816,.607,2.23,.028,.128,.011,0xe57524)
    reverse.box(s*.277,.561,2.228,.111,.054,.013,0xffffff)
    trim.box(s*.571,.386,2.20,.49,.106,.016,0x131821)
    face(paint,graphite,p(0,.455,2.228),p(.879,.453,2.223),p(.881,.486,2.198),p(0,.49,2.2),s<0)
    face(paint,black,p(0,.434,2.2),p(.875,.433,2.2),p(.879,.453,2.223),p(0,.455,2.228),s<0)
    face(paint,graphite,p(0,.198,2.197),p(.836,.208,2.213),p(.866,.291,2.213),p(0,.272,2.2),s<0)
    trim.box(s*.571,.371,2.207,.455,.006,.011,0x333742)
    trim.box(s*.64,.378,2.211,.139,.032,.009,0x86111b)
    // Kurzer, leicht gewölbter Heckflügel und gesickter Diffusor.
    paint.box(s*.593,.87,2.035,.047,.114,.117,black)
    face(paint,black,p(0,.908,1.949),p(0,.942,2.105),p(.846,.931,2.11),p(.84,.905,1.979),s<0)
    face(paint,graphite,p(0,.942,2.105),p(0,.912,2.109),p(.846,.902,2.114),p(.846,.931,2.11),s<0)
    face(paint,black,p(0,.912,2.109),p(0,.908,1.949),p(.84,.905,1.979),p(.846,.902,2.114),s<0)
    paint.triangles([p(.84,.905,1.979),p(.846,.902,2.114),p(.846,.931,2.11)],[0,1,2],graphite,s>0)
    for(const x of [.115,.287,.437]) trim.box(s*x,.186,2.117,.024,.131,.205,graphite)
    for(const x of [.583,.703]) {
      trim.shape(pipe,s*x,.237,2.175,1,1,1,rim)
      trim.shape(pipe,s*x,.237,2.177,.82,.82,1,joint)
    }
  }
  pipe.dispose()
}

function cockpit(trim,driver,doors) {
  const tobacco=0x985431, tan=0xc28252
  const blue=0x195cd6, skin=0xcf895d, hair=0x472719
  const z=CAR.seatZ,x=-.373
  trim.box(0,.337,0,1.644,.11,1.642,black)
  trim.box(0,.592,-.545,1.608,.229,.631,graphite)
  trim.box(0,.698,-.535,1.54,.042,.579,black)
  trim.box(0,.563,.625,1.569,.389,.193,joint)
  trim.box(0,.472,.067,.219,.28,.94,graphite)
  trim.pole(0,.673,-.026,.014,.138,rim)
  trim.oval(0,.712,-.026,.032,.044,.032,black)
  for(const s of sides){
    doors[s].panel.box(s*.82,.55,-.12,.081,.372,1.31,black)
    doors[s].panel.box(s*.765,.568,.022,.068,.05,.32,graphite)
    trim.oval(s*.373,.429,z-.093,.242,.077,.283,tobacco)
    trim.oval(s*.373,.648,z+.173,.249,.316,.112,tobacco)
    trim.oval(s*.373,.668,z+.115,.184,.263,.058,tan)
    trim.oval(s*.373,.919,z+.218,.146,.114,.084,tobacco)
    trim.oval(s*.373,.919,z+.197,.127,.102,.078,tan)
    for(let i=0;i<4;i++)trim.box(s*.373,.626+i*.038,z+.059,.218,.011,.012,tobacco)
  }
  const wheel=new T.TorusGeometry(.154,.015,6,24).rotateX(-.29).toNonIndexed()
  trim.shape(wheel,x,.701,-.145,1,1,1,joint)
  wheel.dispose()
  trim.box(x,.703,-.147,.304,.026,.026,graphite)
  trim.box(x,.705,-.136,.084,.067,.056,black)
  trim.oval(x,.708,-.293,.21,.082,.095,black)

  // Vereinfachte Sitzpose für die separate Modellansicht.
  driver.oval(x,.682,z-.029,.212,.249,.134,blue)
  driver.oval(x,.895,z-.045,.071,.094,.067,skin)
  const sphere=new T.SphereGeometry(1,12,9).toNonIndexed()
  driver.shape(sphere,x,1.001,z-.052,.108,.134,.119,skin)
  driver.shape(sphere,x,1.053,z-.012,.115,.116,.132,hair)
  driver.shape(sphere,x,1.095,z-.084,.112,.064,.103,hair)
  sphere.dispose()
  driver.oval(x,.986,z-.168,.019,.024,.023,skin)
  driver.box(x,.953,z-.163,.039,.005,.005,0x5a3125)
  for(const s of sides) {
    driver.oval(x+s*.041,1.013,z-.163,.013,.009,.009,hair)
    driver.box(x+s*.042,1.032,z-.165,.037,.007,.007,hair)
    driver.oval(x+s*.102,.993,z-.056,.017,.025,.019,skin)
    driver.oval(x+s*.204,.775,z-.035,.077,.103,.086,blue)
    driver.limb([x+s*.2,.81,z-.027],[x+s*.222,.603,z-.143],.077,blue)
    driver.limb([x+s*.217,.613,z-.134],[x+s*.146,.736,-.15],.069,blue)
    driver.oval(x+s*.147,.738,-.157,.049,.052,.049,skin)
    for(const dz of [-.034,0,.034])
      driver.limb([x+s*.117,.847,z-.035+dz],[x+s*.235,.854,z-.035+dz],.009,0xffffff)
  }
}

// Ein gemeinsames Radnetz für alle vier Ecken. Das Profil läuft entlang
// der X-Achse über den Reifen bis in das Tiefbett und zur Bremsscheibe.
function makeWheels(root,material) {
  const b=new Batch(),r=CAR.tyreRadius
  const spoke=(x,r,a,offset=0)=>[x,r*Math.cos(a)-offset*Math.sin(a),r*Math.sin(a)+offset*Math.cos(a)]
  const profile=[
    [-.128,0],[-.128,.23],[-.137,.288],[-.129,r-.018],[-.096,r],
    [-.056,r],[-.046,r-.005],[-.036,r],[.036,r],[.046,r-.005],[.056,r],
    [.096,r],[.129,r-.018],[.137,.28],[.134,.235],[.132,.225],
    [.14,.221],[.142,.211],[.132,.203],[.104,.2],[.089,.19],
    [.03,.192],[.03,.163],[.052,.158],[.052,.081],[.072,.076],[.074,0]
  ]
  const rubber=0x14161a, tyre=0x1a1c21
  const colors=[
    rubber,tyre,0x25272b,tyre,rubber,joint,joint,rubber,joint,joint,
    rubber,tyre,0x25272b,tyre,rubber,0x42454b,0xededed,rim,0x7a8289,0x474d56,
    joint,joint,0x494949,0x888783,0x34363b,graphite
  ]
  let prev
  for(let i=0;i<=36;i++) {
    const a=turns*i/36
    const next=profile.map(([x,r])=>spoke(x,r,a))
    if(prev) ribbon(b,prev,next,colors,true)
    prev=next
    if(i%2===0 && i<36) {
      for(const v of [.119,.144]) {
        const [,y,z]=spoke(0,v,a+v*4)
        const dot=(u,w)=>[.053,y+u,z+w]
        face(b,graphite,dot(-.005,0),dot(0,-.005),dot(.005,0),dot(0,.005))
      }
    }
  }
  for(let i=0;i<5;i++){
    const a=turns*i/5
    // Fünf gespreizte Doppelspeichen mit gefasten Kanten.
    for(const k of sides){
      const section=(x,r,o,w)=>[
        spoke(x-.023,r,a,o-w),spoke(x,r,a,o-w*.57),
        spoke(x,r,a,o+w*.57),spoke(x-.023,r,a,o+w),spoke(x-.023,r,a,o-w)
      ]
      const hub=section(.129,.039,k*.013,.019)
      const mid=section(.138,.137,k*.031,.018)
      const lip=section(.121,.21,k*.076,.016)
      const metal=[0x7b828d,0xe1e4e9,0x70757d,0x444750]
      ribbon(b,hub,mid,metal,true)
      ribbon(b,mid,lip,metal,true)
    }
  }
  const disc=new T.CylinderGeometry(1,1,1,20).rotateZ(-Math.PI/2).toNonIndexed()
  b.shape(disc,.102,0,0,.068,.062,.062,0x878b92)
  b.shape(disc,.135,0,0,.009,.026,.026,graphite)
  b.shape(disc,.14,0,0,.004,.021,.021,rim)
  disc.dispose()
  const nut=new T.CylinderGeometry(1,1,1,6).rotateZ(-Math.PI/2).toNonIndexed()
  for(let i=0;i<5;i++){
    const [,y,z]=spoke(0,.041,(i+.5)*turns/5)
    b.shape(nut,.137,y,z,.007,.009,.009,joint)
    b.shape(nut,.141,y,z,.007,.006,.006,rim)
  }
  nut.dispose()
  const hubMesh=b.flush(new T.Group(),true,material)
  b.oval(.071,.033,.145,.015,.074,.042,0xb6150e)
  b.box(.083,.02,.139,.011,.094,.04,0xe32916)
  const calliper=b.flush(new T.Group(),true,material)
  const wheels=[]
  for(const side of sides) for(const end of sides) {
    const pivot=new T.Group(),hub=hubMesh.clone()
    const name=(end<0?'Front':'Rear')+(side<0?'Left':'Right')
    pivot.name=name
    hub.name=name+'_Roll'
    pivot.position.set(side*CAR.halfTrack,r,end*CAR.wheelbase/2)
    pivot.scale.x=side*(end===1?1.12:.966)
    pivot.add(hub,calliper.clone())
    root.add(pivot)
    wheels.push({pivot,hub,front:end<0})
  }
  return wheels
}

export function attachDoor(parent,side,panel,pane,x,z,paint,glass) {
  const hinge=new T.Group()
  hinge.name=side===-1?'Fahrertür':'Beifahrertür'
  hinge.position.set(side*x,0,z)
  parent.add(hinge)
  for(const part of [panel.flush(hinge,true,paint),pane.flush(hinge,false,glass)])
    part.position.copy(hinge.position).negate()
  return hinge
}

export function createCarModel(scene) {
  const root=new T.Group(),body=new T.Group()
  root.name='Sportwagen'
  const carModel=detailedCar(root)
  if(carModel) {
    scene.add(root)
    return (car,visible)=>{
      root.visible=visible
      if(!visible) return
      root.position.set(car.position.x,car.contact,car.position.z)
      root.rotation.set(car.pitch,car.yaw,car.bank,'YXZ')
      carModel.draw(car)
    }
  }
  body.name='Karosserie'
  root.add(body)
  scene.add(root)
  const paint=new Batch(),glass=new Batch(),trim=new Batch(),brakes=new Batch(),reverse=new Batch(),driver=new Batch()
  const doors=Object.fromEntries(sides.map(s=>[s,{panel:new Batch(),pane:new Batch()}]))
  shell(paint,trim,doors)
  glazing(paint,glass,trim,doors)
  for(const s of sides) {
    flank(doors[s].panel,doors[s].panel,s)
    bonnet(trim,s)
  }
  fascias(paint,trim,brakes,reverse)
  cockpit(trim,driver,doors)
  const matte=new T.MeshLambertMaterial({vertexColors:true})
  const wheels=makeWheels(root,matte)
  // Weiche Übergänge an den Längsschnitten. Kanten am Fensterrahmen,
  // an der Gürtellinie und am Radlauf bleiben scharf.
  const shellMesh=paint.flush(body,true,finish())
  shellMesh.name='Lack'
  toCreasedNormals(shellMesh.geometry,.19)
  trim.flush(body,true,matte).name='Ausstattung'
  const windowMaterial=finish(true)
  glass.flush(body,false,windowMaterial).name='Scheiben'
  for(const s of sides) {
    const parts=doors[s]
    parts.hinge=attachDoor(body,s,parts.panel,parts.pane,.91,-.78,shellMesh.material,windowMaterial)
  }
  const person=driver.flush(body,true,matte)
  person.name='Spielfigur am Lenkrad'
  const red=brakes.flush(body,false,new T.MeshBasicMaterial())
  const white=reverse.flush(body,false,new T.MeshBasicMaterial())
  red.name='Bremsleuchten'
  white.name='Rückfahrleuchten'
  return (car,visible,occupied=false)=>{
    root.visible=visible
    if(!visible) return
    root.position.copy(car.position)
    root.position.y=car.contact
    root.rotation.set(car.pitch,car.yaw,car.bank,'YXZ')
    body.rotation.set(car.bodyPitch??0,0,car.bodyRoll??0)
    person.visible=occupied
    for(const s of sides) doors[s].hinge.rotation.y=car.doorSide===s?s*car.doorAngle:0
    red.material.color.setHex(car.braking?0xff412f:0xa80b1c)
    white.material.color.setHex(car.speed<-.01?0xffffff:0x605e61)
    for(const {pivot,hub,front} of wheels) {
      pivot.position.y=wheelHeight(car,pivot.position,CAR.tyreRadius)
      if(front) pivot.rotation.y=car.steer
      hub.rotation.x=car.wheelRoll?.[(front?0:2)+(pivot.position.x>0?1:0)]??car.roll
    }
  }
}

// Der Kontaktschatten folgt einem bodennahen Netz. Es dreht nur um
// die Hochachse, damit die Federung den Schatten nicht vom Boden hebt.
export function createCarShadow(scene) {
  const map=canvasTexture(128,256,ctx=>{
    ctx.filter='blur(9px)'
    ctx.fillStyle='#05081765'
    ctx.fillRect(18,24,92,208)
    ctx.filter='blur(3px)'
    ctx.fillStyle='#0508178a'
    for(const side of [-1,1]) for(const axle of [-1,1]) {
      ctx.beginPath()
      ctx.ellipse(64+side*CAR.halfTrack*128/2.89,128+axle*CAR.wheelbase*128/5.58,8,15,0,0,Math.PI*2)
      ctx.fill()
    }
  })
  const geometry=new T.PlaneGeometry(2.89,5.58,8,16).rotateX(-Math.PI/2)
  const points=geometry.attributes.position.setUsage(T.DynamicDrawUsage)
  const shade=new T.Mesh(geometry,
    new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
  shade.name='Fahrzeug-Kontaktschatten'
  scene.add(shade)
  let lastYaw
  return ({position,yaw},visible)=>{
    shade.visible=visible
    if(!visible) return
    const {x,z}=position,base=worldY(position)
    if(lastYaw===yaw && shade.position.x===x && shade.position.z===z && shade.position.y===base) return
    shade.position.set(x,base,z)
    shade.rotation.y=lastYaw=yaw
    const c=Math.cos(yaw),s=Math.sin(yaw)
    for(let i=0;i<points.count;i++) {
      const u=points.getX(i),v=points.getZ(i)
      const y=vehicleGround(x+c*u+s*v,z-s*u+c*v,base)
      points.setY(i,y-base+.018)
    }
    points.needsUpdate=true
  }
}
