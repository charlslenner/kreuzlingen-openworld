import { elevation } from './landmarks.js'
import { schrift, weiss, stein, eisen, holz } from './bernrainDetails.js'

const zink=0x868e91,blau=0x216283
const gruen=[0x576f37,0x6e863f,0x607c40,0x63803b]
const farben=[0xfdf5db,0xd59490,0xede1ba,0xe5ab80]

// Länge und seitlicher Abstand beziehen sich auf die Achse in Fahrtrichtung
// Bernrain. Lücken für die Querstrassen, Hofzufahrten und Wege freilassen.
const hecken=[
  [6,16,-7.18,.86],[22,43,7.74,1.12],[99,147,-7.58,1.64],
  [109,145,9.34,1.34],[209,220,-7.68,1.12],[208,259,9.45,2.24],
  [238,256,-10.37,.79],[267,289,-7.53,.84],[274,315,8.26,2.18],
  [320,345,8.22,1.83],[374,407,-7.43,1.56],[414,429,-7.43,2.33],
  [407,479,8.35,2.33],[446,450,-7.24,1.32],[457,469,-6.97,1.32]
]
const zaeune=[
  [98,149,-6.37,.78,'eisen'],[169,182,-6.41,1.16,'holz'],
  [209,224,-6.56,1.56],[217,262,8.43,4.18,'platz'],
  [299,310,-6.65,1.56,'eisen'],[325,355,-6.32,1.72],
  [385,396,7.87,1.4],[414,439,7.46,1.4,'holz']
]

function zaun(f,w,h,art,lod) {
  const farbe=art==='holz'?holz:art==='platz'?0x546656:eisen
  if(lod===2) {
    f.box(0,0,h-.07,w,.073,.082,farbe)
    return
  }
  for(const y of [.21,h-.07]) f.box(0,0,y,w+.023,.067,.064,farbe)
  f.box(-w/2,0,h*.47,.085,.085,h*1.18,farbe)
  if(lod) return
  if(art==='holz'||art==='eisen'){
    const n=Math.ceil(w/(art==='holz'?.176:.213))
    for(let i=0;i<n;i++) f.box(w*(i/n-.5),0,h*.52,art==='holz'?.107:.033,.058,h,farbe)
  }else{
    for(let y=.57;y<h-.2;y+=.42) f.box(0,0,y,w,.023,.022,farbe)
    if(art==='platz') for(let x=.4;x<w;x+=.39) f.box(x-w/2,0,h/2,.019,.02,h,farbe)
  }
}

function mauer(f,w,h,lod) {
  const fels=h===1.38
  f.box(0,0,h/2-.12,w+.027,.46,h+.17,0x8c877c)
  if(lod) return
  const n=Math.ceil(w/1.4),rows=fels?2:Math.round(h/.49)
  for(let j=0;j<rows;j++) for(let i=0;i<n;i++) {
    const x=w*((i+.5)/n-.5),y=h*(j+.44)/rows
    const color=[0xbab8ac,0x948b7e,0xb3a99a,0xa49b90][(i+3*j)%4]
    if(fels) f.oval(x,-.16,y,.75,.49,.41,color)
    else f.box(x,(i+j)%2*.044,y,w/n-.021,.53,h/rows-.023,color)
  }
}

function licht(f,lod) {
  if(lod===2) {
    f.box(0,0,3.97,.143,.143,8.04,zink)
    f.box(1,0,7.95,2.12,.22,.146,eisen)
    return
  }
  f.pole(0,0,3.71,.073,7.54,zink)
  if(!lod) f.pole(0,0,.68,.1,1.52,0x757c80)
  // Viertelkreis und flacher Leuchtenkopf über dem Fahrbahnrand.
  const n=lod?2:4
  for(let j=0;j<n;j++){
    const a=Math.PI*(j+.5)/(2*n),r=.68*Math.cos(Math.PI/(4*n))
    f.box(.68-r*Math.cos(a),0,7.44+r*Math.sin(a),1.36*Math.sin(Math.PI/(4*n))+.04,.095,.095,zink,a-Math.PI/2)
  }
  f.box(1.11,0,8.12,.91,.099,.094,zink)
  f.box(1.69,0,8.11,.94,.397,.154,0x515857)
  f.box(1.71,0,8.016,.81,.319,.058,0xfff9df)
}

function unterstand(f,lod) {
  // Gebogene Platten zwischen fünf Rippen, offen zum Kirchenplatz.
  const point=(x,i)=>[x,1.44*Math.cos(i*.37),.65+1.84*Math.sin(i*.37)]
  for(let j=-2;j<=2;j++) {
    const x=j*1.3
    f.pole(x,1.44,.326,.052,.8,zink)
    for(let i=0;i<6;i++){
      const a=point(x,i),b=point(x,i+1)
      if(j<2) {
        const p=[a,b,point(x+1.3,i+1),point(x+1.3,i)]
        f.surface(p,[0,1,2,0,2,3,2,1,0,3,2,0],i%2?0x99abae:0xacbdbc)
      }
      if(!lod) f.surface([a,b,point(x+.065,i+1),point(x+.065,i)].map(([u,v,y])=>[u,v*1.007,y+.016]),
        [0,1,2,0,2,3,2,1,0,3,2,0],eisen)
    }
  }
  if(lod===2)return
  for(let j=-2;j<=2;j++){
    for(const v of [-.5,.52]) f.pole(j*1.03,v,.36,.036,.78,eisen)
    f.box(j*1.03,.01,.743,.072,1.08,.075,eisen)
  }
}

export function bernrainGardens({at},owner,plot,emit) {
  function add(e,draw,solids=[]) {
    const cell=owner(...e.point(0,0))
    cell.streetObjects??=[]
    cell.streetObjects.push({draw:(b,lod)=>draw(e.draw(b),lod),solids})
  }
  function label(e,...args) {
    const sign=schrift(e,...args)
    owner(sign.x,sign.z).signs.push(sign)
  }
  function fest(e,w,d,top,u=0,v=0,base=0) {
    return {p:e.rect(u,v,w,d),base,top}
  }
  const quer=(s,d)=>elevation(at(s,d),at(s,d-1))
  // Kurze Teilstücke folgen sowohl den Kurven als auch dem Geländeraster.
  function teile(a,b,d,max,draw) {
    const n=Math.ceil((b-a)/max)
    for(let j=0;j<n;j++){
      const s=a+(b-a)*j/n,t=a+(b-a)*(j+1)/n
      const e=elevation(at((s+t)/2,d),at(t,d))
      draw(e,e.length*2,j)
    }
  }
  for(const [a,b,d,h] of hecken) teile(a,b,d,4.8,(e,w,j)=>{
    add(e,(f,lod)=>{
      f.hedge(0,0,h*.45,w+.06,1,h*1.11,gruen[(j+1)%4])
      if(!lod) for(let i=0;i<4;i++)
        f.foliage(w*(i-1.5)*.247,.43*Math.sign(d),h*(.38+i*.134),.59,.46,.19,gruen[(j+i)%4])
    },[fest(e,w,.92,h)])
  })
  for(const [a,b,d,h,art] of zaeune) teile(a,b,d,2.7,(e,w)=>{
    add(e,(f,lod)=>zaun(f,w,h,art,lod),[fest(e,w,.09,h)])
  })
  for(const [a,b,d,h] of [[475,509,-6.2,1.38],[529,553.8,-6.95,1.96],[544,582,7.48,.51]])
    teile(a,b,d,4.5,(e,w)=>add(e,(f,lod)=>mauer(f,w,h,lod),[fest(e,w,.54,h)]))
  for(const [a,b,d] of [[8,17,-6.58],[23,41,6.99],[99,137,-6.85],[118,146,8.15],
    [238,260,-8.31],[265,284,-8.42],[275,292,9.23],[415,432,9.36],[457,469,-7.96]]){
    teile(a,b,d,5,(e,w,j)=>add(e,(f,lod)=>{
      if(lod===2)return
      for(let i=0;i<5;i++){
        const x=w*(i-2)*.2,y=.45+.19*Math.sin(i*4.3+j)
        f.foliage(x,0,y*.5,.64,y,.62,gruen[(j+i)%4])
        if(!lod) for(let k=-1;k<=1;k++)
          f.foliage(x+k*.24,k*.18,y*1.24,.21,.18,.2,farben[(j+i+k+1)%4],'flower')
      }
    }))
  }
  // Zwischen den Stämmen bleibt die Böschung unregelmässig bewachsen.
  // In den lichten Gartenabschnitten sind Wege und Tore ausgespart.
  for(const [a,b,d,h] of [[42,69,17,3.1],[94,146,-11.2,3.64],[112,144,11.9,2.86],
    [181,187,16.83,2.2],[209,262,10.45,3.18],[275,310,10.35,2.82],
    [375,404,-9,3.23],[415,429,-9,3.97],[409,478,10.71,3.33],
    [475,548,-9.54,2.61],[495,582,11.44,4.04]]){
    teile(a,b,d,5,(e,w,j)=>add(e,(f,lod)=>{
      if(lod===2) return
      const n=lod?2:4
      for(let i=0;i<n;i++) {
        const v=Math.sin(3.97*j+i*2.17),y=h*(.34+.09*v)
        f.foliage(w*((i+.5)/n-.5),v*.48,y,w/n*.99,y*1.62,1.48,gruen[(j+i)%4])
      }
    }))
  }
  teile(505,580,8.85,5,(e,w,j)=>add(e,(f,lod)=>{
    if(!lod) for(let k=0;k<19;k++){
      const h=.43+.19*Math.sin(j*7+k)
      f.foliage(w*(k-9)/19,.79*Math.cos(k*1.8),h*.77,.31,h,.29,(j+k)%3?0xbca451:0xd5bd72,'grass')
    }
  }))

  for(const [a,b,l,r,color] of [
    [18,45,-12,-5.94,'#949492'],[49,58,6.34,13,'#898987'],
    [147,190,7,17.6,'#b9b2a7'],[208,263,7,19,'#88995c'],
    [237,275,-16.4,-5.94,'#96a663'],[274,315,7,11,'#859557'],
    [496,582,7,14,'#adab68']
  ]) plot({p:[at(a,l),at(a,r),at(b,r),at(b,l)],color,roadway:false})
  for(const s of [19,21.62,24.24,37.5,40.12,42.74]) {
    const [x,z]=at(s,-6.34),[u,v]=at(s,-11.18)
    const length=Math.hypot(u-x,v-z)
    emit({x:(x+u)/2,z:(z+v)/2,ux:(u-x)/length,uz:(v-z)/length,length,width:.083,color:weiss})
  }
  for(const [d,ms] of [[-4.62,[39,94,138,184,216,254,302,342,380,423,469]],
    [-5.05,[522,557,587]],[4.68,[19,60,102,143,210,241,283,320,355,396,445,482,505,538,574]]])
    for(const s of ms) {
      const e=elevation(at(s,d),at(s,0))
      add(e,licht,[fest(e,.195,.195,7.47)])
    }

  const tafel=elevation(at(173,8.39),at(174,7.86))
  add(tafel,(f,lod)=>{
    for(const u of [-.82,.82]) f.pole(u,0,1.07,.061,2.17,0x873849)
    f.box(0,0,1.61,2.18,.25,1.29,0x873949)
    f.face(0,.131,1.61,1.94,1.067,0xf5eedb)
    if(!lod) for(let i=0;i<3;i++) f.face(i*.59-.59,.145,1.46,.476,.56,[0xdcbfad,0xf1d683,0xb9ccc1][i])
  },[fest(tafel,2.18,.25,2.26)])
  label(tafel,0,.098,1.94,1.36,.236,'ST. STEFAN','#5c4840')
  const velos=elevation(at(182.87,10.45),at(183.87,10.45))
  add(velos,unterstand,[fest(velos,5.23,2.44,2.49,0,.27)])

  // Sammelstelle und niedrige Tafel gegenüber dem Bächliweg.
  for(const s of [83.4,85.5]) {
    const e=elevation(at(s,9.42),at(s+1,9.42))
    add(e,(f,lod)=>{
      f.box(0,0,.619,1.89,1.35,1.32,0xdadad1)
      f.oval(0,0,1.26,.974,.58,.697,zink)
      if(!lod) for(const x of [-.47,.47]) f.oval(x,.53,1.45,.154,.161,.141,eisen)
    },[fest(e,1.89,1.35,1.77)])
  }
  const pfarrei=elevation(at(90.9,9.37),at(91.9,8.51))
  add(pfarrei,f=>{
    for(const u of [-.91,.91]) f.pole(u,0,.63,.038,1.38,eisen)
    f.box(0,0,.89,2.31,.136,1.25,0xf3ecca)
  },[fest(pfarrei,2.31,.136,1.53)])
  label(pfarrei,0,.039,.89,2.17,.45,'ST. STEFAN','#41493e')

  for(let i=0;i<3;i++) {
    const s=221.7+i*2.7,d=-10.33+i*.61
    const e=elevation(at(s,d),at(s-.59,d-1))
    add(e,f=>{
      f.pole(0,0,3.67,.054,7.45,zink)
      f.box(-.79,0,7.36,1.69,.085,.066,zink)
      f.box(-.8,0,5.31,1.46,.057,4.07,i===1?0x7298be:0x90adcf)
      f.box(-.8,0,3.51,1.46,.066,.52,weiss)
    },[fest(e,.128,.128,7.43)])
    label(e,-.8,0,5.57,.59,3.32,'KLINIK SEESCHAU','#ffffff',null,true)
  }
  for(const [s,d,h,w,name] of [[237,-7.23,2.81,.74,'Klinik Seeschau'],[272,7.74,2.2,.61,'Emmishofen']]){
    const e=quer(s,d)
    add(e,f=>{
      f.box(0,0,h*.48,w,.31,h*1.07,weiss)
      f.box(0,0,.21,w+.06,.35,.46,d<0?blau:stein)
    },[fest(e,w,.31,h)])
    label(e,0,.118,.58*h,.67*w,h*.76,name,'#294151',null,true)
  }
  const weg=quer(6.6,-5.87)
  add(weg,f=>{
    f.pole(0,0,2.41,.075,4.84,zink)
    for(let i=0;i<4;i++) f.box(i<2?.87:-.87,0,2.79+.546*i,1.83,.095,.537,weiss)
  },[fest(weg,.16,.16,4.84)])
  for(const [i,name] of ['◀  St. Gallen   13','◀  Wil','Tägerwilen  ▶','Frauenfeld  ▶'].entries())
    label(weg,i<2?.87:-.87,.019,2.79+.546*i,1.789,.487,name,i===2?'#292d2c':'#ffffff',i===2?'#e9e7dd':'#184778')
}
