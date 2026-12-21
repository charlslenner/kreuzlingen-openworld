import { randomSequence } from './geometry.js'
import { STATION } from './config.js'

// Alle Details in Szenenmetern auf die vorhandene Geländetextur malen.
// Auch am Kachelrand x=0 müssen Zufallsfolge und Strichanfänge übereinstimmen.
export function paintForecourt(ctx,shop,concrete) {
  const random=randomSequence(450)
  ctx.save()
  function line(points,width,color) {
    ctx.beginPath()
    for(const p of points) ctx.lineTo(...p)
    ctx.lineWidth=width
    ctx.strokeStyle=color
    ctx.stroke()
  }
  function disc(x,z,r,color) {
    ctx.fillStyle=color
    ctx.beginPath()
    ctx.arc(x,z,r,0,Math.PI*2)
    ctx.fill()
  }
  ctx.beginPath()
  for(const p of shop.p) ctx.lineTo(...p)
  ctx.fillStyle='#e1dfd5'
  ctx.fill()
  ctx.fillStyle='#394354'
  ctx.fillRect(-1.16,-1.735,2.32,1.65)

  // Bündiger Anschluss an die bestehenden Randsteine beidseits der Zufahrt.
  const edge=x=>30.422+.015765*x
  line([[-9,edge(-9)+.15],[12.07,edge(12.07)+.15]],.066,'#554f49')
  line([[-9,edge(-9)],[12.07,edge(12.07)]],.22,'#c8c5b8')
  for(let x=-9;x<=12;x++) line([[x,edge(x)-.11],[x,edge(x)+.11]],.035,'#888579')

  ctx.beginPath()
  for(const p of [[-16,8],[-9,0],[13,0],[13,10],[17.3,11],[17.3,18],
    [13.4,18],[13.3,28.3],[-13,28],[-13,27.4],[-5.8,27.3],[-5.6,16.8],[-13,16.8]]) ctx.lineTo(...p)
  ctx.clip()
  ctx.fillStyle=concrete
  ctx.fillRect(-16,0,34,29)
  ctx.fillStyle='#95979a72'
  ctx.fillRect(-16,0,34,16)
  for(let i=0;i<170;i++) {
    ctx.fillStyle=i%3?'#53432e0a':'#f1eee60c'
    ctx.beginPath()
    ctx.ellipse(random()*30-14,random()*28,.12+random()*.51,.04+random()*.11,random()*6,0,7)
    ctx.fill()
  }
  line([[-13,16],[13,16]],.075,'#64635e')
  // Kontaktbereiche unter den Einbauten direkt auf dem Asphalt.
  ctx.fillStyle='#26252a42'
  ctx.fillRect(-9.34,0,7.97,1.19)
  ctx.fillRect(2.92,0,2.18,1.18)
  for(const x of STATION.pumps) {
    ctx.fillRect(x-STATION.islandWidth/2-.06,STATION.row-STATION.islandLength/2-.04,
      STATION.islandWidth+.12,STATION.islandLength+.08)
    line([[x,0],[x,16]],.055,'#676862a6')
    for(const d of [-1,1]) {
      const z=STATION.row+d*(STATION.islandLength/2+.38)
      line([[x-.79,z],[x+.79,z]],.09,'#e5e1cf')
    }
  }
  line([[-9.35,1.37],[9.35,1.37]],.095,'#4d4c49')
  line([[-1.18,.15],[1.18,.15]],.16,'#343435')
  for(const [x,z] of [[6.4,15.2],[6.7,24.9]]) {
    line([[x-.61,z],[x+.61,z]],.11,'#e1decd')
    line([[x,z-.49],[x,z+.49]],.11,'#e1decd')
  }
  for(const [x,z] of [[-2.8,18.6],[8.4,21.2],[1.1,26.3],[-8,10.5]]) {
    const path=[[x,z]]
    for(let i=1;i<10;i++) path.push([x+i*.21,z+i*.13+random()*.23])
    line(path,.042,'#625c545c')
  }
  for(const [x,z,r] of [[-3.1,26.9,.36],[-2.78,25.24,.33],[-2.46,23.6,.33],
    [1.65,22.8,.39],[3.3,14.84,.36],[10.65,15.78,.43],[2.54,4.12,.38]]) {
    disc(x,z,r+.045,'#8a847a')
    disc(x,z,r,'#555555')
    disc(x,z,r-.068,z>23?'#c9c6bc':'#797976')
    for(const d of [-1,1]) disc(x+d*r*.53,z,.042,'#464847')
  }
  // Schmale Pflasterrinne vor dem Trottoir.
  line([[-13,27.82],[13.4,28.12]],.21,'#807d76')
  for(let x=-13;x<13.4;x+=.29) {
    const z=27.97+x*.0114
    line([[x,z],[x+.21,z]],.15,random()<.5?'#d6cfc0':'#bab8af')
  }
  ctx.restore()
}
