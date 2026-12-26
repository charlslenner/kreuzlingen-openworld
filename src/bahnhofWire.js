import { bahnhof } from './area.js'

const {point,frame}=bahnhof
const mast=0x536066,zinc=0x788589,coal=0x393538,dark=0x27292a
const wireHeight=5.75,truss=7.58

// Ein Plan ersetzt die drei bisher unabhängig aufgebauten Portalreihen.
// Südliche Füsse seitlich vor der Stützmauer oder im Zwischenraum 1/2.
// Vor dem Abstellgleis bei s=227 trägt der breite Zwischenraum 2/3.
export const portals=[
  [-205,29,51.7],[-165,26.5,51.6],[-132,26.4,51.6],[-100,26.4,51.6],
  [-66,26.3,51.6],[-34,31.32,51.65],[-5,31.25,51.63],[24.4,31.22,51.6],
  [53.4,31.16,51.6],[82.4,31.1,51.55],[111.4,31.03,51.5],[134.8,31,51.2],
  [169.4,30.94,51.4],[198.4,30.89,51.4],[227.4,38.1,51.25],
  [256.4,27.65,50.65],[285.4,30.1,48.75],[315,31.05,46],[345,30.45,45],[361.9,30.45,45]
].map(([s,foot,north])=>({s,foot,north}))

function support(owner,s,d,h) {
  const [x,z]=point(s,d)
  const cell=owner(x,z)
  cell.streetObjects??=[]
  cell.streetObjects.push({
    solids:[{p:frame.rect(s,d,.4,.4),top:h}],
    draw(b,lod) {
      const f=frame.draw(b)
      b.pole(x,h/2,z,.13,h,mast)
      f.box(s,d,.16,.44,.44,.36,0xaeaaa0)
      if(!lod) {
        f.box(s,d,.362,.35,.35,.054,mast)
        for(const y of [1.13,5.89,7.58]) b.pole(x,y,z,.143,.062,zinc)
      }
    }
  })
}

function gantry(owner,rod,{s,foot,north},axes) {
  const first=axes[0],start=Math.min(foot,first-1.7)
  for(const d of [foot,north]) support(owner,s,d,8.53)
  // Ober- und Untergurt, gleiche rechteckige Felder wie in 20 und 21.
  const n=Math.ceil((north-start)/.92),step=(north-start)/n
  for(const h of [truss,truss+.63]) rod(s,start,h,s,north,h,.132,zinc,2,.09)
  for(let i=0;i<n;i++) {
    const v=start+i*step
    rod(s,v,truss,s,v,truss+.63,.102,zinc,1)
  }
  if(start<foot) rod(s,start,truss+.65,s,foot,8.5,.074,mast,1)
  for(const [i,v] of axes.entries()) {
    const side=i%2?1:-1,d=v+side*1.34
    rod(s,v,truss,s,v,7.02,.06,dark,2)
    for(const y of [7.21,7.29,7.37]) rod(s,v,y,s,v,y+.036,.125,coal,0)
    // Die beiden Streben tragen den seitlich isolierten Ausleger.
    for(const k of [-1,1]) rod(s,d+k*.22,truss,s,d,wireHeight+.09,.062,mast,1)
    rod(s,d-.145,6.97,s,d+.145,6.97,.043,zinc,1)
    rod(s,d,wireHeight+.09,s,v,wireHeight,.047,zinc,1)
    rod(s,d,wireHeight+.09,s,d-.43*side,wireHeight+.06,.084,coal,1)
    for(let j=1;j<=4;j++) {
      const u=d-.084*side*j
      rod(s,u,wireHeight+.07,s,u-.032*side,wireHeight+.07,.139,coal,0)
    }
  }
  // Schlanke Aufsätze für die Speiseleitung im Mittelbereich.
  const mid=38.8
  for(const k of [-1,1]) {
    rod(s,mid+k*.28,8.21,s,mid+k*.084,11.28,.054,mast,1)
    rod(s,mid+k*.86,11.28,s,mid+k*.86,10.69,.074,coal,1)
  }
  rod(s,mid-.91,11.28,s,mid+.91,11.28,.098,mast,1)
  for(let j=1;j<7;j++) {
    const w=.28-j*.028,h=8.21+.435*j
    rod(s,mid-w,h,s,mid+w,h,.062,mast,0)
  }
}

// Ein Fahrdraht pro Achse. Zwischen zwei Portalen hängen die Halter
// gleichmässig am durchhängenden Tragseil. An jedem Kartenknick teilen
// sich beide Nachbarstücke exakt denselben dreidimensionalen Endpunkt.
export function* wireSpans(tracks) {
  for(let i=1;i<portals.length;i++) {
    const left=portals[i-1].s,right=portals[i].s
    const n=Math.ceil((right-left)/6.8),step=(right-left)/n
    const height=s=>7.02-1.86*(s-left)*(right-s)/(right-left)**2
    for(const edge of tracks) {
      if(edge.a>=right||edge.b<=left) continue
      for(let j=0;j<n;j++) {
        const x=left+step*j,y=j===n-1?right:left+step*(j+1)
        const a=Math.max(edge.a,x),b=Math.min(edge.b,y)
        if(b-a>.0001) yield {edge,a,b,h:height(a),k:height(b),hanger:j!==0&&a===x}
      }
    }
  }
}

export function overhead(owner,rod,tracks,across) {
  for(const [i,p] of portals.entries()) {
    const axes=across(p.s).map(e=>e.at(p.s)).filter((v,j,list)=>!j||v-list[j-1]>.45)
    gantry(owner,rod,p,axes)
    if(i) for(const v of [37.94,39.66]) rod(portals[i-1].s,v,10.69,p.s,v,10.69,.028,coal,1)
  }
  for(const {edge,a,b,h,k,hanger} of wireSpans(tracks)) {
    const l=edge.at(a),r=edge.at(b)
    rod(a,l,wireHeight,b,r,wireHeight,.031,dark,2)
    rod(a,l,h,b,r,k,.024,coal,1)
    if(hanger) rod(a,l,wireHeight,a,l,h,.021,coal,1)
  }
}

// Westlich des Dachs steht das Signal zwischen Gleis 1 und 2. Ein zweites
// steht vor den östlichen Weichen. Schaltkästen ausserhalb der Gehstreifen.
export function equipment(owner,rod,across) {
  for(const [s,i,dir] of [[-43,0,-1],[222,2,1]]) {
    const a=across(s)
    const d=(a[i].at(s)+a[i+1].at(s))/2
    const cell=owner(...point(s,d))
    cell.streetObjects??=[]
    cell.streetObjects.push({
      solids:[{p:frame.rect(s,d,.46,.58),top:4.38}],
      draw(batch,lod) {
        const f=frame.draw(batch)
        f.box(s,d,2.19,.21,.19,4.38,zinc)
        f.box(s,d,.64,.36,.49,.83,0xa1a39e)
        f.box(s,d,3.66,.245,.64,1.13,0xbbbdba)
        f.box(s+.133*dir,d,3.66,.103,.56,1.05,dark)
        if(lod===2) return
        for(const [v,h] of [[0,3.93],[-.132,3.68],[.132,3.68],[0,3.37]]) {
          f.box(s+.194*dir,d+v,h,.048,.124,.124,h===3.93&&dir>0?0xe24127:0x494849)
          f.box(s+.24*dir,d+v,h+.081,.166,.176,.033,coal)
        }
      }
    })
  }
  for(const s of [-36,16,82,176]) {
    const pair=across(s)
    const d=(pair[0].at(s)+pair[1].at(s))/2+.33
    rod(s-.425,d,.142,s+.425,d,.142,.47,0x97958f,1,.31)
    rod(s-.46,d,.313,s+.46,d,.313,.51,zinc,0,.046)
  }
}
