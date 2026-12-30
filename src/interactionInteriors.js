import { BERNEGG, gardenPool, world } from './berneggSite.js'
import { DREISPITZ, dreispitzWorld } from './dreispitzSite.js'
import { dreispitzSeat, galleryHeight, mainFlight, stageHeight } from './dreispitzLevels.js'
import { EGELSEE, egelseeWorld, familyAngle, fromFamily } from './egelseeSite.js'
import { DOLDEN, doldenWorld } from './doldenSite.js'
import { levels } from './doldenLevels.js'
import { HALDEN, haldenWorld } from './haldenSite.js'
import { landings } from './haldenLevels.js'
import { UNUS, unusWorld } from './unusSite.js'
import { flats } from './unusPlan.js'

// Grundrisse in Blender-Metern (x, t, Höhe). t wächst entgegen lokalem Z.
// Das Becken der Person sitzt über der angegebenen Oberkante. Ein seitlicher
// Einstieg beginnt im freien Gang. Erst danach rückt die Figur vor den Sitz.
const north=0, south=Math.PI, east=-Math.PI/2, west=Math.PI/2
function frame(site,project,rotation=0) {
  const origin=site.y, base=site.yaw+rotation
  function point(x,t,h) {
    const [u,z]=project(x,t)
    return {x:u,z,y:origin+h}
  }
  function slot(x,t,h,floor,angle,distance=.57,side=0) {
    const yaw=base+angle, c=Math.cos(angle),s=Math.sin(angle)
    const a=x-s*distance, b=t+c*distance
    const seat={...point(x,t,h),yaw,access:point(a+c*side,b+s*side,floor)}
    if(side) seat.align=point(a,b,floor)
    return seat
  }
  function rest(x,t,h,yaw,angle,pillow,heel=0) {
    return {...point(x,t,h),yaw:base+yaw,angle,pillow,heel}
  }
  return {slot,point,rest}
}

function hall(add) {
  const {slot}=frame(DREISPITZ,(x,t)=>dreispitzWorld(x,-t))
  // Das instanzierte Stuhlnetz hat vier durchgehende Kollisionsblöcke.
  // An Quer- und Bühnengang alle Sitze, sonst nur die Endplätze. So führt
  // kein Zugriff durch die Nachbarschale oder einen bereits belegten Platz.
  for(let row=0;row<23;row++) {
    const front=row===9 || row===22
    const slots=[]
    for(let i=0;i<20;i++) {
      if(!front && i%10!==0 && i%10!==9) continue
      const [x,z]=dreispitzSeat(row,i)
      const side=i===0 || i===19?1:-1
      slots.push(slot(x,-z,.469,0,north,front?.57:.452,front?0:side*.62))
    }
    add({id:'dreispitz-reihe-'+(row+1),kind:'Konzertstuhl',mode:'sit',slots,cross:front,label:'Platz nehmen'})
  }
  // Die Bank steht im lokalen System des um 0,15 rad gedrehten Flügels.
  const piano=slot(40-1.809*Math.cos(.15),42.64+1.809*Math.sin(.15),
    .877+.497,stageHeight,east-.15,.305,-.96)
  piano.table=.754-.497
  add({id:'dreispitz-klavier',kind:'Klavierbank',mode:'sit',slots:[piano]})
  // Die drei Holztheken sind 1,0705 m hoch. Das Foyer hat keine Stuhlreihe.
  for(const [id,positions] of [['bar',[3.7,5.65,7]],['garderobe',[19.8,22.4,25.5]],['kasse',[37.8,38.85]]]) {
    add({id:'dreispitz-'+id,kind:'Foyertheke',mode:'rail',
      slots:positions.map(t=>slot(27.58,t,1.0705,0,east,0))})
  }
  // Das runde Holzprofil sitzt etwas hinter der vorderen Brüstungskante.
  add({id:'dreispitz-galerie',kind:'Galerie',mode:'rail',
    slots:[33.8,36.5,39.7,42.9,45.6].map(x=>slot(x,10.145,4.512,galleryHeight,north,-.085))})
  for(const t of [15.5,25.5,35.4]) add({id:'dreispitz-loge-'+t,kind:'Loge',mode:'rail',
    slots:[t-1,t+1].map(v=>slot(31.525,v,4.512,galleryHeight,east,-.045))})
  // Freitreppe an den äusseren Wangen. Über zwei Stufentiefen finden die
  // Füsse Halt. Der gesamte mittlere Teil bleibt zum Durchgehen offen.
  const {left,right,depth,count}=mainFlight
  const slots=[left+1.28,right-1.28].map(x=>{
    const seat=slot(x,-.21,0,-1.54*2/count,south,depth*2)
    seat.exit=seat.access
    return seat
  })
  add({id:'dreispitz-freitreppe',kind:'Freitreppe',mode:'sit',slots})
}

function castle(add) {
  const {slot,point,rest}=frame(BERNEGG,world)
  function place(id,kind,slots,mode='sit') {
    add({id:'bernegg-'+id,kind,slots,mode})
  }
  // Die ersten vier Polster bilden eine Ecke. Die Plätze direkt vor den
  // beiden Salontischen und der Innenecke würden keinen Ausstieg erlauben.
  place('salon','Ecksofa',[
    ...[-4.08,-3.14,-2.16].map(t=>slot(8.62,t,.53,.071,east,.64)),
    slot(9.46,-5.06,.53,.071,north,.67)
  ])
  place('konsole','Konsole',[slot(5.38,-.16,.98,.018,west,0)],'rail')
  place('insel','Kücheninsel',[slot(13.12,2.4,1.083,.018,north,0)],'rail')
  // Am Tisch seitlich auf die äusseren Stühle rücken. Vorne bleibt die
  // Tischplatte über den Knien, die Lehne muss nicht durchquert werden.
  for(const s of [-1,1]) {
    const x=7+s, angle=s*west
    for(const j of [-1,1]) {
      const t=3.5+j*1.13
      const chair=slot(x,t,.5465,.018,angle,.16,s*j)
      // Zwischen der Vorderkante des Stuhls und der Platte bleiben
      // nur 4,5 cm. Deshalb bereits neben der Sitzfläche die Knie beugen.
      chair.align=point(x,t+.48*j,.018)
      chair.table=.867-.5465
      place('stuhl-'+s+'-'+j,'Esszimmerstuhl',[chair])
    }
  }
  for(const [i,x] of [11.67,12.9,14.13].entries()) {
    const stool=slot(x,4.56,.79,.018,south,.26,i===2?-.615:.615)
    stool.table=1.083-.79
    stool.access=point(x+(i===2?.64:-.615),4.49,.018)
    stool.align=point(x+(i===2?.42:-.42),4.46,.018)
    place('bar-'+i,'Barhocker',[stool])
  }
  place('fitness','Hantelbank',[slot(-12.12,2.45,.6125,.018,north)])
  place('billard','Sofa im Billardzimmer',[-4.74,-3.6,-2.46].map(t=>slot(-14.5,t,4.98,4.32,east,.65)))
  place('sauna-west','Saunabank',[1.09,2.02,2.98].map(t=>slot(-13.86,t,4.7875,4.426,east,.6)))
  // In der Sauna bleiben der Aufgusseimer und der Ofenschutz frei.
  place('sauna-nord','Saunabank',[-11.82,-10.99].map(x=>slot(x,3.83,4.7875,4.426,south,.62)))
  place('bettbank','Bettbank',[7.72,8.46,9.2].map(x=>slot(x,-4.31,4.837,4.32,south)))
  for(const s of [-1,1]) {
    const angle=s*east
    const bed=slot(8.46+s*1.234,-2.55,5.149,4.32,angle,.61)
    if(s>0) bed.rest=rest(8.46+s*.56,-2.65,5.149,south,.21,.23,.039)
    place('suite-'+s,'Doppelbett',[bed],s>0?'bed':'sit')
    // Stufenförmige Rückenpolster im Ruheraum, flache Matten auf dem Dach.
    const u=-7.47+s*1.46
    const spa=slot(u+s*.3,5.41,4.9115,4.32,angle,.61)
    spa.rest=rest(u,5.58,4.9115,south,.46,.375,.034)
    place('ruheraum-'+s,'Ruheliege',[spa],'lounger')
    const x=7.23+s*.89
    const deck=slot(x+s*.28,-3.64,9.2285,8.62,angle,.61)
    deck.rest=rest(x,-3.65,9.2285,north,.24,.185,.24)
    place('terrasse-'+s,'Sonnenliege',[deck],'lounger')
    place('balkon-'+s,'Balkongeländer',[-2.22,0,2.22].map(u=>
      slot(u,9.18*s,5.408,4.34,s>0?north:south,0)),'rail')
  }
  place('dach','Terrassengeländer',[-3.27,-1.44,.4,1.76,3.99].map(t=>
    slot(15.6,t,9.898,8.62,east,0)),'rail')
  // Am Ende der Lounge lassen Kamin und Seitenlehnen genug Bewegungsraum.
  place('dachsofa','Terrassensofa',[slot(7.36,2.958,9.1585,8.62,east,.48,.92)])
  place('sessel','Terrassensessel',[slot(11.2,2.57,9.1655,8.62,west,.32,-.84)])

  // Der Whirlpool ist im Modell oben geschlossen. Nur der gepolsterte
  // Rand über dem tieferen Stehboden trägt eine sitzende Person.
  place('sprudelbad','Whirlpoolrand',[0,Math.PI/2,Math.PI].map(angle=>
    slot(11.45+1.722*Math.sin(angle),-3.65-1.722*Math.cos(angle),9.678,9.22,angle,.64)))
  const {halfWidth:w,halfLength:d,centre:t}=gardenPool
  for(const s of [-1,1]) {
    // Abstand vom Rand der Leiterholme und der Sonnenliegen bewahren.
    place('pool-laengs-'+s,'Gartenpool',[-9,-7.54,-4.43,-3,-1.5,0,1.5,3,4.43,7.54,9].map(x=>
      slot(x,t+(d+.17)*s,.006,-.0455,s>0?south:north,-.48)),'edge')
    place('pool-quer-'+s,'Gartenpool',[-4,-2.4,-.8,.8,2.4,4].map(offset=>
      slot((w+.17)*s,t+offset,.006,-.0455,s*west,-.48)),'edge')
    // Schmale Gassen zwischen den Liegen. Vom Fussende am Becken her
    // sitzen und entlang der Auflage zur geneigten Kopfstütze rücken.
    for(const x of [-7.05,-5.63,-4.1,4.1,5.63,7.05]) {
      const centre=t+s*7.5,angle=s>0?south:north
      const lounger=slot(x,centre-.94*s,.513,-.0455,angle,.59)
      lounger.rest=rest(x,centre+.23*s,.513,angle,.56,.501,.03)
      place('sonnenloge-'+x+'-'+s,'Poolliege',[lounger],'lounger')
    }
  }
}

function baths(add) {
  const {slot}=frame(EGELSEE,(x,t)=>egelseeWorld(x,-t))
  const family=frame(EGELSEE,(x,t)=>egelseeWorld(...fromFamily(x,-t)),familyAngle)
  function place(id,kind,slots,mode='sit',inset=0) {
    const cross=mode==='sit' && kind.endsWith('bank')
    add({id:'egelsee-'+id,kind,slots,mode,cross,inset})
  }
  // Die Startblöcke, Wendetreppe und Leitern bleiben frei. Unter dem
  // Beckenrand liegt die Wasserfläche des Sportbeckens auf −4,6 cm.
  for(const s of [-1,1]) {
    const x=s<0?-.17:25.17
    place('sport-'+s,'Sportbecken',[3.3,5.7,8.1,10.5,12.9,15.3,17.7,20.1,22.1,26.2,28.6,31].map(z=>
      slot(x,-z,0,0,s*west,-.49)),'edge')
  }
  place('wende','Sportbecken',[6.25,8.75,11.25,13.75,16.25,18.75,21.25,23.75].map(x=>
    slot(x,-33.17,0,0,north,-.49)),'edge')
  // Die sieben Sitzstufen sind 82,7 cm tief. Für die oberste Stufe
  // befindet sich der Zugang auf der sechsten, nicht auf der Galerie.
  for(let i=0;i<7;i++) {
    const front=-3.15-i*.827
    place('tribuene-'+i,'Tribüne',[3.5,5.7,7.9,10.1,12.3,14.5,16.7,18.9,21.1,23.3].map(z=>{
      const p=slot(front-.19,-z,(i+1)*3.8/7,i*3.8/7,east,.58)
      p.exit=p.access
      return p
    }))
  }
  for(const x of [4.52,7.71,18.84,22.04]) {
    // In der Nische und im Gang umfasst derselbe Wandkörper auch die
    // vorderen 16 bzw. 22 cm der im Modell offenen Sitzfläche.
    place('nische-'+x,'Sitznische',[x-.62,x+.62].map(u=>slot(u,2.735,.46,0,south,.62)),'sit',.16)
  }
  for(const x of [-6,-2,4,8,15,19,23]) {
    for(const s of [-1,1]) place('garderobe-'+x+'-'+s,'Garderobenbank',
      [8.18,9.39,10.6,11.81].map(t=>slot(x+s*1.08,t,.5,0,s*east,.61)))
  }
  place('gang','Sitzbank im Glasgang',[38.2,40.6,43,45.4,47.8,50.2,52.6,55,57.4,59.8].map(z=>
    slot(-10.41,-z,.449,0,west,.59)),'sit',.23)
  place('dampfbad','Saunabank',[-28.4,-27.5,-26.6,-25.7].map(x=>slot(x,-60.31,.51,0,south,.63)))
  // Am Bistro stehen je drei Stühle um den runden Tisch. Der Stuhl
  // am Kopfende lässt sich seitlich vom Durchgang aus erreichen.
  for(const [x,rows] of [[-12.4,[61.94,65.04,68.25]],[-16.33,[62.06,65.11,68.28]]]) {
    for(const z of rows) {
      const s=x===-12.4?1:-1
      const chair=slot(x,.867-z,.478,0,south,.244,s*1.35)
      chair.table=.757-.478
      place('bistro-'+x+'-'+z,'Bistrostuhl',[chair])
    }
  }
  // Im Familienbad ist die innere Beckenkante um 10° gegen die Sporthalle
  // verdreht. Die Oberkanten der Überläufe sind nicht auf Bodenniveau.
  place('familie','Familienbecken',[1.25,5.68,6.75,9.85].map(t=>
    family.slot(25.17,t,.197,0,west,-.49)),'edge')
  place('erlebnis','Erlebnisbecken',[16.5,18.5,20.5,22.5,24.5,26.5].map(x=>
    family.slot(x,-13.17,.236,0,north,-.49)),'edge')
  for(const [x,z] of [[6,2.45],[16.8,3.95],[23.6,3.95]]) {
    const angle=x===6?south:north
    place('pause-'+x,'Pausenbank',[-.89,0,.89].map(dx=>family.slot(x+dx,-z,.437,0,angle,.62)))
  }
  for(const z of [24,29,34]) for(const x of [10.2,18.3,26.4]) {
    place('kabine-'+x+'-'+z,'Umkleidebank',[.6,1.8,3,4.2].map(dx=>
      family.slot(x+dx,.944-z,1.18,.72,north)))
  }
}

// Die beiden UNUS-Wohnungsmodule sind instanziert. Der Balkon und das
// Schlafzimmer erhalten dieselbe Transformation wie der jeweilige Raum.
function apartments(add) {
  for(const flat of flats) {
    const {id,y,kind,point,yaw}=flat, large=kind==='Grande'
    const {slot,rest}=frame(UNUS,(a,b)=>{
      const [x,t]=point(a,b)
      return unusWorld(x,-t)
    },yaw)
    const centre=large?3.92:4.18, h=y+(large?.578:.588)
    const bed=slot(centre+.682,1.51,h,y,east,.59)
    bed.rest=rest(centre+.36,1.16,y+(large?.594:.611),north,.38,.31)
    add({id:'unus-bett-'+id,kind:'Bett',mode:'bed',slots:[bed]})
    if(large) {
      // Der niedrige Couchtisch erzwingt einen seitlichen Zugang.
      add({id:'unus-sofa-'+id,kind:'Sofa',mode:'sit',slots:[
        slot(6.89,.83,y+.492,y,north,.52,-.52),
        slot(7.97,.83,y+.492,y,north,.52,.52)
      ]})
    }
  }
}

function dolden(add) {
  const {slot,rest}=frame(DOLDEN,(x,t)=>doldenWorld(x,-t))
  // Gleicher Grundriss vom Erdgeschoss bis ins 2. OG. Die Attika hat
  // andere Wandkanten und Möbel und erhält keine dieser Zuordnungen.
  for(const y of levels.slice(1,4)) {
    const beds=[
      [-9.929,3.27,.729,0,east,north,.577,.63],
      [8.34,3.892,0,.724,north,east,.570,.49],
      [-1.26,3.545,0,.477,north,west,.562,.63],
      [-5.81,-4.218,0,.453,north,east,.560,.48],
      [5.81,-4.218,0,.453,north,west,.560,.48]
    ]
    for(const [x,t,dx,dt,angle,feet,h,access] of beds) {
      const bed=slot(x+dx,t+dt,y+h,y,angle,access)
      // In der Mitte der Doppelbetten liegt die Lücke zwischen zwei Kissen.
      const shift=dt>.7?.34:.17
      bed.rest=rest(x+(dx?.34:0),t+(dt?shift:0),y+.567,feet,.15,.15,.036)
      add({id:'dolden-bett-'+y+'-'+x,kind:'Bett',mode:'bed',slots:[bed]})
    }
    for(const s of [-1,1]) {
      add({id:'dolden-sofa-'+y+'-'+s,kind:'Sofa',mode:'sit',
        slots:[-3.68,-4.52].map(t=>slot(1.016*s,t,y+.448,y,east*s,.6))})
      add({id:'dolden-salon-'+y+'-'+s,kind:'Sofa',mode:'sit',
        slots:[-3.5,-4.39].map(t=>slot(8.06*s,t,y+.448,y,east*s,.62))})
    }
  }
}

function halden(add) {
  const {slot,rest}=frame(HALDEN,(x,t)=>haldenWorld(x,-t))
  for(const y of landings.slice(1,3)) {
    const eastRoom=y?5.80:5.05,t=y?1.93:2.08
    add({id:'halden-sofa-'+y,kind:'Sofa',mode:'sit',slots:[
      slot(eastRoom,t,y+.476,y,west,.6,-.63),
      slot(eastRoom,t+1,y+.476,y,west,.6,.63)
    ]})
    add({id:'halden-salon-'+y,kind:'Sofa',mode:'sit',slots:[
      slot(26.078,1.78,y+.476,y,east,.6,.57),
      slot(26.078,2.91,y+.476,y,east,.6,-.57)
    ]})
    // Das Tuch am Fussende erhöht die Matratze dort auf 66 cm.
    for(const [x,feet] of [[14.626,west],[17.174,east],[y?8.002:7.32,east],
      [y?11.596:10.388,y?west:east],[20.264,east],[23.867,west]]) {
      const large=x===14.626 || x===17.174
      const bed=slot(x,large?3.06:2.423,y+.63,y,north,.604)
      bed.rest=rest(x,large?2.79:2.112,y+.623,feet,.13,.06,.036)
      add({id:'halden-bett-'+y+'-'+x,kind:'Bett',mode:'bed',slots:[bed]})
    }
  }
}

export function interiorTargets(add) {
  hall(add)
  castle(add)
  baths(add)
  apartments(add)
  dolden(add)
  halden(add)
}
