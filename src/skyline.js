import { fadeSunShadows } from './shadowFade.js'
import * as T from 'three'
import { WORLD } from './config.js'
import { Batch } from './geometry.js'
import { drawBuildings, treeHeight } from './neighbourhood.js'
import { conform } from './conform.js'
import { canopy, shop } from './area.js'
import { terrain } from './terrain.js'

// Generische Fenster direkt auf der Wand. Eine Fensterperiode entspricht
// einem Geschoss und einer Spalte. Keine zweite Fläche im Tiefenpuffer.
const material=new T.MeshLambertMaterial({vertexColors:true})
material.onBeforeCompile=shader=>{
  fadeSunShadows(shader)
  shader.vertexShader='attribute vec2 grid; varying vec2 vGrid;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\nvGrid=grid;')
  shader.fragmentShader='varying vec2 vGrid;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 width = max(fwidth(vGrid)*0.55,vec2(0.001));
    if(vGrid.x>0.0 && vGrid.y>0.0) {
      vec2 edge=abs(fract(vGrid)-vec2(0.5,0.53));
      vec2 mask=1.0-smoothstep(vec2(0.21)-width,vec2(0.21)+width,edge);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.079,0.101,0.114),mask.x*mask.y);
    }
  `)
}

// Dieselben Fassadenfunktionen wie in der Mittelstufe. Bei Einzelbauten
// bleiben insbesondere die eigenen Prismen, Dachflächen und Fenster.
class SkylineBatch extends Batch {
  anchors=[]
  grids=[]

  plasterFrom() {}
  plant() {}
  oval() {}
  hedge() {}
  pole(x,y,z,r,h,color) {
    if(r>=.13 && h>=2) super.box(x,y,z,2*r,h,2*r,color)
  }
  box(x,y,z,w,h,d,color,yaw=0,tilt=0) {
    // Stäbe und kleine Beschläge entfallen. Flache Fronten brauchen
    // nur die Vorderseite an der ursprünglichen Aussenkante.
    if(Math.max(w*h,h*d,w*d)<1.2) return
    if(d<.26 && !tilt && w*h>1) {
      super.face(x+Math.sin(yaw)*d/2,y,z+Math.cos(yaw)*d/2,w,h,color,yaw)
    } else super.box(x,y,z,w,h,d,color,yaw,tilt)
  }
  face(x,y,z,w,h,color,yaw) {
    if(w*h>=.65 && Math.min(w,h)>.14) super.face(x,y,z,w,h,color,yaw)
  }
  glass(...args) { this.face(...args) }

  windowGrid(start,columns,floors,height) {
    if(columns) this.grids.push({start,columns,scale:floors/height})
  }

  flush(scene) {
    if(!this.positions.length) return
    const grid=new Float32Array(this.positions.length/3*2)
    for(const {start,columns,scale} of this.grids) {
      // Batch.prism schreibt pro Kante zwei Dreiecke in beiden Umlaufsinnen.
      const p=this.positions
      for(let i=start;i<start+18;i+=3) {
        grid[i/3*2]=p[i]===p[start] && p[i+2]===p[start+2]?0:columns
        grid[i/3*2+1]=p[i+1]*scale
      }
    }
    const mesh=super.flush(scene,true,material)
    mesh.geometry.setAttribute('grid',new T.BufferAttribute(grid,2))
    conform(mesh,this.anchors)
    // Erst nach der Geländeanpassung quantisieren. Die Position bleibt exakt.
    const g=mesh.geometry
    for(const [name,Type,range] of [['normal',Int8Array,127],['color',Uint8Array,255]]) {
      const values=g.attributes[name].array
      const compact=new Type(values.length)
      for(let i=0;i<values.length;i++) compact[i]=Math.round(values[i]*range)
      g.setAttribute(name,new T.BufferAttribute(compact,3,true))
    }
    return mesh
  }
}

// Geschlossenes Geländeraster ohne Leinwand, Schilder oder Strassenmobiliar.
// Die 2-m-Randpunkte treffen auch die feinste benachbarte Bodenkachel.
function backdrop(batch,{left,top,roads,visibleRoads=roads}) {
  const {chunk,skylineStep:step}=WORLD
  const points=[],indices=[],start=batch.positions.length
  function vertex(x,z) {
    return points.push([x,terrain(x,z),z])-1
  }
  for(let z=top;z<top+chunk;z+=step) for(let x=left;x<left+chunk;x+=step) {
    const r=x+step,b=z+step
    const a=vertex(x,z),c=vertex(x,b),d=vertex(r,b),e=vertex(r,z)
    if(x>left && z>top && r<left+chunk && b<top+chunk) {
      indices.push(a,c,e,c,d,e)
      continue
    }
    const middle=vertex(x+step/2,z+step/2)
    function side(from,to,edge,dx,dz) {
      const [u,,v]=points[from]
      if(edge) for(let k=2;k<step;k+=2) {
        const next=vertex(u+k*dx,v+k*dz)
        indices.push(middle,from,next)
        from=next
      }
      indices.push(middle,from,to)
    }
    side(a,c,x===left,0,1)
    side(c,d,b===top+chunk,1,0)
    side(d,e,r===left+chunk,0,-1)
    side(e,a,z===top,-1,0)
  }
  batch.triangles(points,indices,0x758651)
  // Strassen über die Kachelgrenze weiterführen, ohne zweite Bodenfläche.
  const asphalt=new T.Color(0x626262)
  for(const {kind,p:[[x,z],[u,v]]} of visibleRoads) {
    const minor=kind==='minor' && roads!==visibleRoads
    if(!minor && !['primary','secondary','motorway'].includes(kind)) continue
    const dx=u-x,dz=v-z,length=dx*dx+dz*dz
    if(!length) continue
    for(let i=start;i<batch.positions.length;i+=3) {
      const a=batch.positions[i]-x,b=batch.positions[i+2]-z
      const t=Math.max(0,Math.min(1,(a*dx+b*dz)/length))
      if((a-t*dx)**2+(b-t*dz)**2<(minor?18:36)) asphalt.toArray(batch.colors,i)
    }
  }
  batch.anchors.push({start,end:batch.positions.length,y:0})
}

export function* skyline(cell) {
  const batch=new SkylineBatch()
  backdrop(batch,cell)
  yield
  // Auf der deutschen Seite bleiben vereinfachte Kronen im selben
  // statischen Fernpuffer. Keine zusätzlichen Instanz- oder Schattenlisten.
  for(const point of cell.trees) if(point.scenery) {
    const [x,z]=point,h=treeHeight(point),w=h*.31,y=terrain(x,z)
    const start=batch.positions.length
    const crown=[[x,y+h,z],[x+w,y+.57*h,z],[x,y+.57*h,z+w],
      [x-w,y+.57*h,z],[x,y+.57*h,z-w],[x,y+.24*h,z]]
    batch.triangles(crown,[0,2,1,0,3,2,0,4,3,0,1,4,5,1,2,5,2,3,5,3,4,5,4,1],0x597345)
    batch.prism([[x-.13,z-.1],[x+.13,z-.1],[x,z+.13]],y-.12,y+.45*h,0x654c34,0x654c34)
    batch.anchors.push({start,end:batch.positions.length,y:0})
  }
  yield* drawBuildings(batch,cell,1)
  return batch
}

// Eigenes Fernmodell der permanenten Station. Dieselben Umrisse und
// Dachhöhen, ohne Innenraum, Ladeneinrichtung und Beschriftungstexturen.
export function stationOutline(scene) {
  const b=new Batch()
  b.prism(shop.p,-.1,shop.h,0xece8de,0xd6d6cf)
  b.prism(canopy.p,4.18,5.27,0x0056b5,0x0056b5)
  b.face(0,1.78,.06,18.5,3.5,0x536470,0)
  const mesh=b.flush(scene,true)
  mesh.visible=false
  return mesh
}

// Gleich grosse Plätze pro Puffer vermeiden Verschieben und erneutes
// Hochladen der Nachbarkacheln beim Entladen. Auch im Sammelaufruf
// prüft Three.js die Sichtbarkeit jeder Kachel einzeln.
export class SkylineLayer extends T.Group {
  constructor(multiDraw) {
    super()
    this.multiDraw=multiDraw
  }

  install(item,batch) {
    const mesh=batch.flush(this)
    if(!mesh) return
    const g=mesh.geometry,n=g.attributes.position.count
    if(!n || !g.drawRange.count) {
      mesh.removeFromParent()
      g.dispose()
      return
    }
    if(!this.multiDraw) {
      item.mesh=mesh
      return
    }
    mesh.removeFromParent()
    const size=2**Math.ceil(Math.log2(Math.max(256,n)))
    let page=this.children.find(p=>p.userData.size===size && p.instanceCount<p.maxInstanceCount)
    if(!page) {
      const capacity=Math.max(1,Math.floor(65536/size))
      page=new T.BatchedMesh(capacity,capacity*size,0,material)
      page.frustumCulled=false
      page.sortObjects=false
      page.userData={size,free:[],shadowRevision:0}
      page.receiveShadow=page.castShadow=true
      this.add(page)
    }
    const slot=page.userData.free.pop()
    item.geometryId=slot===undefined?page.addGeometry(g,size):page.setGeometryAt(slot,g)
    item.instanceId=page.addInstance(item.geometryId)
    item.page=page
    page.userData.shadowRevision++
    g.dispose()
  }

  show(item,visible) {
    if(item.page) {
      if(visible&&!item.page.getVisibleAt(item.instanceId)) item.page.userData.shadowRevision++
      item.page.setVisibleAt(item.instanceId,visible)
    }
    else if(item.mesh) item.mesh.visible=visible
  }

  release(item) {
    const {page,mesh}=item
    if(page) {
      page.deleteInstance(item.instanceId)
      page.userData.free.push(item.geometryId)
      if(!page.instanceCount) {
        page.removeFromParent()
        page.dispose()
      }
    } else if(mesh) {
      mesh.removeFromParent()
      mesh.geometry.dispose()
    }
  }
}
