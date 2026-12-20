import { BODY, HEIGHT, RADIUS } from './player.js'
import { centre } from './area.js'
import { roadHeight } from './underpass.js'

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
  add(p,top,base=0,owner=null,step=false) {
    const xs = p.map(pt=>pt[0]), zs = p.map(pt=>pt[1])
    const object = {p,top,base,owner,step}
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
    for(const u of [-w,w]) for(const v of [-d,d]) {
      const dx=x+u*c+v*s-centre[0], dz=z-u*s+v*c-centre[1]
      if(dx*dx+dz*dz>RADIUS*RADIUS) return false
    }
    for(const {p,base,top,owner} of this.nearby({x,z})) {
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
      for (const {p,top,base,step} of obstacles) {
        if (pos.y>top || pos.y+HEIGHT<base) continue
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
        if ((oldY>=top-.002 || step && grounded && oldY>=top-.17) && v.y<=0) {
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
    floor=Math.max(floor,roadHeight(pos.x,pos.z,oldY))
    // Bergab auf der Rampe bleiben, beim Sprung frei fliegen.
    if (pos.y>floor && !(grounded && floor<0 && v.y<=0 && oldY-floor<.012)) return false
    pos.y=floor
    v.y=0
    return true
  }

  cameraDistance(o,d,limit) {
    const floor=roadHeight(o.x,o.z,o.y)
    if (floor<0 && d.y<.12) {
      for(let t=.12;t<limit;t+=.12) {
        if(o.y+t*d.y<roadHeight(o.x+t*d.x,o.z+t*d.z,o.y)+.19) {
          limit=t
          break
        }
      }
    } else if (d.y<0) limit=Math.min(limit,(.19-o.y)/d.y)
    return Math.max(.08,this.rayDistance(o,d,limit,null,false)-.18)
  }

  rayDistance(o,d,limit,ignore=null,checkOrigin=true) {
    for (const {p,base,top,owner} of this.nearby(o)) {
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
