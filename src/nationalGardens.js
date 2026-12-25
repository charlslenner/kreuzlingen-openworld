import { elevation } from './landmarks.js'
import { randomSequence } from './geometry.js'

const zinc=0x848985,iron=0x454b49,white=0xe6e3d8,wood=0x71513c
const leaf=0x587035,beech=0x783e39

export function nationalGardens({at,object,along,across,plot,line}) {
  // Kurze Elemente mit bodenrelativen Eckpunkten und identischer
  // Kollisionsfläche auf beiden Seiten des Gefälles.
  function span(a,b,width,h,draw) {
    const e=elevation(a,b),n=Math.ceil(e.length/3.2),length=e.length/n
    for(let i=0;i<n;i++) {
      const x=(i+.5)*length
      object(elevation(e.point(x,0),e.point(x+1,0)),length,width,h,
        (f,lod)=>draw(f,lod,length,i))
    }
  }
  function hedge(start,end,height,color=leaf) {
    span(at(...start),at(...end),.71,height,(f,lod,l)=>{
      f.hedge(0,0,height*.43,l+.014,.72,height*.91,color)
      if(lod===0) for(let j=-1;j<=1;j++)
        f.foliage(j*l*.31,0,height*.84,l*.28,height*.26,.45,color)
    })
  }
  function fence(start,end,style) {
    const concrete=style==='gitter',wall=style==='sockel',wire=style==='draht'
    const h=concrete?1.13:wire?.89:.94
    const c=concrete||wall||style==='weiss'?white:wire?zinc:style==='holz'?wood:iron
    span(at(...start),at(...end),wall||concrete?.24:.12,h,(f,lod,l)=>{
      const depth=concrete?.16:.07
      f.box(0,0,.105,l,wall||concrete?.23:.08,wall||concrete?.26:.057,wall?white:c)
      f.box(0,0,h-.05,l,depth,concrete?.12:.065,c)
      f.box(-l/2,0,h*.49,wall?.29:.084,wall?.3:depth,h,c)
      if(wall) f.box(-l/2,0,h,.358,.357,.087,0xf8f7ed)
      if(lod===2) return
      if(wire||concrete) {
        for(const y of [.41,.69]) f.box(0,0,y,l,depth,wire?.022:.083,c)
      } else if(!wall) f.box(0,0,.68,l,.067,.06,c)
      const n=Math.ceil(l/(wire?.72:concrete?.39:lod?.49:.235))
      for(let j=1;j<n;j++) {
        const u=l*(j/n-.5)
        if(concrete) f.box(u,.024,h*.525,.077,.157,h,c)
        else {
          // Dünne Stäbe beidseitig als Fläche. Pfosten und Querhölzer
          // behalten ihr Volumen, die Kollision folgt weiterhin der ganzen Länge.
          const r=wire?.0115:wall?.0165:.035,a=wire||wall?.095:.025,b=1.05-a
          f.surface([[u-r,.024,a*h],[u+r,.024,a*h],[u+r,.024,b*h],[u-r,.024,b*h]],
            [0,1,2,0,2,3,2,1,0,3,2,0],wall?zinc:c)
        }
      }
    })
  }
  for(const [a,b,d,h,c] of [
    [360,322,-7.96,1.64],[335,328,8.06,.6],[315,313,8.05,.61],
    [273,258,7.65,.62],[233,220,-5.67,.73,beech],[214,210,-5.58,.77,beech],
    [182,166,6.34,.51],[142,135,6.87,.6],[91,84,7.5,.83],[78,71,7.42,.77],
    [33,23,7.98,1.83],[18,3,8.19,1.91],[0,-9,8.16,1.86],[-16,-29,8.18,1.69],
    [-38,-53,6.05,1.14],[-42,-54,-5.43,.68],[-55,-60,-5.44,.66,beech]
  ]) hedge([a,d],[b,d],h,c)
  hedge([273,7.65],[272,17],.62)
  hedge([210,-5.58],[210,-11],.77,beech)
  hedge([-54,-5.43],[-54,-8.1],.68)
  for(const [a,b,d,style] of [
    [357,322,-7.24,'draht'],[314,294,-7.72,'draht'],[271,245,-5.6,'holz'],
    [238,224,-5.65,'holz'],[199,184,-5.65,'gitter'],[179,162,-5.76,'eisen'],
    [197,161,5.68,'draht'],[140,122,7.33,'weiss'],[119,114,7.33,'weiss'],
    [66,32,-5.23,'draht'],[62,53,7.21,'holz'],[48,33,7.19,'holz'],
    [21,1,7.69,'holz'],[-6,-27,7.69,'holz'],[-41,-57,5.42,'sockel'],
    [-84,-99,-8.39,'sockel'],[-82,-101,5.38,'eisen']
  ]) fence([a,d],[b,d],style)
  fence([199,-5.65],[199,-18.6],'gitter')
  fence([32,-5.23],[30.9,-6.13],'draht')
  fence([30.9,-6.13],[30.7,-31],'draht')
  fence([162,-5.76],[159,-7.7],'eisen')
  fence([159,-7.7],[157,-11],'eisen')
  fence([161,5.68],[157,8.19],'draht')
  fence([157,8.19],[156,19],'draht')
  fence([140,7.33],[143,10.2],'weiss')
  fence([-99,-8.39],[-99,-14.1],'sockel')
  // Schmale Leuchten, einzelne Feldsteine und die Stützen der jungen
  // Bäume beim Mansardhaus sind Teil der jeweiligen Strassenkachel.
  for(const [u,d] of [[369,5.64],[333,-6.8],[299,5.65],[264,5.62],[234,-3.44],
    [199,3.49],[168,3.43],[131,-3.25],[99,3.63],[65,-3.29],[38,3.72],
    [7,5.59],[-35,-3.4],[-69,3.48],[-105,3.63],[-132,-3.6]]) {
    object(across(u,d,-Math.sign(d)),.17,.17,6.62,(f,lod)=>{
      f.pole(0,0,3.28,.067,6.56,zinc)
      if(lod===2) return
      f.pole(0,0,.47,.085,.95,iron)
      f.box(.38,0,6.49,.95,.09,.085,zinc)
      f.box(.82,0,6.56,.79,.31,.13,iron)
      f.box(.83,0,6.48,.68,.275,.06,white)
    })
  }
  for(const d of [-7.35,-9.4,-11.45,-13.5])
    object(along(273.45,d),.44,.44,.44,f=>f.pole(0,0,.2,.218,.48,0x988e7e))
  for(const u of [137,127,117,102,92,80,68,58,46,35]) {
    const e=along(u,4.38)
    plot({p:e.rect(0,0,1.61,1.52),color:'#857359',roadway:false})
    object(e,1.05,.28,1.39,(f,lod)=>{
      if(lod===2) return
      for(const k of [-1,1]) f.pole(.49*k,0,.69,.044,1.4,wood)
      f.box(0,.08,1.28,1.08,.065,.078,wood)
    })
  }
  // Aufgelockerter Wiesenrand. Die flachen Farbflecken teilen das
  // Geländeraster, Sträucher nutzen die vorhandenen Pflanzeninstanzen.
  const random=randomSequence(163438)
  for(let i=0;i<67;i++) {
    const u=33+random()*32,d=-6.2-random()*27
    const e=along(u,d)
    plot({p:Array.from({length:7},(_,j)=>e.point((.84+2*random())*Math.cos(j*.898),
      (.4+random())*Math.sin(j*.898))),color:i%2?'#a89e57':'#c3b873',roadway:false})
    if(i%4) continue
    object(e,0,0,0,(f,lod)=>{
      if(lod===2) return
      for(let j=-2;j<=2;j++) f.foliage(.35*j,.16*(j%2),.14,.49,.28,.53,0x9d914e)
    })
  }
  for(const [u,d,c] of [[262,-7,0x6f4031],[220,-7,leaf],[192,8,leaf],[179,-8,0x903c32],
    [91,-17,leaf],[65,-13,leaf],[42,-22,leaf],[34,-6.3,leaf],[33,-10,leaf],
    [19,-8,leaf],[-40,7,leaf],[-57,-7,leaf],[-104,-10,leaf]]) {
    object(along(u,d),1.28,1.08,1.17,f=>{
      f.foliage(0,0,.68,.97,.81,.84,c)
      f.foliage(.81,0,.43,.72,.52,.76,c)
    })
  }
  // Plattenbelag bis an die vorhandenen Sitzbänke beim Bahnhof.
  for(const k of [-1,1]) {
    for(let j=0;j<4;j++) {
      const d=k*(3.62+j*.89)
      for(let u=-130;u> -145;u-=3) line(at(u,d),at(u-3,d),.029,0x9e9b92)
    }
    for(let u=-130;u> -145;u-=1.8) line(at(u,3.2*k),at(u,6.41*k),.031,0x9e9b92)
  }
}
