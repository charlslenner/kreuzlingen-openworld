import { BODY, HEIGHT, RADIUS } from './player.js'
import { deckOffset } from './bridges.js'
import { terrain } from './terrain.js'
import { centre, country } from './area.js'
import { floorHeight } from './roadSurface.js'

export function contains(p, x, z) {
  let inside = false
  for (let i=0, j=p.length-1; i<p.length; j=i++) {
    const [a,b] = p[i], [c,d] = p[j]
    if ((b>z)!==(d>z) && x<(c-a)*(z-b)/(d-b)+a) inside = !inside
  }
  return inside
}

export function rectangle(x,z,w,d) {
  return [[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]]
}

export class CollisionWorld {
  cells = new Map()
  add(p,top,base=0,owner=null,step=false,anchor,absolute=false) {
    const xs = p.map(pt=>pt[0]), zs = p.map(pt=>pt[1])
    const object = {p,top,base,owner,step,anchor,absolute}
    const keys=[]
    // Index every cell within reach of either body or camera.
    for (let i=Math.floor((Math.min(...xs)-9)/10);i<=Math.floor((Math.max(...xs)+9)/10);i++)
      for (let j=Math.floor((Math.min(...zs)-9)/10);j<=Math.floor((Math.max(...zs)+9)/10);j++) {
        const key = i+','+j
        keys.push(key)
        if (!this.cells.has(key)) this.cells.set(key,[])
        this.cells.get(key).push(object)
      }
    // Release only this object, even when permanent shop walls share a cell.
    return () => {
      for(const key of keys) {
        const cell=this.cells.get(key)
        const index=cell?.indexOf(object)
        if(index>=0) cell.splice(index,1)
        if(cell?.length===0) this.cells.delete(key)
      }
    }
  }
  box(x,z,w,d,h,base=0) { return this.add(rectangle(x,z,w,d),h,base) }

  nearby(pos) {
    return this.cells.get(Math.floor(pos.x/10)+','+Math.floor(pos.z/10)) || []
  }

  // Oriented box against arbitrary, including concave, footprint rings.
  // Test the corners against the playable circle and intersect each edge
  // with both slabs in box-local coordinates. A containing ring has no crossing.
  clearBox(x,z,yaw,w,d,height,ignore=null,y=0) {
    const c=Math.cos(yaw), s=Math.sin(yaw)
    if(!country.fits(x,z,yaw,w,d)) return false
    const deck=deckOffset(x,z)
    if(deck>0 && deck>y+.38 && deck-.32<y+height) return false
    for(const obj of this.nearby({x,z})) {
      const {p,owner}=obj
      const delta=obj.anchor===undefined?0:obj.anchor-terrain(x,z)
      const top=obj.top+delta,base=obj.absolute||obj.base>0?obj.base+delta:obj.base
      if(base>=y+height || top<=y || (ignore && owner===ignore)) continue
      const last=p[p.length-1]
      let a=(last[0]-x)*c-(last[1]-z)*s, b=(last[0]-x)*s+(last[1]-z)*c
      for(const pt of p) {
        const u=(pt[0]-x)*c-(pt[1]-z)*s, v=(pt[0]-x)*s+(pt[1]-z)*c
        if(Math.min(a,u)<=w && Math.max(a,u)>=-w && Math.min(b,v)<=d && Math.max(b,v)>=-d) {
          const dx=u-a, dz=v-b
          if(!dx || !dz) return false
          const t1=(-w-a)/dx, t2=(w-a)/dx, t3=(-d-b)/dz, t4=(d-b)/dz
          if(Math.max(0,Math.min(t1,t2),Math.min(t3,t4))<=
            Math.min(1,Math.max(t1,t2),Math.max(t3,t4))) return false
        }
        a=u
        b=v
      }
      if(contains(p,x,z)) return false
    }
    return true
  }

  // Nächste streifende Fläche des orientierten Fahrzeugs. Das Ergebnis
  // ist nur ein Vorschlag und wird mit der gesamten Fahrzeugfläche geprüft.
  slideVector(pos,yaw,w,d,dx,dz,height,ignore,out) {
    const c=Math.cos(yaw),s=Math.sin(yaw),step=Math.hypot(dx,dz)
    let best=step+.001
    for(const obj of this.nearby(pos)) {
      if(ignore && obj.owner===ignore) continue
      const delta=obj.anchor===undefined?0:obj.anchor-terrain(pos.x,pos.z)
      if(obj.base+delta>=pos.y+height || obj.top+delta<=pos.y) continue
      const ring=obj.p
      for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
        const [x,z]=ring[j],u=ring[i][0]-x,v=ring[i][1]-z,length=Math.hypot(u,v)
        if(length<.001) continue
        const a=u/length,b=v/length
        const along=(pos.x-x)*a+(pos.z-z)*b
        const ab=Math.abs(a*c-b*s),ac=Math.abs(a*s+b*c)
        if(along< -w*ab-d*ac || along>length+w*ab+d*ac) continue
        const distance=(pos.x-x)*b-(pos.z-z)*a
        const gap=Math.abs(distance)-w*ac-d*ab
        const normal=dx*b-dz*a
        if(gap<-.001 || gap>=best || normal*distance>=0 || Math.abs(normal)>step*.6) continue
        const forward=dx*a+dz*b
        out.set(a*forward,0,b*forward)
        best=gap
      }
    }
    return best<step+.001
  }

  resolve(pos, oldY, v, grounded=false) {
    let floor = -Infinity
    const obstacles = this.nearby(pos)
    for (let pass=0;pass<2;pass++) {
      const x = pos.x-centre[0], z = pos.z-centre[1]
      const distance = Math.hypot(x,z)
      if (distance>RADIUS) {
        pos.x = centre[0]+x*RADIUS/distance
        pos.z = centre[1]+z*RADIUS/distance
      }
      for (const obj of obstacles) {
        const {p,step}=obj
        const delta=obj.anchor===undefined?0:obj.anchor-terrain(pos.x,pos.z)
        const top=obj.top+delta,base=obj.absolute||obj.base>0?obj.base+delta:obj.base
        const walking=step && grounded && v.y<=0
        if (pos.y>top+(walking?.32:0) || pos.y+HEIGHT<base) continue
        let min=Infinity, nx=0, nz=0
        for (let i=0,j=p.length-1;i<p.length;j=i++) {
          const a=p[j], b=p[i], dx=b[0]-a[0], dz=b[1]-a[1]
          const t = Math.max(0,Math.min(1, ((pos.x-a[0])*dx+(pos.z-a[1])*dz)/(dx*dx+dz*dz || 1)))
          const u=pos.x-a[0]-dx*t, w=pos.z-a[1]-dz*t
          const d = u*u+w*w
          if (d<min) { min=d; nx=u; nz=w }
        }
        const inside = contains(p,pos.x,pos.z)
        if (!inside && min>=BODY*BODY) continue
        // Bei kurzen Tritten überlappt der Körper mehrere Stufen.
        // Die Fussposition bestimmt die Standhöhe, nicht der äussere Radius.
        if(step && !inside) continue
        if ((oldY>=top-.002 || walking && oldY>=top-.32) && v.y<=0) {
          floor=Math.max(floor,top)
        } else if (oldY+HEIGHT<=base+.002 && v.y>=0) {
          pos.y=base-HEIGHT
          v.y=0
        } else {
          const factor=(inside ? -BODY : BODY)/Math.sqrt(min || 1)-1
          pos.x+=nx*factor
          pos.z+=nz*factor
        }
      }
    }
    // A wall right on the circle may have pushed us outward on the last pass.
    const dx=pos.x-centre[0], dz=pos.z-centre[1], length=Math.hypot(dx,dz)
    if(length>RADIUS) {
      pos.x=centre[0]+dx*RADIUS/length
      pos.z=centre[1]+dz*RADIUS/length
    }
    const deck=deckOffset(pos.x,pos.z)
    if(deck>0 && deck>oldY+.38 && oldY+HEIGHT<=deck-.31 && pos.y+HEIGHT>deck-.32) {
      pos.y=deck-.32-HEIGHT
      v.y=0
    }
    floor=Math.max(floor,floorHeight(pos.x,pos.z,oldY))
    // Bergab auf der Rampe bleiben, beim Sprung frei fliegen.
    if (pos.y>floor && !(grounded && floor!==0 && v.y<=0 && oldY-floor<.38)) return false
    pos.y=floor
    v.y=0
    return true
  }

  cameraDistance(o,d,limit) {
    return Math.max(.08,this.sight(o,d,limit,null,false)-.18)
  }

  // Kamerastrahl in Szenenkoordinaten. Kurze Teilstücke in die örtlichen
  // Höhen der Kollisionskörper umrechnen, auch bei positivem Gefälle.
  sight(o,d,limit,ignore=null,checkOrigin=true) {
    const p={x:o.x,y:o.y-terrain(o.x,o.z),z:o.z}
    const dir={x:d.x,y:0,z:d.z}
    for(let t=0;t<limit;) {
      const n=Math.min(limit,t+.5),x=o.x+n*d.x,z=o.z+n*d.z
      const y=o.y+n*d.y-terrain(x,z)
      const deck=deckOffset(x,z)
      if((deck>0 && y>=deck-.4 && y<deck+.19) || y<floorHeight(x,z,p.y)+.19) return t
      dir.y=(y-p.y)/(n-t)
      const hit=this.rayDistance(p,dir,n-t,ignore,checkOrigin)
      if(hit<n-t) return t+hit
      p.x=x;p.z=z;p.y=y
      t=n
    }
    return limit
  }

  rayDistance(o,d,limit,ignore=null,checkOrigin=true) {
    for (const obj of this.nearby(o)) {
      const {p,owner}=obj
      const delta=obj.anchor===undefined?0:obj.anchor-terrain(o.x,o.z)
      const top=obj.top+delta,base=obj.absolute||obj.base>0?obj.base+delta:obj.base
      if(ignore && owner===ignore) continue
      if (Math.max(o.y,o.y+limit*d.y)<base || Math.min(o.y,o.y+limit*d.y)>top) continue
      if(checkOrigin && o.y>=base && o.y<=top && contains(p,o.x,o.z)) return 0
      if (d.y) {
        const t=((d.y>0 ? base : top)-o.y)/d.y
        if (t>0 && t<limit && contains(p,o.x+d.x*t,o.z+d.z*t)) limit=t
      }
      for (let i=0,j=p.length-1;i<p.length;j=i++) {
        const a=p[j], b=p[i], dx=b[0]-a[0], dz=b[1]-a[1]
        const det=d.x*dz-d.z*dx
        if (Math.abs(det)<1e-7) continue
        const x=a[0]-o.x, z=a[1]-o.z
        const t=(x*dz-z*dx)/det, u=(x*d.z-z*d.x)/det
        if (t>=0 && t<limit && u>=0 && u<=1 && o.y+d.y*t>=base && o.y+d.y*t<=top) limit=t
      }
    }
    return limit
  }
}
