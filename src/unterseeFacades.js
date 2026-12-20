import { elevation } from './landmarks.js'

const ivory=0xf4f0e5, sand=0xe9d4ae, iron=0x41494c, glass=0x637d88, stone=0xaaa9a2
const tile=0x965744, red=0x993739, slate=0x66696b

// Erste projizierte Ecke, Anzahl Punkte und Höhe der swisstopo-Teilpolygone.
// Wandindizes in Umlaufrichtung. Geschosse, Farben und Dachprofile sind
// Annäherungen anhand der Bildfolge, keine vermessenen Adresszuordnungen.
const plots=[
  [385.6,19.8,19,19,'park',0xc99673,[0,1,18]],
  [338.6,11.3,11,13,'wintergarten',sand,[7,8,6]],
  [383.5,-19.7,20,18,'parkNord',sand,[0,1,19]],
  [364.6,-53.1,6,16,'reding',ivory,[0,1,5]],
  [367.5,-97.7,12,29,'turm',0xede6d5,[0,1,11,3]],
  [184.7,-103.2,11,16,'halle',0xc2ad94,[3,2]],
  [348,-118.7,18,12,'garten',ivory,[0,17,1]],
  [341.1,-143.4,18,12,'gartenNord',0xeee7d6,[0,17,1]],
  [324.1,-196.1,13,17,'hof',ivory,[0,1,11]],
  [285.2,-202.1,9,8,'linde',0xeee6d8,[3,4,5]],
  [281,-215,5,15,'laeden',0xfff4df,[2,1,4],tile],
  [242.8,-236.9,12,15,'finkern',ivory,[10,11,9]],
  [322.8,-248.5,13,17,'einfahrt',0xf1e8d7,[7,8,5]],
  [304.9,-257.1,9,12,'giebel',ivory,[0,8,2],slate],
  [266.1,-267.4,5,12,'aprikose',0xf3bd81,[3,4,1],slate],
  [263.9,-274.9,5,10,'anbau',0xeeb67d,[2,1]],
  [299.6,-277.2,6,11,'giebelNord',0xf7f3ef,[0,5,1],slate],
  [261.5,-286.9,4,12,'villa',0xf6e7cf,[2,3,1],tile],
  [256.9,-306.4,4,13,'gartenhaus',0xf2eadb,[2,3,1],tile],
  [294.3,-318.3,18,18,'hofrand',0xb47854,[0,5,17]],
  [293,-320.8,11,20,'rankwand',0xd48a58,[0,2,4,5,9]],
  [238.5,-330.4,11,19,'laden',ivory,[4,5,3]],
  [234.9,-370.1,7,19,'terrassen',0xeee7d3,[4,5,3]],
  [252.8,-381.1,4,16,'vorbau',ivory,[2]],
  [273.2,-384.7,8,13,'holz',ivory,[0,7]],
  [239.2,-388.4,11,11,'markise',0xefe2ba,[5,7,9]],
  [269.2,-391.3,5,14,'holzWest',ivory,[0]],
  [267.8,-394.7,5,14,'holzMitte',0xebe6da,[0,4],slate],
  [266.3,-401.7,4,14,'holzOst',ivory,[0]],
  [213.7,-410.4,7,32,'hochhaus',0xdedcd4,[2,3,1]]
]

function gable(b,e,p,y,h,color,roof) {
  // First parallel zur Gebäudetiefe, an beiden Giebeln bis zur Traufe geschlossen.
  const depth=Math.max(...p.map(([x,z])=>-e.local([x,0,z])[1]))
  const f=e.draw(b), w=e.length
  for(const v of [0,-depth])
    f.surface([[0,v,y],[w,v,y],[w/2,v,h]],[0,1,2],color,v===0)
  for(const u of [-.38,w+.38]) {
    const q=[[u,.4,y-.13],[w/2,.4,h],[w/2,-depth-.4,h],[u,-depth-.4,y-.13]]
    for(const reverse of [true,false]) f.surface(q,[0,1,2,0,2,3],roof,reverse)
    f.box(u,-depth/2,y-.16,.14,depth+.8,.19,iron)
  }
}

function balcony(f,u,y,w,near,enclosed) {
  const d=enclosed?1.46:1.24
  f.box(u,d/2,y,w,d,.16,stone)
  f.face(u,d,y+.55,w,.91,enclosed?0xbac9c5:0xe5dfce)
  f.box(u,d,y+1.04,w,.08,.085,iron)
  for(const side of [-1,1]) {
    const x=u+side*(w/2-.05)
    f.box(x,d/2,y+.53,.09,d,.94,0xb3b9b2)
    f.box(x,d,y+1.48,.1,.11,3,iron)
  }
  if(!near) return
  for(const k of [-1,0,1]) f.face(u+k*w/4,d+.02,y+.55,.046,1,iron)
  if(enclosed) {
    f.box(u,d/2,y+2.94,w+.13,d+.17,.11,iron)
    f.face(u,d,y+2,w-.18,1.78,0x869fa9,true)
    f.face(u,d+.02,y+2,.07,1.82,iron)
  }
}

function rank(f,w,h,near) {
  f.face(w/2,.03,h/2,w,h,0x858487)
  for(let u=.25;u<w;u+=near?.86:2.58) f.box(u,.37,h/2,.061,.065,h,iron)
  for(let y=1;y<h;y+=near?1.04:3.12) f.box(w/2,.38,y,w,.07,.066,stone)
  for(let i=0;i<(near?14:4);i++)
    f.foliage(1.5+i%3*.56,.46,1.6+i*1.12,.83,1.7,.39,i%2?0x537039:0x47643a)
}

function facade(f,w,h,id,front,near) {
  if(id==='halle'||id==='holz') {
    f.face(w/2,.025,h/2,w,h,id==='halle'?0xc1a886:0x83766c)
    for(let x=.16;x<w;x+=near?.32:.72) f.box(x,.097,h/2,.1,.17,h,id==='halle'?0xe3cba7:0xb6a28e)
    return
  }
  const garden=id.startsWith('garten') && id!=='gartenhaus'
  const enclosed=id==='wintergarten' || id==='laden'
  const flats=front && (enclosed||garden||['finkern','laden','terrassen','park','parkNord','hochhaus'].includes(id))
  const orange=id==='aprikose'||id==='anbau'
  const count=Math.max(1,Math.round(w/(flats?4.7:orange?4:3.35)))
  const pitch=w/count, floors=Math.max(1,Math.round(h/3.25)), dy=h/floors
  const mesh=id==='rankwand'
  if(mesh && front) rank(f,w,h,near)
  if(id==='wintergarten' && front)
    f.face(w/2,.028,.51,w,1.02,0x948778)
  if(id==='turm' && front) f.face(w*.48,.023,h/2,w*.18,h,0xb3ada7)
  if(id==='laeden' && front) {
    f.face(w/2,.076,1.83,w-.24,3.66,iron)
    for(let i=0;i<count;i++) f.face((i+.5)*pitch,.12,1.7,pitch-.19,2.96,glass,true)
    f.box(w/2,.144,3.46,w,.27,.36,red)
  }
  f.face(w/2,.041,.4,w,.8,id.startsWith('giebel')?0x98969c:stone)
  if(id==='linde') {
    f.face(w/2,.08,2,w-.3,3.8,iron)
    for(let i=0;i<count;i++) f.face((i+.5)*pitch,.11,2.24,pitch-.21,2.73,glass,true)
    return
  }
  for(let k=0;k<count;k++) {
    const u=(k+.5)*pitch
    if(mesh && !front) f.face(u,.026,h/2,pitch,h,k%3===1?0xe9b668:0xd88452)
    if(id==='hochhaus' && k%2===0) f.face(u,.028,h/2,pitch*.88,h,0x85888b)
    for(let i=0;i<floors;i++) {
      const y=(i+.54)*dy
      if(!i && front && id==='laeden') continue
      if(!i && front && id==='einfahrt' && k<2) {
        // Dunkle offene Einfahrt als Fassadendetail ohne neuen Innenraum.
        f.face(u,.076,1.57,pitch+.01,3.14,0x242528)
        f.face(u,.086,.14,pitch,.28,slate)
        if(!k) f.box(.1,.32,1.55,.22,.64,3.1,stone)
        if(k===1) f.box(2*pitch,.32,1.55,.22,.64,3.1,stone)
        continue
      }
      if(!i && front && (id==='laden'||id==='hof'||garden)) {
        f.face(u,.075,1.36,pitch-.1,2.72,id==='laden'?glass:iron,id==='laden')
        if(id==='laden') {
          f.face(u,.095,1.36,.085,2.7,ivory)
          f.face(u,.093,2.14,pitch-.1,.095,ivory)
        } else if(near) for(let j=1;j<7;j++) f.face(u,.09,j*.39,pitch-.16,.027,slate)
        continue
      }
      const slit=mesh && k%3!==0
      const a=Math.min(pitch-.39,slit?2.74:orange?2.53:mesh?.64:flats?2.29:1.36)
      const height=slit?.52:orange?2.05:flats?2.14:1.54
      f.face(u,.064,y,a+.16,height+.16,orange?iron:ivory)
      f.face(u,.084,y,a,height,orange?0xaaaeb1:glass,!orange)
      if(near) {
        if(orange) for(let j=-5;j<=5;j++) f.face(u,.099,y+j*.17,a,.023,0x777d81)
        else if(!slit) f.face(u,.096,y,.064,height,ivory)
        f.box(u,.114,y-height/2-.071,a+.22,.23,.091,stone)
      }
      if(id==='laeden'||id==='villa') for(const s of [-1,1])
        f.face(u+s*(a/2+.39),.11,y,.59,height+.14,id==='laeden'?red:0x637363)
      if(near && !mesh && !orange && (i+2*k)%5===3) {
        f.face(u,.12,y+height*.32,a,.36*height,0xbcb6a8)
        f.face(u,.128,y+height*.14,a,.046,0x88857d)
      }
      if(i && flats && (k===0||k===count-1||enclosed&&k%3===0))
        balcony(f,u,i*dy,pitch-.18,near,enclosed)
      if(id==='markise' && i===floors-1 && !k)
        for(let j=-4;j<=4;j++) f.box(u+j*.24,.49,y+.87,.24,.93,.16,j%2?0x477c53:0xffdc7a)
    }
  }
}

// Der Strassenflügel des Gewerbegrundrisses ist ein offenes Vordach.
// Die westliche Werkstatt bleibt massiv. Kein zweites interaktives Objekt.
function linde(p,solids,labels) {
  const e=elevation(p[5],p[6]), w=e.length
  const roof=[p[3],p[4],p[5],p[6],p[7]]
  solids.push({p:roof,base:4,top:4.49})
  for(const u of [w*.27,w*.73]) {
    solids.push({p:e.rect(u,-3.85,.45,.52),top:4},{p:e.rect(u,-2.69,.96,.6),top:1.7,local:true})
  }
  for(const side of [e,elevation(p[6],p[7])]) {
    const sign=side.label(side.length/2,.025,4.25,3.1,.52,'Linde','linde')
    sign.labels[0].paint=ctx=>{
      ctx.fillStyle='#faf6ea'
      ctx.fillRect(0,0,512,96)
      ctx.font='italic 900 99px Arial'
      ctx.fillStyle='#cf232b'
      ctx.textAlign='center'
      ctx.fillText('Linde',256,82)
    }
    labels.push(sign)
  }
  return (b,lod)=>{
    b.prism(roof,4,4.49,ivory,stone)
    b.triangles(roof.map(([x,z])=>[x,4,z]),[0,1,2,0,2,3,0,3,4],0xe7e2d5)
    const f=e.draw(b)
    for(const u of [w*.27,w*.73]) {
      f.box(u,-3.85,2,.45,.52,4,ivory)
      const pump=b.positions.length
      f.box(u,-2.69,.85,.92,.55,1.7,ivory)
      f.box(u,-2.69,1.63,.96,.59,.14,red)
      f.box(u,-2.69,.11,.96,.6,.22,iron)
      if(lod) { b.groundFrom(pump); continue }
      f.face(u,-2.39,1.31,.71,.37,iron)
      f.face(u,-2.37,1.35,.49,.14,0xb5c9b7)
      for(const s of [-1,1]) {
        f.box(u+s*.55,-2.69,.86,.064,.08,1.15,iron)
        f.box(u+s*.47,-2.69,.3,.2,.08,.07,iron)
      }
      b.groundFrom(pump)
      f.box(u,-3.81,3.97,.27,6.9,.1,stone)
    }
  }
}

export function unterseeFacade(house) {
  if(house.site||house.frontage||house.v) return
  const {p,h}=house
  const plot=plots.find(([x,z,n,y])=>n===p.length && y===h &&
    Math.abs(x-p[0][0])<.051 && Math.abs(z-p[0][1])<.051)
  if(!plot) return
  const [,,,,id,color,edges,roof]=plot, solids=[],labels=[]
  const canopy=id==='linde'?linde(p,solids,labels):null
  const footprint=canopy?[...p.slice(0,4),p[7],p[8]]:p
  const walls=edges.map(i=>elevation(footprint[i],footprint[(i+1)%footprint.length]))
  const height=canopy?4.33:roof?h-2.58:h-.32
  function* draw(b,building,lod) {
    const start=b.positions.length
    b.prism(footprint,-.05,height,color,roof?color:slate)
    b.plasterFrom(start)
    if(roof) {
      gable(b,walls[0],p,height,h,color,roof)
      const f=walls[0].draw(b),u=walls[0].length/2
      if(lod<2 && id.startsWith('giebel')) {
        f.face(u,.05,height+.86,1.22,1.23,ivory)
        f.face(u,.073,height+.86,1.02,1.05,glass,true)
        f.face(u,.084,height+.86,.064,1.05,ivory)
      }
    }
    else b.prism(footprint,height,height+.32,id==='rankwand'?iron:stone,slate)
    canopy?.(b,lod)
    if(lod===2) return
    for(const [j,e] of walls.entries()) {
      if(e.length>1.5) facade(e.draw(b),e.length,height,id,j===0,lod===0)
      yield
    }
  }
  return {street:'Unterseestrasse',id,draw,solids,labels,footprint,top:canopy?height+.32:h}
}
