import { elevation } from './landmarks.js'

// Originale TLM-Knoten von der Hauptstrasse zur Konstanzerstrasse.
// Der Minikreisel einschliesslich seiner vier Arme gehört zur Nationalstrasse.
const east=[[681.33,82.7],[596.59,97.43],[468.08,119.97],[356.43,139.31],[292.17,150.38]]
const west=[[283.31,150.98],[198.37,156.47],[150.83,157.92],[140.34,157.75],
  [131.81,154.72],[58.95,123.37],[27.63,110.79],[-7.79,95.09],[-13.48,92.81],[-54.18,75.21]]

export function schuetzenAxis(roads,project,national) {
  const segments=new Set()
  for(const chain of [east,west]) {
    const nodes=chain.map(project)
    for(let i=1;i<nodes.length;i++) {
      const a=String(nodes[i-1]),b=String(nodes[i])
      const seg=roads.find(r=>r.kind==='minor'&&(
        String(r.p[0])===a&&String(r.p[1])===b || String(r.p[0])===b&&String(r.p[1])===a))
      if(!seg||national.segments.has(seg)) throw Error('Schützenstrasse nach Kartenimport prüfen bei '+chain[i])
      segments.add(seg)
    }
  }
  // x bleibt die Ostkoordinate, d ist der Versatz nach Süden. So treffen
  // Parzellengrenzen und Einfahrten auch im Knick am selben Punkt zusammen.
  const nodes=[...east,[287.74,150.84],...west]
  const frame=elevation(project([0,0]),project([0,1]))
  function south(x) {
    let i=1
    while(i<nodes.length-1&&x<nodes[i][0]) i++
    const [a,b]=nodes[i-1],[u,v]=nodes[i]
    return b+(x-a)*(v-b)/(u-a)
  }
  const at=(x,d=0)=>frame.point(south(x)+d,x)
  function local([x,z]) {
    const [u,v]=frame.local([x,0,z])
    return [v,u-south(v)]
  }
  const eastArm=elevation(national.centre,national.at(150.17,12))
  const westArm=elevation(national.centre,national.at(151.59,-12))
  return {at,local,segments,nodes,eastArm,westArm}
}

// Die schmalen, im Strassenraum eingefassten Jungbäume sind von der
// älteren Reihe hinter dem Fussweg getrennt. Gleiche Anker wie die Stützen.
export const treePits=[[119,-4.26],[98,-4.26],[79,-4.26],[44,4.24],[24,4.24]]

export function schuetzenTrees({at,local},trees) {
  const nearby=[]
  for(const tree of trees) {
    const [x,d]=local(tree)
    if(x< -53||x>675||Math.abs(d)>22) continue
    nearby.push(tree)
  }
  // Einzelne generalisierte Bestandspositionen in Zufahrten, in der
  // Wartehalle oder im Zaun an der Gutenbergstrasse seitlich versetzen.
  for(const [x,d,u,v,h] of [
    [660.92,3.33,661,4.91,7.4],[537.28,5.78,540,8.69,10],
    [518,5.64,519.8,8.37,10],[14.78,7.99,14.38,9.18,11.5],
    [530.91,-10.07,534,-7.73,8.7],[522.88,-10.09,525,-12.2,9.3],
    [447.31,5.3,440,8.1,12],[438.58,-8.48,434,-7.46,11],
    [359.42,8.09,364,10,12],[350.14,-12.19,344.8,-12.4,13],
    [346.65,-6.28,344,-6.54,8],[313.65,8.85,310,9.1,14],
    [229.87,-13.53,225,-12.4,11],[163.44,5.73,165,6.25,5.3],
    [66.49,-9.04,69,-10.6,10],[-12.84,-7.91,-15.7,-8,5.7]
  ]) {
    const [a,b]=at(x,d)
    const tree=nearby.find(p=>Math.hypot(p[0]-a,p[1]-b)<.03)
    if(tree) Object.assign(tree,at(u,v),{height:h,species:'Maple3'})
  }
  // Bereits gestaltete Bäume an den Anschlüssen einschliesslich der
  // beiden hohen Koniferen gegenüber der Einmündung bleiben unverändert.
  for(const pt of nearby) {
    if(pt.height) continue
    const [x,d]=local(pt)
    if(x>470&&Math.abs(d)<11) Object.assign(pt,{height:x>550?8.9:10,species:'Maple3',avenue:x>550})
    if(x<470&&x>304&&Math.abs(d)<14) {
      const pine=x<345&&d>0||x>380&&x<390
      Object.assign(pt,{height:pine?16:12.7,species:pine?'Pine1':'Maple3'})
    }
    if(x>63&&x<134&&d<0&&d> -12) Object.assign(pt,{height:x>122?6.7:11.3,species:'Maple3'})
    if(x<16&&x> -14&&d>5&&d<21) Object.assign(pt,{height:x>8?11.5:12.6,species:'Maple3'})
  }
  function tree(x,d,height,species='Maple3',avenue=false) {
    const p=at(x,d)
    if(nearby.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<(avenue?2.9:4.6))) return
    Object.assign(p,{height,species,avenue})
    trees.push(p)
    nearby.push(p)
  }
  for(const [x,d,h] of [[638,4.76,7.8],[614,-5.85,7.6],[584,-6.2,9.4],
    [485,-7.7,8.1],[221,8.6,5],[168,-7.8,5.4],[-43,5.8,4.7]])
    tree(x,d,h,'Maple1',true)
  for(const [x,d,h,pine] of [[431,8,16],[420,8,15],[409,7.8,17],[398,8.5,14],
    [390,9,15],[378,8.8,14],[425,-8.2,11],[405,-8,13],
    [371,-8,14],[335,9,14],[329,12,13,true],[306,12,16],[249,-8,12.7],
    [404,16,17],[418,15,14],[386,16,16],[430,17,18],
    [112,-15,13],[89,-9.6,14.5]]) tree(x,d,h,pine?'Pine1':'Maple3')
  for(const [x,d] of treePits) tree(x,d,5.4,'Maple1',true)
}
