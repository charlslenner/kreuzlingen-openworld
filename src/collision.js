import { DYNAMICS } from './config.js'
import { BODY, HEIGHT, RADIUS } from './player.js'
import { deckOffset } from './bridges.js'
import { terrain } from './terrain.js'
import { centre, country } from './area.js'
import { floorHeight } from './roadSurface.js'
import { limitToDreispitz } from './dreispitzBoundary.js'
import { limitToEgelsee } from './egelseeSite.js'
import { limitToMotorway, motorwayFits } from './a7.js'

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

function limitOnFoot(pos) {
  const x=pos.x-centre[0],z=pos.z-centre[1]
  const distance=Math.hypot(x,z),excess=distance-RADIUS
  if(excess<=0 || limitToDreispitz(pos,excess) || limitToEgelsee(pos,excess) || limitToMotorway(pos,BODY)) return
  pos.x=centre[0]+x*RADIUS/distance
  pos.z=centre[1]+z*RADIUS/distance
}

export class CollisionWorld {
  cells = new Map()
  add(p,top,base=0,owner=null,step=false,anchor,absolute=false,mobile=dynamic(owner),glass=false) {
    const xs = p.map(pt=>pt[0]), zs = p.map(pt=>pt[1])
    const object = {p,top,base,owner,step,anchor,absolute,mobile,glass,
      left:Math.min(...xs)-BODY,right:Math.max(...xs)+BODY,
      near:Math.min(...zs)-BODY,far:Math.max(...zs)+BODY}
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
  box(x,z,w,d,h,base=0,glass=false) { return this.add(rectangle(x,z,w,d),h,base,null,false,undefined,false,false,glass) }

  nearby(pos) {
    return this.cells.get(Math.floor(pos.x/10)+','+Math.floor(pos.z/10)) || []
  }

  // Oriented box against arbitrary, including concave, footprint rings.
  // Test the corners against the playable circle and intersect each edge
  // with both slabs in box-local coordinates. A containing ring has no crossing.
  clearBox(x,z,yaw,w,d,height,ignore=null,y=0,staticOnly=false,motion=null) {
    const c=Math.cos(yaw), s=Math.sin(yaw)
    if(!country.fits(x,z,yaw,w,d) && !motorwayFits(x,z,yaw,w,d,y)) return false
    const deck=deckOffset(x,z)
    if(deck>0 && deck>y+.38 && deck-.32<y+height) return false
    let hit=false
    const ground=terrain(x,z)
    const radius=Math.hypot(w,d)
    for(const obj of this.nearby({x,z})) {
      if(staticOnly && obj.mobile) continue
      if(!obj.mobile && (x+radius<obj.left || x-radius>obj.right || z+radius<obj.near || z-radius>obj.far)) continue
      const {p,owner}=obj
      const delta=obj.anchor===undefined?0:obj.anchor-ground
      const top=obj.top+delta,base=obj.absolute||obj.base>0?obj.base+delta:obj.base
      if(base>=y+height || top<=y || (ignore && owner===ignore)) continue
      // Ein kippender Wagen hat keine rollenden Räder am untersten Punkt.
      // Seine Bodenfreiheit darf eine massive Wand nicht zum Randstein machen.
      const low=motion && !motion.rollover && !owner && base-y<=.04 && top-y<=DYNAMICS.maxStep
      if(low && top-y<=DYNAMICS.easyStep) continue
      const last=p[p.length-1]
      let a=(last[0]-x)*c-(last[1]-z)*s, b=(last[0]-x)*s+(last[1]-z)*c
      for(const pt of p) {
        const u=(pt[0]-x)*c-(pt[1]-z)*s, v=(pt[0]-x)*s+(pt[1]-z)*c
        if(Math.min(a,u)<=w && Math.max(a,u)>=-w && Math.min(b,v)<=d && Math.max(b,v)>=-d) {
          const dx=u-a, dz=v-b
          if(Math.abs(a*dz-b*dx)<=w*Math.abs(dz)+d*Math.abs(dx)) {
            if(!motion) return false
            const info=motion.contactInfo
            if(contactEdge(info,a,b,u,v,w,d,c,s,x,z,motion,low,top-y)) hit=true
          }
        }
        a=u
        b=v
      }
      if(!low && contains(p,x,z)) return false
    }
    return !hit
  }

  // Kontakt eines runden Reifens mit der erhöhten Fläche oder deren
  // Rand. Das Rad beginnt bereits vor der senkrechten Kante zu steigen.
  wheelRise(x,z,y,radius) {
    let height=0
    const ground=terrain(x,z)
    for(const obj of this.nearby({x,z})) {
      if(obj.owner) continue
      const delta=obj.anchor===undefined?0:obj.anchor-ground
      const rise=obj.top+delta-y
      if(rise<=height || rise>DYNAMICS.maxStep ||
         (obj.absolute || obj.base>0?obj.base+delta:obj.base)>y+.04) continue
      const ring=obj.p
      if(contains(ring,x,z)) {
        height=rise
        continue
      }
      let distance=radius**2
      for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
        const a=ring[j],b=ring[i],dx=b[0]-a[0],dz=b[1]-a[1]
        const u=x-a[0],v=z-a[1]
        const t=Math.max(0,Math.min(1,(u*dx+v*dz)/(dx*dx+dz*dz||1)))
        distance=Math.min(distance,(u-t*dx)**2+(v-t*dz)**2)
      }
      if(distance<radius**2) height=Math.max(height,rise+Math.sqrt(radius**2-distance)-radius)
    }
    return height
  }

  resolve(pos, oldY, v, grounded=false) {
    let floor = -Infinity
    const obstacles = this.nearby(pos)
    for (let pass=0;pass<2;pass++) {
      limitOnFoot(pos)
      for (const obj of obstacles) {
        if(!obj.mobile && (pos.x<obj.left || pos.x>obj.right || pos.z<obj.near || pos.z>obj.far)) continue
        if(obj.owner?.vehicleOnly) continue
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
    limitOnFoot(pos)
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
  sight(o,d,limit,ignore=null,checkOrigin=true,vision=null) {
    const p={x:o.x,y:o.y-terrain(o.x,o.z),z:o.z}
    const dir={x:d.x,y:0,z:d.z}
    for(let t=0;t<limit;) {
      const n=Math.min(limit,t+.5),x=o.x+n*d.x,z=o.z+n*d.z
      const y=o.y+n*d.y-terrain(x,z)
      const deck=deckOffset(x,z)
      if((deck>0 && y>=deck-.4 && y<deck+.19) || y<floorHeight(x,z,p.y)+.19) return t
      dir.y=(y-p.y)/(n-t)
      const hit=this.rayDistance(p,dir,n-t,ignore,checkOrigin,vision)
      if(hit<n-t) return t+hit
      p.x=x;p.z=z;p.y=y
      t=n
    }
    return limit
  }

  rayDistance(o,d,limit,ignore=null,checkOrigin=true,vision=null) {
    const ground=terrain(o.x,o.z)
    for (const obj of this.nearby(o)) {
      if(!obj.mobile && (o.x+limit<obj.left || o.x-limit>obj.right || o.z+limit<obj.near || o.z-limit>obj.far)) continue
      if(obj.owner?.vehicleOnly) continue
      const {p,owner}=obj
      const delta=obj.anchor===undefined?0:obj.anchor-ground
      const top=obj.top+delta,base=obj.absolute||obj.base>0?obj.base+delta:obj.base
      if(ignore && owner===ignore) continue
      // Nur der Blick durch die Scheibe ist frei. Kamera und Faust
      // benutzen weiterhin den vollen Körper. Im Auto am Sitz beginnen.
      if(vision && (obj.glass || owner && owner===vision.self)) continue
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

// Dynamische Körper bleiben für Fusswege, Kamera und Türraum im Raster.
// Der Fahrschritt behandelt sie separat über den beidseitigen Impuls.
function dynamic(owner) {
  return !!(owner?.spec || owner?.pose && owner.route)
}

// Endliche Kante gegen orientiertes Rechteck. Neben der Kantennormalen
// werden beide Fahrzeugachsen benötigt, etwa an einer schmalen Stütze.
// Massgebend ist die Trennachse vor dem Eindringen, nicht die Richtung
// zur nächsten Ecke nach der Bewegung.
function contactEdge(hit,a,b,u,v,w,d,c,s,x,z,motion,low,rise) {
  const du=u-a,dv=v-b,len=Math.hypot(du,dv)
  if(!len) return false
  const offsetX=x-motion.position.x,offsetZ=z-motion.position.z
  const dx=c*offsetX-s*offsetZ,dz=s*offsetX+c*offsetZ
  const side=a*dv-b*du>0?-1:1
  let nx=side*dv/len,nz=-side*du/len
  let depth=w*Math.abs(nx)+d*Math.abs(nz)+a*nx+b*nz
  const sx=a+u>0?-1:1,sz=b+v>0?-1:1
  const px=w+Math.max(a*sx,u*sx),pz=d+Math.max(b*sz,v*sz)
  if(px<depth || px+sx*dx<0 && depth+nx*dx+nz*dz>=0) { depth=px;nx=sx;nz=0 }
  if(pz<depth || pz+sz*dz<0 && depth+nx*dx+nz*dz>=0) { depth=pz;nx=0;nz=sz }
  if(low) {
    // Streift nur die Reifenflanke eine hohe Kante, führt diese den
    // Wagen. Beim Überqueren zählt das Tempo quer zur Kante.
    const across=Math.abs((nx*c+nz*s)*hit.vx+(nz*c-nx*s)*hit.vz)
    const speed=Math.hypot(hit.vx,hit.vz)
    const tyre=motion.spec.tyreRadius
    const strength=Math.min(1,across/(motion.spec.riderHeight?16:12))
    const limit=DYNAMICS.mediumStep+strength*Math.max(0,tyre-.21)
    if(depth>.11 || rise<=limit && (speed<.5 || across>.17*speed || across>.8)) return false
  }
  if(!hit.depth || depth<hit.depth) {
    // Eine fast quer stehende Wand belastet die ganze überdeckte Front.
    // Mit zunehmendem Tiefenunterschied wandert der Hebel zur ersten Ecke.
    // Bei einem Pfosten bleibt er auf dessen schmaler Kontaktfläche.
    const left=Math.max(-w,Math.min(a,u)),right=Math.min(w,Math.max(a,u))
    const span=Math.max(0,right-left)
    const spread=span>0?Math.abs(dv/du)*span:Infinity
    const taper=Math.max(0,1-spread/.65)
    const share=taper*taper*(3-2*taper)*Math.abs(nz)
    const cx=share*(left+right)/2-(1-share)*Math.sign(nx)*w
    const cz=Math.abs(nz)>.001?-Math.sign(nz)*d:0
    const fraction=Math.max(0,Math.min(1,((cx-a)*du+(cz-b)*dv)/(len*len)))
    const q=a+fraction*du,r=b+fraction*dv
    hit.depth=Math.max(1e-7,depth)
    hit.nx=nx*c+nz*s
    hit.nz=nz*c-nx*s
    hit.x=x+q*c+r*s
    hit.z=z+r*c-q*s
    hit.rise=rise
    hit.frontAlignment=Math.abs(nz)
    hit.frontCoverage=span/(2*w)
    hit.restitution=low?.03:len<.7?.048:DYNAMICS.wallBounce
    hit.material=low?'kerb':len<.7?'post':'wall'
  }
  return true
}
