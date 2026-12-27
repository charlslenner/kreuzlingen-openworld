import { houseCollision } from './houseCollision.js'
import { BERNEGG, world } from './berneggSite.js'

// Lokale Blender-Meter. Y läuft vom Vorplatz zum Garten, H ab Erdgeschoss.
const storey=4.3, start=-.8, end=4.5, steps=23
const rise=storey/steps, tread=(end-start)/steps

function terraceFloor(x,y,h) {
  if(x<4.55) return 8.6
  const radius=Math.hypot(x-11.45,y+3.65)
  // Der Whirlpool ist ein Sitzbecken. Nur der Gartenpool hat eine Schwimmzone.
  if(radius<1.58) return 9.22
  if(radius<=1.88 && h>=9.18) return 9.55
  if(Math.abs(x-11.45)<.82 && y<=-.61 && y>=-1.83)
    return 8.656+.181*Math.min(4,1+Math.floor((-.61-y)/.302))
  return 8.62
}

export function interiorFloor(x,y,h) {
  const a=Math.abs(x), b=Math.abs(y)
  if(x>=-14.5 && x<=-5.5 && y>=-8.31 && y< -7.18) return 0
  if(a>16.16 || b>7.18 && a>4.24) return
  if(b>7.18) {
    if(b<=9.69 && h>=3.92) return 4.34
    if(y>=-9.3 && y<0) return 0
    if(y>0 && y<7.56) return .018
    return
  }
  if(a<1.54 && y>=start && y<end) {
    // Beide Läufe decken sich im Grundriss. Unter der Treppe bleibt der
    // Weg zum Garten offen. Der Fuss folgt der Steigung ohne 23 Kamerastösse.
    const slope=rise+(storey-rise)*(y-start)/(end-start)
    if(h+.38>=storey+slope) return storey+slope
    if(h+.38>=slope) return slope
    return .018
  }
  if(h>=8.22 && x>=-4.36) return terraceFloor(x,y,h)
  if(h>=3.92 && !(a<1.54 && y> -5.45 && y< -2.30)) {
    if(x< -10.26 && y>.26 && y<5.72) return 4.426
    if(x< -4.32 && x> -10.26 && y>.38 && y<2.02) return 4.4
    if(x>6.2 && x<10.7 && y>3.76 && y<6.42) return 4.517
    return a>4.2?4.32:4.3
  }
  if(x>7.35 && x<13.35 && y> -6.08 && y< -1.02) return .071
  return x< -4.2 && y<0 ? .016 : .018
}

export function berneggInteriorColliders(collision) {
  const bodies=houseCollision(collision,BERNEGG,world)
  const {box}=bodies
  function ellipse(x,y,w,d,base,top) {
    const ring=[]
    for(let i=0;i<16;i++) {
      const a=i*Math.PI/8
      ring.push([x+Math.cos(a)*w,y+Math.sin(a)*d])
    }
    bodies.add(ring,top,base)
  }
  // Fenster, Brüstungen und Mauern. Die seitlich offenen Türflügel und
  // Stürze lassen die Mittelachse auch für die Kamera frei.
  for(const s of [-1,1]) {
    box(16*s-.18,-7.18,16*s+.18,7.18,-.4,8.6)
    box(4,7*s-.18,16,7*s+.18,-.4,8.6)
    box(-16,7*s-.18,-4,7*s+.18,s>0?-.4:3.2,8.6)
    for(const j of [-1,1]) {
      box(2.55*j-1.45,7.38*s-.18,2.55*j+1.45,7.38*s+.18,-.4,12.9)
      box(1.17*j-.07,7.99*s-.625,1.17*j+.07,7.99*s+.625,-.4,3.2)
      box(1.17*j-.07,7.99*s-.625,1.17*j+.07,7.99*s+.625,4.3,7.5)
      box(3.94*j-.23,7.14*s-.29,3.94*j+.23,7.14*s+.29,-.4,12.9)
      box(3.92*j-.34,9.38*s-.34,3.92*j+.34,9.38*s+.34,-.4,4)
      box(3.92*j-.05,8.56*s-1.06,3.92*j+.05,8.56*s+1.06,4.32,5.4)
      ellipse(2.84*j,8.55*s,.49,.49,-.25,2.02)
      ellipse(3.08*j,5.92*s,.46,.46,0,1.84)
    }
    box(-1.26,7.38*s-.18,1.26,7.38*s+.18,3.26,4.26)
    box(-1.26,7.38*s-.18,1.26,7.38*s+.18,7.56,12.9)
    box(-4.2,8.54*s-1.16,4.2,8.54*s+1.16,3.96,4.3,true)
    box(-4,9.58*s-.05,4,9.58*s+.05,4.32,5.4)
    // Flügel und seitliche Durchgänge.
    const x=4*s
    for(const [l,r] of [[-7,-4.94],[-2.06,2.06],[4.94,7]]) box(x-.2,l,x+.2,r,0,8.6)
    for(const y of [-3.5,3.5]) for(const h of [0,4.3])
      box(x-.25,y-1.5,x+.25,y+1.5,h+3.04,h+4)
  }
  box(-15.99,-7.2,-14.49,-6.8,-.4,3.2)
  box(-5.4,-7.2,-4,-6.8,-.4,3.2)
  box(-15.82,-.36,-4.2,.45,0,4)
  box(-15.82,-.2,-4.2,.2,4.3,8.3)

  // Decken mit Aussparungen für Treppen und Leuchter.
  for(const h of [4.3,8.6]) {
    box(-16,-7.16,-1.54,7.16,h-.3,h-.04,true)
    box(1.54,-7.16,16,7.16,h-.3,h-.04,true)
    box(-1.54,end,1.54,7.16,h-.3,h-.04,true)
    box(-1.54,-7.16,1.54,h===4.3?-5.45:start,h-.3,h-.04,true)
  }
  box(-1.54,-2.3,1.54,start,4,4.26,true)
  box(-4.4,-7.35,4.4,7.35,12.6,12.9,true)
  box(-1.46,-5.5,1.46,-5.4,4.3,5.37)
  box(-1.46,-2.35,1.46,-2.25,4.3,5.37)
  box(-1.46,-.85,1.46,-.75,8.6,9.67)
  for(const x of [-1.46,1.46]) {
    box(x-.05,-5.45,x+.05,-2.3,4.3,5.37)
    for(const h of [4.3,8.6]) box(x-.05,start,x+.05,end,h,h+1.07)
  }
  for(const h of [0,4.3]) {
    for(let i=0;i<steps;i++) {
      const y=start+i*tread, z=h+(i+1)*rise
      // Die Unterkante sperrt den Kopf und den Kamerastrahl unter dem Lauf.
      box(-1.54,y,1.54,y+tread,z-.30,z-rise,true)
      if(i%3===0) for(const x of [-1.46,1.46])
        box(x-.05,y,x+.05,Math.min(y+3*tread,end),z-.15,z+1.25)
    }
  }
  // Dachgeschoss und Balkontür zur Terrasse.
  box(-4.54,-7.2,-4.18,7.2,8.6,12.9)
  for(const s of [-1,1]) {
    box(4.18,4.15*s-3.05,4.54,4.15*s+3.05,8.6,12.9)
    box(4.96,1.17*s-.07,6.21,1.17*s+.07,8.6,11.76)
    box(4.4,7.11*s-.16,16,7.11*s+.16,8.6,9.89)
  }
  box(4.18,-1.26,4.54,1.26,11.86,12.9)
  box(15.95,-7.12,16.05,7.12,8.6,9.88)
  furnish(box,ellipse)
  return bodies
}

function furnish(box,ellipse) {
  // Die grossen Möbel folgen den Kanten des Blender-Modells. Lose
  // Dekoration und einzelne Stuhlbeine erhalten keine eigenen Körper.
  const floor=(h,items)=>{
    for(const [x,y,u,v,height] of items) box(x,y,u,v,h,h+height)
  }
  // Kamin, Polstergruppe, Esstisch, Küchenzeile und Insel
  floor(0,[
    [14.1,-6.09,14.73,-.91,4],[13.46,-6.16,14.12,-.84,.39],
    [7.61,-5.85,8.89,-1.33,1.05],[8.89,-5.96,11.06,-4.78,1.01],
    [4.25,-1.57,5,1.57,.98],[10.29,.16,15.75,1.26,3.97],
    [10.81,2.78,14.99,4.14,1.08],[5.72,1.75,8.28,5.25,1.02]
  ])
  ellipse(10.74,-3.45,.79,.79,0,.45)
  ellipse(11.42,-4.13,.51,.51,0,.31)
  for(const x of [11.67,12.9,14.13]) ellipse(x,4.56,.3,.32,0,1.07)
  for(const y of [-5.94,5.92]) ellipse(5.15,y,.37,.37,0,1.71)
  // Laufbänder, Freihanteln, Hantelbank und Sandsack
  for(const x of [-13.81,-11.05,-8.29]) {
    box(x-.55,4.24,x+.55,6.46,0,.3)
    box(x-.57,5.88,x+.57,6.14,0,1.74)
  }
  floor(0,[[-10.34,.5,-5.07,1.12,1.38],[-13.56,.88,-10.68,1.38,1.65],
    [-12.4,1.38,-11.84,2.65,.62]])
  ellipse(-14.72,2.28,.33,.33,.62,2.5)
  // Billard, Ruheliegen und gläserne Duschwände
  floor(4.3,[[-11.99,-4.59,-8.01,-2.41,.96],[-15.31,-5.4,-14.23,-1.8,1],
    [-10.26,.2,-4.32,.44,3.94]])
  for(const x of [-14.35,-6.32]) ellipse(x,-1.14,.43,.43,4.3,6.22)
  for(const x of [-8.93,-6.01]) box(x-.54,4.52,x+.54,6.54,4.3,5.24)
  for(const x of [-8.72,-5.91]) box(x-.99,2.01,x+.99,2.05,4.3,7.07)
  ellipse(-7.47,5.25,.42,.42,4.3,4.97)
  // Saunakabine mit mittigem Eingang, Bänken und Ofenschutz.
  floor(4.3,[[-15.77,.24,-15.49,5.7,3.31],[-15.49,.24,-10.26,.47,3.31],
    [-15.49,5.47,-10.26,5.7,3.31],[-10.4,.3,-10.25,2.48,3],
    [-10.4,4.52,-10.25,5.7,3],[-12.14,.4,-10.8,2.19,1.17]])
  box(-15.77,.24,-10.26,5.72,7.305,7.62,true)
  box(-10.42,2.45,-10.21,4.55,7.15,7.43)
  for(let i=0;i<3;i++) {
    const x=-15.43+.59*i, y=5.412-.59*i, top=5.488-.35*i
    box(x,.47,x+.59,5.43,4.3,top)
    box(-13.66,y-.59,-10.48,y,4.3,top)
  }
  // Suite, Ankleide und Bad
  floor(4.3,[[4.2,-.79,11.6,-.35,4],[11.51,-.55,11.7,2.4,4],
    [11.51,4.7,11.7,6.8,4],[11.68,-.42,12.31,2.2,3.7],[11.68,4.82,12.31,6.13,3.7],
    [14.69,-.42,15.34,6.13,3.7],[12.64,5.36,14.36,6.12,.76],
    [6.99,-3.69,9.93,-.79,.9],[7.3,-4.51,9.62,-3.82,.56],
    [6.68,-.35,11.3,.48,1.04],[6.65,-.35,6.69,1.49,3.03]])
  for(const x of [6.32,10.6]) box(x-.46,-1.77,x+.46,-.79,4.3,4.95)
  box(11.51,2.4,11.7,4.7,7.39,8.3)
  ellipse(8.45,5.09,1.37,.77,4.51,5.16)
  for(const [x,y] of [[4.98,-1.51],[15.08,-5.99],[5.1,5.85]]) ellipse(x,y,.3,.3,4.3,6.12)
  // Dachlounge, Pergola und Whirlpool-Treppe
  floor(8.6,[[6.6,4.5,11.56,5.51,1.08],[6.61,2.51,7.59,4.5,1.08],
    [10.9,2.11,11.82,4.2,1.05],[8.17,2.59,10.51,3.99,.69],
    [6.04,2.95,6.14,5.7,2.66]])
  for(const x of [6.09,12.36]) for(const y of [1.52,5.78])
    box(x-.1,y-.1,x+.1,y+.1,8.6,11.4)
  box(6,1.43,12.46,5.87,11.24,11.53,true)
  for(const x of [6.34,8.12]) box(x-.51,-4.86,x+.51,-2.44,8.6,9.29)
  for(const [x,y] of [[5.28,5.99],[14.9,5.95],[14.92,-5.89],[5.32,-5.96],[5.22,1.68],[14.82,2.92]])
    ellipse(x,y,.41,.41,8.6,9.88)
  for(const x of [10.76,12.14]) box(x-.034,-1.98,x+.034,-.96,8.78,9.83)
  for(let i=0;i<4;i++) box(10.63,-.91-i*.302,12.27,-.61-i*.302,8.62,8.837+i*.181,true)
  ellipse(11.45,-3.65,1.88,1.88,8.6,8.98)
}
