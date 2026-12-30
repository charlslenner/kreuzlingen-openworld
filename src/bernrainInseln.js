import { tyreEdge } from './kerbProfile.js'
import { elevation } from './landmarks.js'
import { trafficSign } from './loewenStreet.js'

const white=0xf8f5e7,yellow=0xffd044,steel=0x929a9a,black=0x22272b
// Abstand ab Kreiselausfahrt, halbe Inselbreite, Streifen pro Fahrtrichtung,
// Querungsbreite, Kopflänge, Standort der blauen Tafel in Fahrtrichtung.
const islands=[
  [12,.57,4,3,2.12,0],[193,.70,4,2.94,2.25,-1],
  [350,.79,3,2.81,1.93,1],[567,.88,3,3.08,1.72,1]
]
export const bernrainCrossings=islands.map(([s])=>s)

function pedestrian(c) {
  c.scale(512/69,1)
  c.fillStyle='#fbf9ed'
  c.fillRect(0,0,69,96)
  c.fillStyle='#14568f'
  c.fillRect(1.6,1.6,65.8,92.8)
  c.fillStyle='#fffef4'
  c.beginPath()
  c.moveTo(34.5,6)
  c.lineTo(63,56)
  c.lineTo(6,56)
  c.fill()
  c.fillStyle=c.strokeStyle='#18242b'
  c.beginPath()
  c.arc(35.6,24,3.2,0,Math.PI*2)
  c.fill()
  c.lineCap='round'
  c.lineWidth=3.8
  c.beginPath()
  c.moveTo(35,29)
  c.lineTo(33,39)
  c.lineTo(26,47)
  c.moveTo(33,39)
  c.lineTo(40,47)
  c.stroke()
  c.lineWidth=2
  c.beginPath()
  c.moveTo(26,37)
  c.lineTo(28,32)
  c.lineTo(35,30)
  c.lineTo(42,35)
  c.stroke()
  for(let i=-2;i<=2;i++) c.fillRect(32.4+i*8.4,50,4.2,4.6)
}

export function bernrainInseln({at,owner,add,line,plot}) {
  function sign(s) {
    const e=elevation(at(s),at(s,-1))
    const panel=e.label(0,0,2.68,.69,.96,'Fussgängerstreifen','roadside')
    const label=panel.labels[0]
    label.paint=pedestrian
    panel.labels.push({...label,decal:true,yaw:label.yaw+Math.PI})
    owner(panel.x,panel.z).signs.push(panel)
    add(at(s),(b,lod)=>{
      if(lod===2) return
      const f=e.draw(b)
      f.pole(0,0,1.66,.038,3.05,steel)
      if(!lod) f.pole(0,0,.19,.064,.10,black)
    },[{p:e.rect(0,0,.105,.105),top:3.17}])
  }
  function bollard(s,arrow) {
    const e=elevation(at(s),at(s,-1))
    add(at(s),(b,lod)=>{
      const f=e.draw(b)
      if(arrow) return trafficSign(f,lod,'bollard',true)
      f.pole(0,0,.59,.108,.93,black)
      if(lod===2) return
      for(let i=0;i<3;i++) f.pole(0,0,.345+i*.248,.111,.119,yellow)
      if(!lod) f.pole(0,0,.158,.14,.044,steel)
    },[{p:e.rect(0,0,.222,.222),top:arrow?1.46:1.06}])
  }
  // Die Randsteine, die Reifen und der Körper der Insel benutzen die
  // gleiche abgerundete Kontur. Die flache Querung dazwischen bleibt frei.
  function head(s,dir,width,length,radius,light) {
    const e=elevation(at(s),at(s+dir))
    function outline(inset) {
      const w=width-inset,r=radius-inset
      const points=[e.point(inset,-w),e.point(inset,w)]
      for(const side of [1,-1]) for(let i=0;i<=4;i++) {
        const angle=(i+(side<0?4:0))*Math.PI/8
        points.push(e.point(length-radius+r*Math.sin(angle),
          side*(width-radius)+r*Math.cos(angle)))
      }
      return points
    }
    const outer=outline(0),inner=outline(.107)
    for(let i=0;i<outer.length;i++) tyreEdge(owner,outer[i],outer[(i+1)%outer.length],.05,.16,.085)
    add(e.point(length/2,0),(b,lod)=>{
      b.prism(outer,-.03,.13,light?0xaaa9a0:0x858277,light?0xe2e0d4:0xbdb8a9)
      if(lod===2) return
      const start=b.positions.length
      b.prism(inner,.126,.144,0x918e87,light?0xd7d5cd:0xa8a499)
      // Nur das Fugenmuster des vorhandenen Pflastermaterials verwenden.
      if(!lod) b.pavingFrom(start,e,4)
    },[{p:outer,top:.144}])
  }
  for(const [s,w,n,span,length,signDir] of islands) {
    const half=span/2,step=(4.17-w)/n,rail=s===567
    if(!rail) plot({p:[at(s-half,-w),at(s-half,w),at(s+half,w),at(s+half,-w)],
      color:'#b69682',roadway:true,surface:'paving'})
    for(const dir of [-1,1]) {
      for(let i=0;i<n;i++) {
        const d=dir*(w+(i+.5)*step)
        line(at(s-half,d),at(s+half,d),step*.54,yellow)
      }
      // Die Schleppkurve am Rebstockplatz braucht eine kurze, freie Nase.
      const l=!signDir&&dir<0?.95:length
      head(s+dir*half,dir,w,l,rail?.43:signDir?w*.9:.36,rail)
      if(signDir) {
        bollard(s+dir*(half+l*.66),rail&&dir<0)
        if(dir===signDir) sign(s+dir*(half+l*.25))
        const offset=-dir*(w+.14)
        line(at(s+dir*half,offset),at(s+dir*(half+l),offset))
        line(at(s+dir*(half+l),offset),at(s+dir*15))
      }
    }
  }
  // Schmale Sperrfläche zwischen den Fahrspuren nach der ersten Querung.
  for(const k of [-1,1]) {
    line(at(9.45,k*.7),at(10.5,k*.7))
    line(at(13.5,k*.7),at(15.5,k*.7))
    line(at(15.5,k*.7),at(19))
  }
  for(const s of [15.85,16.62,17.39,18.16]) {
    const left=(19-s)/5,right=left*.74
    line(at(s,-left),at(s+.86*left,right),.31,white)
  }
}
