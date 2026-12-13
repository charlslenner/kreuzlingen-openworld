import clipping from 'polygon-clipping'

// All tile coordinates are global Web Mercator tile units, including the
// source buffer. Rejoin fragments before transforming and rounding to LV95.
export function box(p) {
  const xs=p.map(q=>q[0]), ys=p.map(q=>q[1])
  return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]
}

export function signedArea(p) {
  let sum=0
  for(let i=0,j=p.length-1;i<p.length;j=i++) sum+=p[j][0]*p[i][1]-p[i][0]*p[j][1]
  return sum/2
}

export function joinBuildings(records) {
  const result=[], border=[]
  for(const record of records) {
    const [x,y]=record.tile
    const [l,t,r,b]=box(record.p)
    // A fragment entirely within the buffer belongs to another tile.
    if(r<=x || b<=y || l>=x+1 || t>=y+1) continue
    if(l>x && r<x+1 && t>y && b<y+1) result.push(record)
    else border.push(record)
  }
  // Source tiles provide overlapping copies, sometimes with one copy cut
  // short at the buffer edge. Join only pieces with significant shared area.
  for (let i=0;i<border.length;i++) {
    const a=border[i]
    for (let j=i+1;j<border.length;j++) {
      const b=border[j]
      if (a.tile===b.tile || a.h!==b.h) continue
      const [l,t,r,d]=box(a.p), [L,T,R,D]=box(b.p)
      if (r<=L || d<=T || R<=l || D<=t) continue
      const overlap=clipping.intersection([a.p],[b.p])
      if (!overlap.some(([p])=>Math.abs(signedArea(p))>2/4096**2)) continue
      const union=clipping.union([a.p],[b.p])
      if(union.length!==1) continue
      a.p=union[0][0].slice(0,-1)
      border.splice(j--,1)
    }
    result.push(a)
  }
  return result
}

// Clip a buffered road segment to its source tile (Liang–Barsky).
export function trim(a,b,[x,y]) {
  let start=0,end=1
  for (const [axis,min] of [[0,x],[1,y]]) {
    const d=b[axis]-a[axis]
    if(!d) {
      if(a[axis]<min || a[axis]>=min+1) return
      continue
    }
    const t=(min-a[axis])/d, u=(min+1-a[axis])/d
    start=Math.max(start,Math.min(t,u))
    end=Math.min(end,Math.max(t,u))
  }
  if(end-start<1e-9) return
  return [start,end].map(t=>a.map((v,i)=>v+t*(b[i]-v)))
}

export function snapSeams() {
  const ends=[]
  return pt=>{
    if(!pt.some(v=>Math.abs(v-Math.round(v))<1e-9)) return pt
    const existing=ends.find(p=>Math.hypot(pt[0]-p[0],pt[1]-p[1])<2/4096)
    if(existing) return existing
    ends.push(pt)
    return pt
  }
}

export function inside(p,[x,z]) {
  let hit=false
  for(let i=0,j=p.length-1;i<p.length;j=i++) {
    const [a,b]=p[i],[c,d]=p[j]
    if((b>z)!==(d>z) && x<(c-a)*(z-b)/(d-b)+a) hit=!hit
  }
  return hit
}

// Split OSM streets at the Swiss outline, keeping only the German parts.
export function outside(a,b,rings) {
  const dx=b[0]-a[0], dz=b[1]-a[1], cuts=[0,1]
  for(const ring of rings) for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const x=ring[j][0]-a[0],z=ring[j][1]-a[1]
    const u=ring[i][0]-ring[j][0],v=ring[i][1]-ring[j][1]
    const det=dx*v-dz*u
    if(!det) continue
    const t=(x*v-z*u)/det, s=(x*dz-z*dx)/det
    if(t>0 && t<1 && s>=0 && s<=1) cuts.push(t)
  }
  const at=t=>[a[0]+dx*t,a[1]+dz*t].map(v=>Math.round(100*v)/100)
  const parts=[]
  cuts.sort((a,b)=>a-b)
  for(let i=1;i<cuts.length;i++) {
    const mid=at((cuts[i-1]+cuts[i])/2)
    if(!rings.some(r=>inside(r,mid))) parts.push([at(cuts[i-1]),at(cuts[i])])
  }
  return parts
}
