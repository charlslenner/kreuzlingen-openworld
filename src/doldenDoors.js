import { Vector3 } from 'three'
import { houseDoors,offset,handle,number,glass } from './houseDoors.js'
const black=0x252526, charcoal=0x353436, chrome=0xb7b4ab, steel=0x888e8e
const white=0xe3e0d9, cement=0xbebbb3
const floor=[0,2.8,5.6,8.585], ceiling=[2.41,5.21,8.105,10.975]
const halfPi=Math.PI/2

function rooms({leaf,solid,box}) {
  // Bandachse und Anschlag aus dem Blender-Grundriss, Plan-Y zeigt nach -Z.
  function door(y,x,v,a,b,t,sign,id,metal=false) {
    const frame={x,y,z:-v,yaw:Math.atan2(b-v,a-x)},w=Math.hypot(a-x,b-v)
    const label=!id?'Zimmertür':metal?id:'Wohnung '+id
    const d=leaf(label,offset(frame,.037,-sign*(t*.5-.019)),w-.074,2.1,{angle:halfPi*sign})
    const foot=id ? .024 : .009
    box(d,d.width/2,(2.094+foot)/2,0,d.width,2.094-foot,.043,metal?steel:charcoal)
    if(id && !metal) number(box,d,id,sign)
    handle(box,d)
    // Zargen und Stürze sind bereits im statischen Gebäudemodell enthalten.
    for(const u of [.017,w-.017]) solid(frame,u,0,.034,t+.01,0,2.10)
    solid(frame,w/2,0,w,t,2.10,y<0?2.7:2.39)
  }
  for(let i=0;i<3;i++) {
    const y=floor[i],id=n=>String(i*4+n).padStart(2,'0')
    door(y,-2.019,-.386,-2.019,.574,.2,1,id(1))
    door(y,-.215,-.556,-1.175,-.556,.2,1,id(2))
    door(y,.215,-.556,1.175,-.556,.2,-1,id(3))
    door(y,2.015,-.386,2.015,.574,.2,-1,id(4))
    door(y,-7.23,2.03,-8.11,2.03,.165,-1)
    door(y,-6.2755,5.323,-6.2755,4.443,.175,1)
    door(y,-6.09,.825,-5.21,.825,.15,1)
    door(y,-3.298,.825,-2.418,.825,.15,1)
    door(y,-4.65,-2.875,-5.53,-2.875,.15,-1)
    door(y,4.65,-2.875,5.53,-2.875,.15,1)
    door(y,6.99,1.4255,6.11,1.4255,.175,-1)
    door(y,7.297,1.4255,8.177,1.4255,.175,1)
  }
  const y=floor[3]
  door(y,.025,2.415,.025,1.455,.2,-1,'13')
  door(y,.855,.906,1.815,.906,.2,-1,'14')
  // Band zur inneren Badwand, damit das offene Blatt den Durchgang zur
  // Attikaterrasse auch bei gleichzeitig offener Fenstertür freigibt.
  door(y,-2.595,1.545,-2.595,2.425,.15,1)
  door(y,2.60,-.531,1.72,-.531,.15,1)
  for(const x of [-7.688,8.814]) {
    const d=leaf('Schiebetür',{x,y,z:.945,yaw:-halfPi},1.34,2.11,{slide:-1.308})
    box(d,.67,1.06,0,1.34,2.10,.038,charcoal)
    for(const side of [-1,1]) box(d,1.275,1.03,side*.022,.035,.14,.008,chrome)
    solid(d,1.44,0,.2,.21,0,2.11)
    solid(d,.77,0,1.54,.21,2.11,2.39)
  }
  door(-3.27,.325,.8435,1.425,.8435,.325,1,'Einstellhalle',true)
  door(-3.27,-1.461,5.803,-1.461,6.803,.151,1,'Keller',true)
  door(-3.27,2.926,5.803,2.926,6.903,.15,-1,'Technikraum',true)
  door(-3.32,-1.272,7.025,-.272,7.025,.15,1,'Trockenraum',true)
  door(-3.32,11.8725,-4.127,11.8725,-3.027,.255,-1,'Veloraum',true)
}

function lockers({box,solid,leaf,fixed}) {
  // Abteil 14 liegt gegenüber der Stirnseite des Kellerganges.
  for(let j=-1;j<13;j++) {
    const front=j<0?{x:-21.151,z:-5.773,yaw:halfPi,y:-3.32}
      :{x:-21.151+j*1.4915,z:j===12?-7.15:-6.95,yaw:0,y:-3.32}
    fixed.push(front)
    const span=j<0?1.177:j===12?-1.536-front.x:1.4915
    const start=j===0?span-.91:.048
    for(const [a,b] of [[0,start],[start+.84,span]]) {
      box(front,(a+b)/2,1.107,0,b-a,2.214,.036,steel)
      solid(front,(a+b)/2,0,b-a,.036,0,2.214)
    }
    box(front,start+.42,2.147,0,.84,.134,.045,steel)
    solid(front,start+.42,0,.84,.045,2.08,2.214)
    const id=String(13-j).padStart(2,'0')
    const d=leaf('Keller '+id,offset(front,start,0),.84,2.08,{angle:halfPi})
    box(d,.42,1.05,0,.839,2.047,.022,charcoal)
    for(let k=0;k<8;k++) box(d,.0525+k*.105,1.05,.016,.094,2.025,.013,chrome)
    number(box,d,id,1)
    handle(box,d)
  }
}

function windows({box,solid,leaf,fixed}) {
  function casement(part,x,w,h,depth,grip=0) {
    for(const u of [x+.027,x+w-.027]) box(part,u,h/2,depth,.054,h-.118,.065,charcoal)
    for(const y of [.093,h-.093]) box(part,x+w/2,y,depth,w-.106,.067,.065,charcoal)
    box(part,x+w/2,h/2,depth,w-.108,h-.25,.009,glass)
    if(grip) for(const side of [-1,1]) {
      const u=x+(grip>0?w-.03:.03)
      box(part,u,1.065,depth+side*.061,.025,.03,.1,chrome)
      box(part,u,.986,depth+side*.103,.022,.18,.02,chrome)
    }
  }
  function opening(i,wall,side,axis,a,b) {
    const y=floor[i],h=ceiling[i]-y
    const d=i===3?.27:.28,ff=wall-side*(d+.047)
    const frame=axis?{x:ff,y,z:-a,yaw:halfPi}:{x:a,y,z:-ff,yaw:0}
    const w=b-a,c=Math.min(h-.012,2.398)
    fixed.push(frame)
    box(frame,w/2,c+(h-c)/2,0,w,h-c,.437,cement)
    solid(frame,w/2,0,w,.437,c,h)
    for(const u of [.031,w-.031]) {
      box(frame,u,c/2,0,.062,c,.137,charcoal)
      solid(frame,u,0,.062,.137,0,c)
    }
    for(const v of [.034,c-.034]) box(frame,w/2,v,0,w,.068,.137,charcoal)
    const outward=axis?side:-side
    if(w>1.62) {
      // Schiebefeld zur freien Seite der Eckfenster, zweites Feld fix.
      const s=(w-.124)/2,dir=axis || a<0?1:-1
      const u=.062+(dir===1?0:s),v=.062+(dir===1?s:0)
      const door=leaf('Balkontür',offset(frame,u,-outward*.038),s,c,{slide:dir*s,depth:.066})
      casement(door,0,s,c,0,dir)
      casement(frame,v,s,c,outward*.038)
      solid(frame,v+s/2,outward*.038,s,.066,0,c)
    } else {
      // Die Bandachse liegt vor der Laibung.
      box(frame,.082,c/2,0,.04,c,.137,charcoal)
      const door=leaf('Fenstertür',offset(frame,.102),w-.164,c,{angle:-outward*halfPi,depth:.066})
      casement(door,0,w-.164,c,0,1)
    }
  }
  for(let i=0;i<3;i++) {
    for(const side of [-1,1]) for(const [a,b] of [[-5.62,-2.836],[-.421,.722],[2.899,5.241]])
      opening(i,side*12.15,side,true,a,b)
    for(const [a,b] of [[-11.87,-7.75],[-4.346,-.704],[.704,4.346],[7.75,11.87]])
      opening(i,-5.90,-1,false,a,b)
    for(const [a,b] of [[-11.122,-8.779],[-5.627,-4.484],[-2.947,-.604],[5.779,6.92],[8.779,11.122]])
      opening(i,5.90,1,false,a,b)
    if(i) opening(i,5.90,1,false,.438,1.581)
  }
  opening(3,-11.022,-1,true,-2.645,-.984)
  opening(3,12.14,1,true,-2.645,-.964)
  for(const [a,b] of [[-10.752,-8.291],[-6.816,-2.754],[4.065,8.126],[9.419,11.87]])
    opening(3,-2.915,-1,false,a,b)
  for(const [a,b] of [[-7.603,-5.441],[-4.086,-2.921],[-2.510,-1.348],[6.319,7.481],[10.265,11.424]])
    opening(3,2.915,1,false,a,b)
  opening(3,5.89,1,false,.48,1.641)

  const entrance={x:.124,y:0,z:-6.157,yaw:0}
  fixed.push(entrance)
  for(const u of [.034,1.109,1.759]) box(entrance,u,1.20,0,.064,2.4,.096,charcoal)
  box(entrance,1.434,1.20,0,.586,2.24,.016,glass)
  box(entrance,1.434,.056,0,.586,.112,.096,charcoal)
  box(entrance,.895,2.346,0,1.79,.112,.096,charcoal)
  // Hausnummer am feststehenden Seitenteil, gut lesbar von der Zufahrt.
  box(entrance,1.434,1.66,-.024,.245,.29,.018,black)
  box(entrance,1.382,1.66,-.036,.022,.21,.008,white)
  box(entrance,1.434,1.63,-.036,.152,.023,.008,white)
  box(entrance,1.49,1.698,-.036,.022,.135,.008,white)
  const main=leaf('Haustür',offset(entrance,.066),1.012,2.30,{angle:halfPi,depth:.08})
  casement(main,0,1.012,2.355,0,1)
  box(main,.506,.166,0,1.012,.14,.096,steel)
  box(main,.947,1.15,-.124,.028,1.06,.028,chrome)
  solid(entrance,.033,0,.066,.096,0,2.4)
  solid(entrance,1.435,0,.714,.096,0,2.4)
  solid(entrance,.895,0,1.79,.096,2.30,2.45)
}

function garage({box,solid,leaf,fixed}) {
  const base={x:8.075,z:-5.568,y:-3.32,yaw:0}
  fixed.push(base)
  box(base,1.747,2.53,0,3.494,.44,.25,cement)
  solid(base,1.747,0,3.494,.25,2.31,2.75)
  for(const u of [.042,3.452]) {
    box(base,u,1.155,0,.084,2.31,.26,steel)
    solid(base,u,0,.084,.26,0,2.31)
  }
  const gate=leaf('Garagentor',offset(base,.084),3.326,2.31,{rise:2.31,depth:.09})
  const slip=leaf('Schlupftür',offset(gate,1.277),.886,2.06,{angle:halfPi,depth:.08})
  for(const [part,u,w,n] of [[gate,0,1.277,23],[slip,0,.886,20],[gate,2.163,1.163,23]]) {
    for(let k=0;k<n;k++) {
      box(part,u+w/2,.05+k*.1,0,w,.093,.057,k>=12&&k<16?charcoal:steel)
      box(part,u+w/2,.003+k*.1,0,w,.01,.082,chrome)
    }
    for(let k=0;k<Math.floor(w/.061);k++)
      box(part,u+.032+.061*k,1.4,0,.023,.4,.065,chrome)
  }
  box(gate,1.72,2.18,0,.886,.26,.075,steel)
  box(gate,1.72,2.057,0,.886,.03,.102,black)
  for(const u of [1.277,2.163]) box(gate,u,1.024,0,.027,2.048,.102,black)
  box(slip,.443,2.024,0,.886,.049,.078,charcoal)
  handle(box,slip)
  return {gate,slip}
}

export function createDoldenDoors(parent,add,visible=()=>true) {
  return houseDoors(parent,add,visible,'Doldenhof',new Vector3(-3,4,0),kit=>{
    rooms(kit)
    lockers(kit)
    windows(kit)
    return garage(kit)
  })
}
