import { widths } from './markings.js'

// Einzelne generalisierte Baumstandorte liegen auf der Fahrbahn, in
// Einfahrten oder im neuen Klinikflügel. Die vorhandenen Bäume seitlich
// in die Gärten setzen. Alle Masse entlang der Achse ab Rebstockplatz.
// [bisheriges s, d, neues s, d, Höhe, schlanke Krone]
const moves=[
  [18.31,-8.29,35.7,-12.8,6.3,1],[29.8,7.9,29.8,8.95,8.3,1],
  [40.26,8.19,40.28,8.95,8.3,1],[49.85,7.75,59.6,9.3,9.4,1],
  [85.94,7.17,87.9,18.9,11.5],[89.61,7.04,89.4,8.35,10,1],
  [94.27,7.48,103.7,8.35,10.2,1],[99.42,8.2,108.1,8.3,11,1],
  [116.9,7.3,117.1,8.35,10.6,1],[120.77,7.94,122,8.5,11.1,1],
  [125.63,7.53,128.2,8.4,11.2,1],[150.86,9.09,145.6,11.8,12],
  [181.18,7.6,186.2,17.4,13.8],
  [215.76,11.08,215.7,13.3,12.6],[226.2,-8,223.8,-16.2,8.1,1],
  [257.97,-26.42,254,-33.4,5.9,1],[272.08,10.31,276.5,15.6,11.6],
  [329.34,7.39,331.8,11.8,9.7],
  [379.33,-6.67,381.6,-10.4,10.1],[381.28,7.34,385.5,10.7,9.7],
  [402.51,-4.12,403.8,-10.6,10.4],[424.42,-5.93,424.3,-10.2,10.8],
  [473.49,-4.3,473.5,-11.6,12],[527.83,-5.58,526.9,-11.6,12.5],
  [536.74,-7.2,540.9,-10.6,13],[575.86,7.17,575.9,13.6,10.9]
]

// Laubkronen an der Kurve, hohe Gartenbäume hinter dem Zierzaun,
// Schulareal und dichtere Gehölze beidseits der letzten Steigung.
const rows=[
  [21.4,13,[48,54,62,68]],[13.1,11,[48,56,70]],
  [-13.2,14.8,[99,106,114,122,131,139,149]],[-9.8,11.6,[102,111,120,129,137,145]],
  [8.4,10.4,[133,139],true],[16.4,11.8,[132,139]],
  [22,13.8,[181,194]],[16,13,[222,232,243,255]],[12.5,11,[226,238,251]],
  [-25.6,13.7,[227,296]],
  [12.6,9.5,[294,303,312,341]],[-14.2,10,[332,343]],
  [-9.6,8.2,[388,395]],[-11.4,10.4,[418]],[-11.4,9.2,[469],true],
  [12.7,13.6,[414,420,432,441,455,469,477]],[19.4,13.8,[418,426,435,448,461,476]],
  [-13.5,12,[500,505,534,547,566]],[-10.8,11.3,[512,522,531,551]],
  [15.5,14.1,[494,501,517,525,543,556,570]],[20.8,13.7,[495,505,540,556,570]]
]

export function bernrainTrees(axis,trees,buildings,roads) {
  const {at,local,nodes}=axis
  const x=nodes.map(p=>p[1]),z=nodes.map(p=>p[2])
  const l=Math.min(...x)-46,r=Math.max(...x)+46,t=Math.min(...z)-46,b=Math.max(...z)+46
  const near=([u,v])=>u>=l&&u<=r&&v>=t&&v<=b
  const existing=trees.filter(near)
  function style(p,height,slender=false) {
    Object.assign(p,{bernrain:true,height,species:slender?'Maple1':'Maple3',slender:!!slender})
  }
  for(const [s,d,u,v,h,slim] of moves) {
    const [a,c]=at(s,d)
    const tree=existing.find(([x,z])=>Math.hypot(x-a,z-c)<.03)
    if(!tree)continue
    Object.assign(tree,at(u,v))
    style(tree,h,slim)
  }
  // Die niedrigen Bäume vor dem ersten Giebel und die schmalen
  // Jungbäume im Klinikgarten lassen Turm und Quergiebel frei.
  for(const p of existing) {
    if(p.height)continue
    const [s,d]=local(p)
    if(s<12||s>582||Math.abs(d)>18)continue
    if(s<45)style(p,d<0?5.4:8.3,true)
    else if(d<0&&s<96)style(p,7.6,true)
    else if(d>0&&s>168&&s<175)style(p,8.4)
    else if(s<144&&d>0&&d<10)style(p,10.7,true)
    else if(s>166&&s<280&&d<0)style(p,s<225?7.6:6.2,true)
    else style(p,s>470?13.6:s>370?10.1:11.5)
  }

  // Nur Grundstücke in diesem Korridor prüfen. Auch die Vorderkante
  // des ergänzten Klinikflügels und die Freitreppe bleiben ausgespart.
  const blocks=[]
  function add(p) {
    const x=p.map(q=>q[0]),z=p.map(q=>q[1])
    blocks.push([Math.min(...x),Math.min(...z),Math.max(...x),Math.max(...z)])
  }
  for(const house of buildings) if(house.p.some(near)) {
    add(house.p)
    for(const solid of house.frontage?.solids??[])add(solid.p)
  }
  const lanes=roads.filter(road=>!axis.segments.has(road)&&road.p.some(near))
  for(const [d,h,stations,slim] of rows) for(const s of stations) {
    const p=at(s,d),[x,z]=p
    const gap=slim?1.45:2.65
    if(blocks.some(([a,c,u,v])=>x>a-gap&&x<u+gap&&z>c-gap&&z<v+gap))continue
    if(existing.some(([a,c])=>(x-a)**2+(z-c)**2<(slim?12:17)))continue
    if(lanes.some(({kind,p:[[a,c],[u,v]]})=>{
      const dx=u-a,dz=v-c
      const m=Math.max(0,Math.min(1,((x-a)*dx+(z-c)*dz)/(dx*dx+dz*dz||1)))
      return (x-a-m*dx)**2+(z-c-m*dz)**2<(widths[kind]/2+1.65)**2
    }))continue
    style(p,h+(s%7)*.23,slim)
    trees.push(p)
    existing.push(p)
  }
}
