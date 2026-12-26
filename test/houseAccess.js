import assert from 'node:assert/strict'
import { BODY, HEIGHT } from '../src/player.js'
import { contains } from '../src/collision.js'
// Raster nur für diesen Test. Die Blockierung entspricht dem Radius der
// Spielfigur an allen Wänden, Zargen, Türblättern und Einrichtungsstücken.
function blocked(p,x,z) {
  for(let i=0,j=p.length-1;i<p.length;j=i++) {
    const [a,b]=p[j],dx=p[i][0]-a,dz=p[i][1]-b
    const t=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)))
    if((x-a-t*dx)**2+(z-b-t*dz)**2<BODY*BODY) return true
  }
  return contains(p,x,z)
}

export function flood(obstacles,y,{left,top,stride,rows,startAt,exclude}) {
  // 20 Abtastungen pro Meter, inklusive Kellerabteile und Rampe.
  const step=20
  const grid=new Uint8Array(stride*rows)
  const index=(x,z)=>Math.round((x-left)*step)+stride*Math.round((z-top)*step)
  for(const {p,base,top:high} of obstacles) {
    if(base>y+HEIGHT || high<y+.07) continue
    const xs=p.map(a=>a[0]),zs=p.map(a=>a[1])
    const x0=Math.max(0,Math.floor((-left+Math.min(...xs)-BODY)*step))
    const x1=Math.min(stride,Math.ceil((-left+Math.max(...xs)+BODY)*step))
    const z0=Math.max(0,Math.floor((-top+Math.min(...zs)-BODY)*step))
    const z1=Math.min(rows,Math.ceil((-top+Math.max(...zs)+BODY)*step))
    for(let v=z0;v<z1;v++) for(let u=x0;u<x1;u++)
      if(blocked(p,u/step+left,v/step+top)) grid[u+v*stride]=1
  }
  // Kein Abkürzen über die Deckenkanten, den Liftschacht oder das Freie.
  for(let v=0;v<rows;v++) for(let u=0;u<stride;u++) {
    const x=u/step+left,z=v/step+top
    if(!u||!v||u===stride-1||v===rows-1 || exclude(x,z,y)) grid[u+v*stride]=1
  }
  const start=index(...startAt)
  assert.equal(grid[start],0)
  const stack=[start]
  grid[start]=2
  while(stack.length) {
    const pos=stack.pop()
    for(const next of [pos+1,pos-1,pos+stride,pos-stride]) if(!grid[next]) {
      grid[next]=2
      stack.push(next)
    }
  }
  return (x,z)=>grid[index(x,z)]===2
}

export function point(door,u,v) {
  const {x,z,y,yaw}=door,c=Math.cos(yaw),s=Math.sin(yaw)
  return {x:x+u*c+v*s,z:z-u*s+v*c,y,yaw:v>0?yaw:yaw+Math.PI}
}
