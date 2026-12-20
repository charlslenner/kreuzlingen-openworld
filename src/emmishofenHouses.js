import { elevation, stairway } from './landmarks.js'

const dark=0x434546, glass=0x677c83, stone=0x999488, cream=0xf6f1dc
const red=0x893139, green=0x47644d, beam=0x47372f
const quad=[0,1,2,0,2,3]

// First und Traufkanten werden aus den betreffenden Fassaden abgeleitet.
// Der rückwärtige Flügel an der Freihofstrasse hat ein eigenes Flachdach.
function pitched(b,e,w,depth,y,h,color,tile,hip=0,offset=0) {
  const f=e.draw(b),u=w/2
  const ridge=[[u,offset-hip,h],[u,offset-depth+hip,h]]
  for(const [i,v] of [offset,offset-depth].entries()) {
    const points=[[0,v,y],[w,v,y],ridge[i]]
    for(const rev of [true,false]) f.surface(points,[0,1,2],hip?tile:color,rev)
  }
  for(const x of [-.38,w+.38]) {
    const sheet=[[x,offset+.36,y-.17],...ridge,[x,offset-depth-.36,y-.17]]
    for(const rev of [true,false]) f.surface(sheet,quad,tile,rev)
    f.box(x,offset-depth/2,y-.18,.14,depth+.72,.16,dark)
    if(!hip) for(const v of [offset+.36,offset-depth-.36])
      f.box((x+u)/2,v,(y+h-.17)/2,Math.hypot(u-x,h-y+.17),.74,.16,tile,-Math.atan((h-y+.17)/(u-x)))
  }
}

function opening(f,u,y,w,h,shutter,near,trim) {
  f.face(u,.045,y,w+.24,h+.23,trim)
  f.face(u,.065,y,w,h,glass,true)
  f.face(u,.078,y,.06,h,cream)
  if(near) {
    f.face(u,.08,y+h*.21,w,.055,cream)
    f.box(u,.11,y-h*.5-.08,w+.34,.22,.105,trim)
    f.box(u,.095,y+h*.5+.13,w+.3,.19,.096,trim)
  }
  if(shutter) for(const side of [-1,1]) {
    const x=u+side*(w*.74+.11)
    f.box(x,.1,y,w*.46,.094,h+.12,shutter)
    if(near) for(let i=-3;i<=3;i++) f.face(x,.154,y+i*.19,w*.38,.021,dark)
  }
}
function timber(f,w,y,near) {
  for(const h of [.48,3.39,4.04,6.68,7.31,y-.18])
    f.box(w/2,.104,h,w,.126,.145,beam)
  const n=Math.round(w/3.2)
  for(let i=0;i<=n;i++) f.box(w*i/n,.09,y/2,.145,.18,y,beam)
  if(!near) return
  for(let i=0;i<n;i++) for(const h of [3.71,6.99]) {
    for(const k of [-1,1]) f.box((i+.5)*w/n+.78*k,.1,h,.11,.12,.66,beam)
    f.box((i+.5)*w/n,.1,h,.12,.12,.83,beam,i%2?.64:-.64)
  }
}

export function historic(site,p,color,tile,top) {
  const {id,solids}=site
  const frame=i=>elevation(p[i],p[(i+1)%p.length])
  const fach=id==='riegel',blue=id==='treppe',villa=id==='ocker'
  const yellow=id==='post',east=id==='zollOst',west=id==='zollWest'
  const inn=id==='erker'||id==='eckhaus',barn=id==='bahnhofHaus'
  const street=frame(blue?13:inn||yellow?p.length-1:west?2:east||barn?3:1)
  const front=blue?frame(14):fach?elevation(p[2],p[4]):villa?frame(2):
    inn||yellow?frame(p.length-2):west?elevation(p[3],p[13]):east?frame(3):frame(4)
  const y=top-(blue?2.93:yellow||east?4.27:west?3.55:3.35)
  const stairs=blue?front:street
  const entry=blue?stairs.length-2.81:stairs.length/2
  const flight=blue ? stairway(solids,stairs,8,i=>[entry-.36+i*.34,.92,.345,1.84,.16*(8-i)]) :
    villa && stairway(solids,stairs,4,i=>[entry,.235+i*.47,4.4,.47,.16+(3-i)*.153])
  if(blue) solids.push({p:stairs.rect(entry-1.36,.92,1.68,1.84),top:1.28,step:true})
  if(inn||villa) solids.push({p:street.rect(street.length/2,.61,street.length,1.24),base:2.62,top:3.29})
  function* draw(b,house,lod) {
    const start=b.positions.length
    b.prism(p,-.045,y,color,stone)
    b.plasterFrom(start)
    const roof=east?frame(4):front
    const w=roof.length
    const depth=west?60:east?12.7:barn?6.4:street.length
    pitched(b,roof,w,depth,y,top,color,tile,west?5:yellow?3.34:0)
    if(west) {
      // Gerundeter Treppenhausvorbau an der südlichen Schmalseite.
      const tower=p.slice(5,13)
      const centre=tower.reduce(([a,c],[x,z])=>[a+x/tower.length,c+z/tower.length],[0,0])
      const crown=tower.map(([x,z])=>[x+(x-centre[0])*.095,z+(z-centre[1])*.095])
      b.prism(crown,y-.12,y+.19,cream,tile)
      for(let i=0;i<crown.length;i++) {
        const [x,z]=crown[i],[u,v]=crown[(i+1)%crown.length]
        b.triangles([[x,y+.19,z],[centre[0],y+1.51,centre[1]],[u,y+.19,v]],[0,1,2],tile)
      }
      if(lod<2) {
        for(const i of [4,6,8,10,12]) {
          const e=frame(i),f=e.draw(b)
          for(let j=0;j<3;j++) opening(f,e.length/2,(j+.54)*y/3,1.12,1.98,i===4||i===12?red:0,!lod,cream)
        }
        const f=frame(4).draw(b)
        for(const h of [y/3,2*y/3]) {
          f.box(1.87,.43,h,3.82,1.01,.18,cream)
          f.box(1.87,.88,h+.99,3.82,.072,.08,dark)
          for(let k=0;k<17;k++) f.box(k*.23,.88,h+.53,.036,.047,.94,stone)
        }
      }
    }
    if(yellow||east||blue||inn) {
      const e=east?front:street,f=e.draw(b)
      const n=east?3:2
      for(let i=0;i<n;i++) {
        const u=e.length*(i+.5)/n
        f.box(u,-1.44,y+1.32,1.56,2.2,1.76,cream)
        for(const k of [-1,1]) f.box(u+.46*k,-1.44,y+2.24,1.08,2.56,.15,tile,k*.37)
        if(lod<2) {
          f.face(u,-.32,y+1.54,1.06,1.05,glass,true)
          f.face(u,-.31,y+1.54,.076,1.06,cream)
        }
      }
    }
    if(id==='eckhaus') {
      const f=street.draw(b)
      f.box(3,.43,5.45,3.02,1.36,3.12,cream)
      for(const side of [-1,1]) f.face(3+.67*side,1.12,5.59,1.06,1.7,glass,true)
      for(const side of [-1,1]) f.box(3+.86*side,.14,7.45,2.02,2.3,.2,tile,side*.53)
    }
    if(lod===2) return
    const near=lod===0
    if(blue||villa) {
      const f=stairs.draw(b)
      flight(f,stone)
      if(blue) {
        for(let i=0;i<8;i++) {
          f.box(entry+2.02-i*.34,1.8,.16*i+.56,.041,.043,.98,dark)
        }
        f.box(entry-1.36,.92,.64,1.68,1.84,1.28,stone)
        f.box(entry+.85,1.8,1.67,2.96,.067,.072,dark,-.441)
        f.box(entry-1.36,.73,3.63,2.36,1.72,.165,dark)
        f.face(entry-1.36,.08,2.43,1.55,2.29,dark,true)
      } else {
        f.face(entry,.192,1.62,1.52,2.06,dark,true)
      }
    }
    for(const [j,e] of (east?[front,frame(4)]:west?[street,front,frame(1)]:[street,front]).entries()) {
      const w=e.length,f=e.draw(b)
      const shop=(inn||villa||west)&&j===0
      const floors=yellow||east?2:3
      const n=Math.max(2,Math.round(w/(west?3.05:fach?3.2:3.49)))
      f.box(w/2,.025,.36,w,.14,.73,yellow?0xb2aca1:stone)
      if(fach) timber(f,w,y,near)
      if(yellow||villa||west) {
        for(const h of [y-.23,y/floors+.12]) f.box(w/2,.095,h,w,.28,.17,cream)
        for(const u of [.23,w-.23]) {
          f.box(u,.12,y/2,.48,.27,y,cream)
          if(near) for(let i=1;i<9;i++) f.box(u,.16,i*.56,.5,.26,.045,stone)
        }
      }
      if(shop) {
        f.box(w/2,.06,1.46,w-.1,.17,2.92,dark)
        f.box(w/2,.54,3.16,w+.16,1.43,.2,inn?red:stone)
        if(!west) for(let i=0;i<4;i++)
          f.box(w/2,.32+i*.28,3.14-i*.122,w,.32,.21,villa?0xd6b36e:0xdfc39c)
      }
      for(let i=0;i<n;i++) {
        const u=(i+.5)*w/n
        if(shop) {
          f.face(u,.164,1.42,w/n-.26,2.67,glass,true)
          f.box(u-w/n/2,.154,1.45,.14,.3,2.9,cream)
        }
        for(let k=shop?1:0;k<floors;k++) {
          if(!k&&blue&&j&&Math.abs(u-entry)<2.62) continue
          const shutter=fach||barn?green:west||inn?red:0
          opening(f,u,(k+.55)*y/floors,fach?1.08:yellow?1.26:1.11,yellow?2.18:1.66,shutter,near,
            yellow||villa?0xb8ac92:cream)
        }
      }
      if(j===1&&!east&&!west&&!yellow) {
        opening(f,w/2,y+1.07,1.12,1.35,0,near,cream)
        if(fach) for(const side of [-1,1]) {
          f.box(w/2+side*1.57,.078,y+.96,.14,.13,1.92,beam)
          f.box(w/2+side*w*.31,.09,y+.68,1.76,.16,.16,beam,side*.75)
        }
      }
      yield
    }
  }
  return draw
}

