import { BODY, HEIGHT, RADIUS } from './player.js'
import { centre } from './area.js'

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
  add(p,top,base=0) {
    const xs = p.map(pt=>pt[0]), zs = p.map(pt=>pt[1])
    const object = {p,top,base}
    const keys=[]
    // Index every cell within reach of either body or camera.
    for (let i=Math.floor((Math.min(...xs)-6)/10);i<=Math.floor((Math.max(...xs)+6)/10);i++)
      for (let j=Math.floor((Math.min(...zs)-6)/10);j<=Math.floor((Math.max(...zs)+6)/10);j++) {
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

  resolve(pos, oldY, v) {
    let floor = 0
    const obstacles = this.nearby(pos)
    for (let pass=0;pass<2;pass++) {
      const x = pos.x-centre[0], z = pos.z-centre[1]
      const distance = Math.hypot(x,z)
      if (distance>RADIUS) {
        pos.x = centre[0]+x*RADIUS/distance
        pos.z = centre[1]+z*RADIUS/distance
      }
      for (const {p,top,base} of obstacles) {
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
        if (oldY>=top-.002 && v.y<=0) {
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
    if (pos.y>floor) return false
    pos.y=floor
    v.y=0
    return true
  }

  cameraDistance(o,d,limit) {
    if (d.y<0) limit=Math.min(limit,(.19-o.y)/d.y)
    for (const {p,base,top} of this.nearby(o)) {
      if (Math.max(o.y,o.y+limit*d.y)<base || Math.min(o.y,o.y+limit*d.y)>top) continue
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
    return Math.max(.08,limit-.18)
  }
}
