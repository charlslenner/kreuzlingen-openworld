import { elevation } from './landmarks.js'

// Bestehende Stämme entlang der Strasse erhalten. Höhe und Art sind
// Näherungen nach der Bildfolge, keine zusätzlichen Vermessungsdaten.
export function rebstockTrees(trees) {
  const existing=[
    [16.63,42.31,10],[49.21,42.62,8.9],[83.12,45.42,18,'Pine1'],
    [93.87,50.16,13],[103.73,43.02,15],[123.42,28.75,13],
    [127.2,45.94,17.6],[131.16,28.7,11],[139.05,28.11,13.4],[147.49,27.69,9.7],
    [155.48,52.68,6.8],[166.45,46.78,7.2],[172,46.08,8.9],[178.16,47.34,8.2],
    [194.53,53.17,8.5],[216.51,48.21,12.7],[227.08,52.58,9.9],
    [232.47,52.43,6.6],[237.67,51.91,6.7],[253.67,40.09,14.1,'Pine1'],
    [261.73,55.9,6.4],[263.04,40.54,9],[278.38,64.79,17,'Pine1'],
    [295.96,57.61,10.1],[296.73,64.97,13.2],[300.67,58.73,9.8],
    [305.36,58.95,10.2],[309.69,59.37,9.1],[332.58,66.26,12.3],
    [339.01,70.58,10.5],[347.13,77.2,13.4],[356.94,57.26,11.7],
    [377.66,75.4,8.4]
  ]
  for(const [x,z,height,species='Maple3'] of existing) {
    const tree=trees.find(([a,b])=>Math.abs(a-x)<.02 && Math.abs(b-z)<.02)
    if(tree) {
      Object.assign(tree,{height,species,rebstock:true})
      // Der generalisierte Stamm steht sonst auf dem Trottoir am Irseeweg.
      if(x===216.51) tree[1]=50.4
      if(x===253.67) tree[1]=36.33
      if(x===263.04) tree[0]=261.5
    }
  }
  for(const [x,z,height,species='Maple3'] of [
    [52.3,49.4,12],[74.5,51.5,16,'Pine1'],[99.6,50.4,12.4],
    [117.9,44.9,14.2],[245.6,36.8,10.8],[283.4,59.9,19,'Pine1'],
    [317.7,62.4,12.2],[361.2,60.1,8.8]
  ]) if(!trees.some(([a,b])=>Math.hypot(x-a,z-b)<3.1))
    trees.push(Object.assign([x,z],{height,species,rebstock:true}))
}

// Kompakte innere Kronen hinter den transparenten Blättern der schlanken
// Bauminstanzen. Kein zweiter Stamm, keine zusätzliche Materialgruppe.
export function canopyCores(trees,add) {
  for(const tree of trees) {
    const [x,z]=tree,h=tree.height
    if(!tree.rebstock) continue
    const pine=tree.species==='Pine1'
    const alley=x>92 && x<145
    const r=h*(alley?.325:.233)
    add(tree,(b,lod)=>{
      if(pine) {
        for(let i=0;i<4;i++) {
          const width=h*(.155-i*.026)
          b.bush(x,h*(.34+i*.157),z,width,h*.203,width,i%2?0x455e39:0x39573e)
        }
        return
      }
      b.bush(x,.647*h,z,r*.87,h*.277,r,0x496436)
      if(lod===2) return
      const n=alley?6:4
      for(let j=0;j<n;j++) {
        const a=x+j*Math.PI*2/n
        b.bush(x+r*.58*Math.cos(a),h*(.6+.104*Math.sin(a*3)),z+r*.69*Math.sin(a),
          r*.69,.19*h,r*.68,[0x55743c,0x577438,0x486431,0x607a40][j%4])
      }
    })
  }
}

// Lücken vor Treppen, Toreinfahrten, Irseeweg und Klaraweg. Positive
// Abstände liegen rechts in Fahrtrichtung von der Station zum Kreisel.
const beds=[
  [-8,-3,6.74,.66],[.7,1.8,6.98,.56],[32,47,6.97,1.49],
  [48,54,7.76,1.48],[70,77,8.18,1.1],[81,89,8.14,1.22],
  [93,107,7.38,1.62],[110,125,6.86,1.67],[127,132,7.21,1.16],
  [121,132,-7.45,1.45],[133,148,-7.51,1.82],
  [155,161,7.16,1.21],[166,181,7.34,.72],[193,205,6.85,1.82],
  [209,214,6.91,1.67],[219,230,6.97,.95],[233,242,7.8,.87],
  [244,252,7.49,.83],[245,258,-8.35,1.98],
  [276,290,7.1,1.92],[291,303,7.52,1.51],[304,315,7.38,.77],
  [329,341,8.23,.82],[342,353,8.46,1.12],[355,359,-9.5,.94]
]
const rails=[
  [54,61,6.29],[63.6,77,6.29],[80.5,90,6.34],[92,106,6.34],
  [122,134,-6.39],[134,149,-6.39],[156,161,6.26],[193,205,6.33]
]
const walls=[[244.3,256],[256,262.6]]
const drives=[
  [17.5,29.25,1,6],[30.9,48.6,-1,9],[61,63.6,1,13],[77,80.5,1,11],
  [94.8,102,-1,7],[106,110,1,12],[115.6,121,-1,5.8],[149,153.5,-1,7],
  [161,166,1,9],[175.9,180.7,-1,11],[205,209,1,5.3],[214,218,1,10],
  [252,260,1,10],[263,274.4,-1,7.5],[290,301.9,-1,8],[315,320,1,9]
]

export function rebstockGardens({at},add) {
  function border([a,c,d],depth,top,draw) {
    const frame=elevation(at(a,d),at(c,d)),w=frame.length
    add(frame.point(w/2,0),(b,lod)=>draw(frame.draw(b),w,lod),[{p:frame.rect(w/2,0,w,depth),top}])
  }
  for(const bed of beds) {
    const h=bed[3]
    border(bed,.91,h,(f,w,lod)=>{
      f.box(w/2,0,h*.49,w,.91,h*.98,0x576f35)
      if(lod!==0) return
      const count=Math.ceil(w/1.28)
      for(let j=0;j<count;j++)
        f.foliage(w*(j+.5)/count,0,h*.78,w/count*.91,h*(.35+.036*Math.sin(j*5)),.464,
          [0x6b823b,0x758e42,0x69853d,0x607838][j%4])
    })
  }
  for(const rail of rails) border(rail,.16,1.06,(f,w,lod)=>{
    f.box(w/2,0,.095,w,.18,.19,0xaaa595)
    for(const u of [.1,w-.1]) {
      f.box(u,0,.58,.2,.24,1.16,0x99978c)
      f.box(u,0,1.18,.27,.3,.09,0xb3afa5)
    }
    for(const y of [.26,.98]) f.box(w/2,0,y,w,.05,.054,0x495451)
    if(lod===2) return
    for(let u=.29;u<w-.18;u+=lod?.46:.19) {
      const bar=[[u-.018,0,.19],[u+.018,0,.19],[u+.018,0,1.07],[u-.018,0,1.07]]
      f.surface(bar,[0,1,2,0,2,3,2,1,0,3,2,0],0x4c5655)
    }
  })
  for(const [a,c] of walls) border([a,c,-6.24],.32,1.9,(f,w,lod)=>{
    f.box(w/2,0,.91,w,.32,1.82,0xe3dbca)
    f.box(w/2,0,.12,w,.36,.24,0xb6b2a4)
    f.box(w/2,0,1.86,w,.43,.1,0x995b47)
    if(lod===2) return
    for(let u=1.41;u<w-1;u+=3.44) {
      for(const [v,r,color] of [[-.17,.46,0x8c8071],[-.18,.37,0xc4bfaa],[-.19,.31,0x5c6853]]) {
        f.surface([[u-r,v,1.04],[u+r,v,1.04],[u+r,v,1.26],[u-r,v,1.26]],[0,1,2,0,2,3],color)
        const arc=Array.from({length:7},(_,i)=>[u+Math.cos(i*Math.PI/6)*r,v,1.26+Math.sin(i*Math.PI/6)*r*.76])
        f.surface(arc,[0,1,2,0,2,3,0,3,4,0,4,5,0,5,6],color)
      }
      f.box(u,-.18,1.04,1.04,.14,.079,0x93897b)
    }
    if(!lod) for(let u=.11;u<w;u+=.255) f.box(u,0,1.921,.12,.45,.075,0xb87b5b)
  })
  for(const x of [141.2,145.7,150.2]) {
    const [u,z]=at(x,7.28)
    add([u,z],(b,lod)=>{
      b.box(u,.24,z,.96,.48,.68,0x596465)
      if(lod!==2) for(let i=-1;i<=1;i++)
        b.bush(u+.22*i,.64,z,.22,i?.34:.54,.26,0x8f9e51)
    },[{p:elevation([u-.5,z],[u+.5,z]).rect(.5,0,.96,.68),top:.65}])
  }
  for(const [x,d] of [[57,7.8],[69,9],[86,8],[146,11.2],[224,8],[269,8.9],[275,9.2],[292,-7.3],[354,-8.8]]) {
    const [u,z]=at(x,d)
    add([u,z],(b,lod)=>{
      if(lod===2) return
      for(let i=-1;i<=1;i++) {
        b.bush(u+i*.61,.44,z,.75,.53,.61,0x567237)
        if(!lod) b.bush(u+i*.61,.86,z,.41,.21,.32,x===269||x===292?0xc8676e:0xe6dfa7)
      }
    })
  }
  return ctx=>{
    function fill(a,c,d,e,color) {
      ctx.fillStyle=color
      ctx.beginPath()
      for(const p of [at(a,d),at(c,d),at(c,e),at(a,e)]) ctx.lineTo(...p)
      ctx.fill()
    }
    for(const [a,c,d] of beds) fill(a,c,5.5*Math.sign(d),d+2*Math.sign(d),'#7f9653')
    for(const [a,c,r] of [[48,118,15],[121,155,12],[226,253,13],[260,277,11],[302,318,12]])
      fill(a,c,5.4,r,'#899e59')
    for(const [a,c,s,d] of drives) fill(a,c,4*s,(4+d)*s,'#b3afa5')
    fill(335,355,-4,-10,'#b3afa5')
  }
}
