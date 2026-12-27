// Hinweisinventar TG 413062, LV95 E 2729264 / N 1278462. Das Modell
// ist breiter als der Bestand. Der Inventarpunkt liegt bei Blender (-4,0)
// im Mitteltrakt, damit westlich der Hof zum Ökonomiegebäude frei bleibt.
// X nach Osten, Y nach Norden. Die Höhe ist die gerundete Geländehöhe
// zuzüglich 22 cm vom Rasen bis zum Erdgeschoss im Blender-Modell.
export const BERNEGG=Object.freeze({
  x:892.1023234871699,y:47.51,z:85.2234020313262,yaw:2.0428069427325894
})
const c=Math.cos(BERNEGG.yaw),s=Math.sin(BERNEGG.yaw)

export function world(x,y) {
  return [BERNEGG.x+c*x-s*y,BERNEGG.z-s*x-c*y]
}
export function local(x,z) {
  x-=BERNEGG.x
  z-=BERNEGG.z
  return [c*x-s*z,-s*x-c*z]
}
export function nearBernegg(x,z) {
  return Math.abs(x-BERNEGG.x)<63 && Math.abs(z-BERNEGG.z)<63
}

export const berneggFootprints=[
  [[-478.85,785.13],[-467.16,785.28],[-467.3,797.34],[-478.59,797.19]],
  [[-467.26,762.37],[-466.98,774.83],[-479.08,774.69],[-478.94,762.63]],
  [[-479.49,774.7],[-464.57,774.77],[-464.74,785.23],[-478.85,785.13],[-479.26,785.14]],
  [[-466.16,775.61],[-466.39,783.66],[-477.68,783.5],[-477.85,775.87]]
]

const polygon=points=>points.map(p=>world(...p))
// Innenkanten des weissen Beckenrands aus «Park | Wasser und Chrom».
// Derselbe Umriss gilt für Gelände, Wasser, Schwimmzone und Fahrgrenze.
export const gardenPool=Object.freeze({halfWidth:10.095,halfLength:5.0835,centre:20})
const {halfWidth:w,halfLength:d,centre:y}=gardenPool
export const poolOutline=[[-w,y-d],[w,y-d],[w,y+d],[-w,y+d]]
export const berneggCut=polygon(poolOutline)
// Der obere Teil des privaten Stichwegs schwenkt vom bestehenden Anschluss
// in die Achse des Flügeltors ein. Keine Änderung der öffentlichen Strasse.
export const berneggDrive={
  p:polygon([[-30.9,-59.1],[-27.76,-60.83],[-23.5,-55.38],[-18,-52.5],
    [-6,-49.4],[.6,-46.3],[4,-42],[5,-37],[5,-32.6],[-5,-32.6],
    [-5,-37],[-6,-40],[-8.2,-42],[-20,-46.8],[-25,-50],[-28,-54]]),
  roadway:true,color:'#b8a78f',surface:'gravel'
}

// Der Schriftzug sitzt am bestehenden Zaun, links der beiden Torflügel.
export function berneggSign(owner) {
  const [x,z]=world(-7.96,-31.12)
  const name='Schloss Bernegg'
  const paint=ctx=>{
    ctx.fillStyle='#193d35'
    ctx.fillRect(0,0,512,96)
    ctx.fillStyle=ctx.strokeStyle='#f8dfa0'
    ctx.lineWidth=3
    ctx.strokeRect(6,6,500,84)
    ctx.textAlign='center'
    ctx.font='bold 55px Georgia, serif'
    ctx.fillText(name,256,66,475)
  }
  owner(x,z).signs.push({x,z,kind:'roadside',anchor:BERNEGG.y,
    labels:[{name,paint,y:1.53,yaw:BERNEGG.yaw,w:3.72,h:.70}]})
}

export function berneggPark(roads,trees,project) {
  const end=project([-484.62,798.12])
  const track=roads.filter(r=>r.kind==='track' && r.p.some(([x,z])=>x===end[0] && z===end[1]))
  if(track.length!==2) throw Error('Zufahrt Berneggstrasse 6 prüfen')
  for(const segment of track) roads.splice(roads.indexOf(segment),1)
  for(let i=trees.length-1;i>=0;i--) {
    if(!nearBernegg(...trees[i])) continue
    const [x,y]=local(...trees[i])
    if(x>-34 && x<39 && y>6 && y<44 ||
       x>-18 && x<19 && y>=-33 && y<=6 ||
       x>-30 && x<7 && y> -57 && y< -32) trees.splice(i,1)
  }
}

// Das bestehende 2-m-Netz an den Garten und den Kiesplatz anschliessen.
// Westlich liegt die Strasse dicht neben der Hecke, der flache Teil endet
// dort vor dem Trottoir. Die Zufahrt fällt von Süden bis zur Torschwelle.
export function gradeBernegg(cm,size,step) {
  const middle=(size*size-1)/2,level=Math.round((BERNEGG.y-.22)*100)
  for(let i=Math.floor((BERNEGG.x-78)/step);i<(BERNEGG.x+78)/step;i++)
    for(let j=Math.floor((BERNEGG.z-78)/step);j<(BERNEGG.z+78)/step;j++) {
      const [x,y]=local(i*step,j*step)
      const west=Math.max(-35,-33.1+.25*(y-31.5))
      const d=Math.max(0,(west+4-x)/4,(x-40)/12,(y-45)/19,(-34-y)/19)
      if(d>=1) continue
      const k=middle+j*size+i
      cm[k]=Math.round(level+(cm[k]-level)*d*d*(3-2*d))
    }
}
