import { elevation } from './landmarks.js'
import { edges } from './baerenStops.js'

const timetablePosts=[42,68],displayPosts=[45,65],offset=.987
const aluminium=0xbecaca,steel=0x657782,iron=0x27343d,blue='#0865a7'

function lettering(name,led=false) {
  return c=>{
    c.fillStyle=led?'#0c151f':blue
    c.fillRect(0,0,512,96)
    c.fillStyle=led?'#ffa338':'#ffffff'
    c.font=led?'bold 54px Arial':'bold 72px Arial'
    c.textAlign='center'
    c.textBaseline='middle'
    c.fillText(name,256,51,470)
  }
}

// Zwei Atlaszeilen halten die kleinen Zielnamen auch aus der Nähe lesbar.
// Die farbigen Tabellen sind grafische Platzhalter ohne Abfahrtszeiten.
function heading(c) {
  // Die Titelfläche ist schmaler als die 512 × 96 Pixel der Atlaszeile.
  c.scale(1.6,1)
  c.fillStyle=blue
  c.fillRect(0,0,320,96)
  c.textAlign='center'
  c.fillStyle='#ffffff'
  c.font='bold 33px Arial'
  c.fillText('Bärenplatz',160,39)
  c.fillStyle='#f8f8f4'
  c.fillRect(0,55,320,41)
  c.fillStyle='#243644'
  c.font='bold 21px Arial'
  edges.forEach(({destination},i)=>c.fillText(destination,240-i*160,84,140))
}

function schedule(c) {
  c.fillStyle='#f8f8f4'
  c.fillRect(0,0,512,96)
  const colours=['#167bad','#e5a92f','#c75146','#56835c']
  for(let column=0;column<2;column++) for(let group=0;group<3;group++) {
    const x=18+column*256,y=4+group*29
    c.fillStyle=colours[column+group]
    c.fillRect(x,y,220,2)
    c.fillStyle='#586974'
    for(let i=0;i<8;i++) for(let j=0;j<4;j++)
      c.fillRect(x+j*56,y+4+i*3,44-(i*7+j*5+group*3+column)%16,1.3)
  }
  c.fillStyle=blue
  c.fillRect(0,90,512,6)
}

export function registerBoards(e,owner,solid) {
  const cell=owner(...e.point(55,0))
  function faces(sign,depth,paint) {
    // labelsFor setzt jede Fläche bereits 57 mm vor den Anker. Die eigenen
    // Gehäuse ersetzen die Standardplatte und tragen beidseits einen Druck.
    const face=sign.labels[0],shift=depth/2+.006-.057
    sign.labels=[1,-1].map(side=>({
      ...face,paint,decal:true,yaw:face.yaw+(side<0?Math.PI:0),
      x:sign.x+side*shift*Math.sin(face.yaw),z:sign.z+side*shift*Math.cos(face.yaw)
    }))
    cell.signs.push(sign)
  }
  for(const s of timetablePosts) {
    solid(s,0,1.107,.18,2.293)
    solid(s,0,2.005,.154,2.802,2.36)
    faces(e.label(s,0,2.581,1.955,.376,'Bärenplatz','streetName'),.154,lettering('Bärenplatz'))
    faces(e.label(s,0,2.09,1.027,.32,'Bärenplatz','timetable'),.18,heading)
    faces(e.label(s,0,1.39,1.027,1.08,'Fahrplan','timetable'),.18,schedule)
  }
  for(const s of displayPosts) for(const {d,destination} of edges) {
    const v=Math.sign(d)*offset
    const cross=elevation(e.point(s,v),e.point(s,v+1))
    solid(s,v,.124,1.626,3.14,2.57)
    faces(cross.label(0,0,2.765,1.559,.321,destination,'led'),.124,lettering(destination,true))
  }
}

export function drawBoards(f,lod) {
  for(const s of timetablePosts) {
    for(const side of [-1,1]) {
      f.pole(s+side*.436,0,1.4,.04,2.48,steel)
      if(!lod) f.pole(s+side*.436,0,.183,.084,.046,iron)
    }
    f.box(s,0,1.553,1.107,.166,1.48,steel)
    if(!lod) f.box(s,0,1.553,1.071,.18,1.45,aluminium)
    f.box(s,0,2.581,2.005,.154,.441,lod===2?0x0865a7:aluminium)
  }
  for(const s of displayPosts) for(const {d} of edges) {
    const v=Math.sign(d)*offset
    f.box(s,v,2.765,.124,1.626,.391,iron)
    if(lod===2) f.box(s,v,3.1,.06,.08,.3,steel)
    else for(const side of [-1,1]) f.box(s,v+side*.618,3.041,.044,.049,.195,steel)
  }
}
