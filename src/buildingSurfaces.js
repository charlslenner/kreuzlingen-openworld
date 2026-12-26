import { hedgeMap } from './plantTextures.js'
import * as T from 'three'
import { Batch } from './geometry.js'
import { fadeSunShadows } from './shadowFade.js'
import { surfacePixels } from './surfaces.js'

const size=128
const plaster=new T.DataTexture(
  new Uint8Array(surfacePixels(size,148,[238,238,238],[[4,27],[16,20],[43,15]],32)),size,size
)
plaster.wrapS=plaster.wrapT=T.RepeatWrapping
plaster.magFilter=T.LinearFilter
plaster.minFilter=T.LinearMipmapLinearFilter
plaster.generateMipmaps=true
plaster.anisotropy=4
plaster.needsUpdate=true

const material=new T.MeshLambertMaterial({vertexColors:true})
material.onBeforeCompile=shader=>{
  fadeSunShadows(shader)
  shader.uniforms.hedgeMap={value:hedgeMap()}
  shader.uniforms.plaster={value:plaster}
  shader.vertexShader=shader.vertexShader
    .replace('#include <common>',`
      #include <common>
      attribute vec3 surface;
      varying vec3 vSurface;
    `)
    .replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vSurface = surface;
    `)
  shader.fragmentShader=shader.fragmentShader
    .replace('#include <common>',`
      #include <common>
      uniform sampler2D plaster;
      uniform sampler2D hedgeMap;
      varying vec3 vSurface;
    `)
    .replace('#include <color_fragment>',`
      #include <color_fragment>
      if (vSurface.z > 5.5) {
        // Gebrochener Schotter, fest in Weltkoordinaten. Die Kanten der
        // kleinen Steine verschwinden, sobald sie unter zwei Pixel fallen.
        vec2 p = vSurface.xy * vec2(19., 23.);
        float detail = 1.-smoothstep(.23,.65,max(fwidth(p.x),fwidth(p.y)));
        p.x += .37*mod(floor(p.y),3.);
        vec2 cell = floor(p);
        cell.x += .5*step(1.,fract(p.x)+fract(p.y));
        vec3 r = fract(cell.xyx*vec3(.1331,.1273,.1013));
        r += dot(r,r.yzx+33.33);
        float stone = fract((r.x+r.y)*r.z)-.5;
        float grain = texture2D(plaster, vSurface.xy*.162).r;
        diffuseColor.rgb *= clamp(1.+(grain-.93)*3.8+stone*detail*1.36,.29,1.95);
      } else if (vSurface.z > 4.5) {
        // Perron in Metern. Fugen und die Längsrippen der weissen
        // Sicherheitslinie verschwinden vor dem Flimmern in der Ferne.
        vec2 q = vSurface.xy;
        float edge = abs(q.y);
        vec2 brick = q * (edge < 1.0 ? vec2(1.65, 3.) : vec2(3., 6.));
        brick.x += .5 * mod(floor(brick.y), 2.);
        vec2 joint = abs(fract(brick+.5)-.5);
        float pixel = max(fwidth(q.x), fwidth(q.y));
        float detail = 1.-smoothstep(.02,.13,pixel);
        float seam = 1.-smoothstep(.008,.04+pixel,min(joint.x,joint.y));
        float tone = texture2D(plaster,q*.32).r;
        diffuseColor.rgb *= (edge < 1.0 ? .76 : 1.) * (tone-.19*detail*seam);
        if (edge < .12) diffuseColor.rgb = vec3(.64,.63,.58);
        float stripe = 1.-smoothstep(.15,.15+max(.003,pixel),abs(edge-.53));
        float ribs = smoothstep(.11,.3,abs(fract(edge*24.)-.5));
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.96,.95,.9)*(1.-.28*(1.-ribs)*
          (1.-smoothstep(.003,.022,pixel))),stripe);
      } else if (vSurface.z > 3.5) {
        float grain = texture2D(plaster, vSurface.xy).r;
        float groove = texture2D(plaster, vSurface.xy * vec2(3.8, 1.2)).r;
        diffuseColor.rgb *= clamp(1.05 + (grain + groove - 1.84) * 3.4, 0.38, 1.47);
      } else if (vSurface.z > 2.5) {
        diffuseColor.rgb *= 1.55 * texture2D(hedgeMap, vSurface.xy).rgb;
      } else if (vSurface.z > 1.5) {
        // A darker interior at the sill and a muted sky reflection at the top.
        float reflection = smoothstep(0.04, 0.95, vSurface.y);
        diffuseColor.rgb *= mix(vec3(0.47, 0.49, 0.46), vec3(1.20, 1.36, 1.49), reflection);
      } else if (vSurface.z > 0.5) {
        diffuseColor.rgb *= texture2D(plaster, vSurface.xy).r
          * mix(0.76, 1.05, smoothstep(0.0, 0.32, vSurface.y));
      }
    `)
}

// Keep all static geometry in one mesh. Untagged triangles use the original
// Lambert shading, including every triangle from the Schützenstrasse site.
export class NeighbourhoodBatch extends Batch {
  finishes=[]

  strip(strip) {
    const {x,z,ux,uz,length}=strip
    const n=Math.ceil(length/1.25)
    for(let i=0;i<n;i++) {
      const t=length*((i+.5)/n-.5)
      // Alte Markierungen bezogen sich auf die um 2 cm abgesenkte Kachel.
      super.strip({...strip,x:x+t*ux,z:z+t*uz,length:length/n,y:((strip.y??-.004)+.02)*.4})
    }
  }

  barkFrom(start) {
    this.finishes.push({start,end:this.positions.length,kind:4})
  }

  hedgeFrom(start) {
    this.finishes.push({start,end:this.positions.length,kind:3})
  }

  plasterFrom(start) {
    this.finishes.push({start,end:this.positions.length,kind:1})
  }

  ballastFrom(start) {
    this.finishes.push({start,end:this.positions.length,kind:6})
  }

  pavingFrom(start,frame,edge) {
    this.finishes.push({start,end:this.positions.length,kind:5,frame,edge})
  }

  glass(x,y,z,w,h,color,angle) {
    const start=this.positions.length
    this.face(x,y,z,w,h,color,angle)
    this.finishes.push({start,end:this.positions.length,kind:2,sill:y-h/2,height:h})
  }

  flush(scene,cast=true) {
    if(!this.finishes.length) return super.flush(scene,cast)
    const surface=new Float32Array(this.positions.length)
    for(const {start,end,kind,sill,height,frame,edge} of this.finishes) {
      for(let i=start;i<end;i+=3) {
        if(kind===6) {
          surface[i]=this.positions[i]
          surface[i+1]=this.positions[i+2]
        } else if(kind===5) {
          const [s,v]=frame.local([this.positions[i],0,this.positions[i+2]])
          surface[i]=s
          surface[i+1]=v-edge
        } else if(kind===4) {
          const x=this.positions[i],z=this.positions[i+2]
          surface[i]=(x*this.normals[i+2]-z*this.normals[i])*1.75
          surface[i+1]=this.positions[i+1]*.57
        } else if(kind===3) {
          const x=this.positions[i],y=this.positions[i+1],z=this.positions[i+2]
          const top=Math.abs(this.normals[i+1])>.72
          const east=Math.abs(this.normals[i])>Math.abs(this.normals[i+2])
          surface[i]=(top||!east?x:z)/1.54
          surface[i+1]=(top?z:y)/1.54
        } else if(kind===1) {
          if(Math.abs(this.normals[i+1])>.5) continue // Skip caps and roof sheets.
          surface[i]=(this.positions[i]*this.normals[i+2]-this.positions[i+2]*this.normals[i])/4
          surface[i+1]=this.positions[i+1]/4
        } else {
          surface[i+1]=(this.positions[i+1]-sill)/height
        }
        surface[i+2]=kind
      }
    }
    this.finishes.length=0
    const mesh=super.flush(scene,cast,material)
    mesh.geometry.setAttribute('surface',new T.BufferAttribute(surface,3))
    return mesh
  }
}
