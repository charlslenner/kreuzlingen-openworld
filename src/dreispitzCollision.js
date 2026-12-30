import { houseCollision } from './houseCollision.js'
import { DREISPITZ, dreispitzWorld } from './dreispitzSite.js'
import { dreispitzSeat, foyerDoors, mainFlight, approachSteps, galleryFlight, galleryHeight, landing,
  stageFlight, stageHeight } from './dreispitzLevels.js'

export function dreispitzColliders(world) {
  const bodies=houseCollision(world,DREISPITZ,dreispitzWorld)
  // In den Planmassen ist t die Tiefe ab der Strassenfassade.
  const box=(x,t,u,v,lo,hi,step=false)=>bodies.box(x,-v,u,-t,lo,hi,step)
  const ground=-4,roof=7.58
  const flight=galleryFlight

  // Freitreppe, Sockel und Brüstung. Die Steigungen werden über die
  // Laufhöhen übernommen. Die Unterbauten sperren Fahrzeuge und Kamera.
  const {left,right,start,depth}=mainFlight
  for(const {edge,back,height} of approachSteps) {
    box(left,edge,right,back,ground,height-.025,true)
    box(left-.32,edge,left,back,ground,height+.68)
  }
  for(let j=0;j<mainFlight.count;j++) {
    const t=start+j*depth
    box(left,t,right,t+depth,ground,-1.54*(1-(j+1)/mainFlight.count)-.025,true)
  }
  box(0,-2.43,left-.32,0,ground,1.03)
  box(right+.32,-2.43,22.7,0,ground,1.03)
  for(const x of [left-.16,right+.16]) box(x-.17,start,x+.17,0,ground,.62)
  box(0,0,22.7,46.08,ground,-.045,true)
  box(0,0,.25,46.08,ground,1.26)
  box(0,45.92,22.7,46.1,ground,1.26)
  box(22.7,0,47.7,56.2,ground,-.045,true)
  for(let i=0;i<3;i++) {
    const x=-1.96+2.589*i
    box(x-.076,-3.436,x+.076,-3.284,ground,6.34)
  }
  box(25.19,-3.18,26.09,-2.97,ground,.51)
  for(let i=0;i<5;i++) {
    const x=27.75+i*2.646
    box(x-.66,-3.35,x+.66,-2.03,ground,-.65)
  }
  // Der kleine Treppenkörper endet auf dem geschlossenen Vorbau.
  box(39.98,-2.34,47.64,-2.26,ground,2.65)
  box(47.54,-2.32,47.65,0,ground,1.78)
  box(43.607,-2.32,47.64,0,ground,1.755,true)
  for(let j=0;j<13;j++) {
    const x=39.98+.279*j
    box(x,-2.32,x+.279,0,ground,-1.58+.256*(j+1),true)
  }

  // Fassade, freistehende Türen zur Esplanade und Deckel über der Halle.
  box(22.7,0,47.7,.32,ground,roof)
  box(47.35,.32,47.7,56.2,ground,roof)
  box(22.7,50.43,47.7,56.2,ground,roof)
  box(22.7,0,23,50.43,2.79,roof)
  let previous=0
  for(const [a,b] of foyerDoors) {
    box(22.76,previous,22.92,a+.033,ground,2.79)
    previous=b-.033
  }
  box(22.76,previous,22.92,45.65,ground,2.79)
  box(22.7,45.65,23,50.43,ground,2.79)
  box(22.7,0,47.7,56.2,6.87,roof,true)
  // Garderobe und Ausgaben. Bei beiden Saaltüren stehen die Flügel
  // bis zur Wand offen, über den Durchgängen hängen die Türstürze.
  for(const [a,b] of [[.32,10.75],[15.17,30.865],[35.285,40.55]])
    box(27.97,a,32,b,0,3.055)
  for(const t of [13.01,32.98]) {
    box(31.71,t-2.06,32.03,t+2.06,2.49,3.06)
    for(const side of [-1,1]) {
      const q=t+side*1.924
      box(29.78,q-.142,32.04,q+.142,0,2.49)
    }
  }
  box(23,45.5,flight.left,45.82,0,3.06)
  box(32,.32,47.4,10.74,0,3.06)
  // Vier Blöcke lassen den Mittelgang, den Quergang, die Seitenwege und
  // beide Stirnseiten frei. Die Grenzen folgen der ersten und letzten Schale.
  for(const [first,last] of [[0,9],[10,22]]) {
    for(const [i,j] of [[9,0],[10,19]]) {
      const [x,z]=dreispitzSeat(first,i),[u,v]=dreispitzSeat(last,j)
      box(x-.26,-z-.24,u+.26,-v+.22,0,.84)
    }
  }

  // Die Treppe rechts ersetzt hier einen Teil der massiven Bühnenkante.
  for(let j=0;j<stageFlight.count;j++) {
    const t=stageFlight.start+j*stageFlight.depth
    box(stageFlight.left,t,stageFlight.right,t+stageFlight.depth,0,stageHeight*(j+1)/stageFlight.count,true)
  }
  box(32,40.31,stageFlight.left,40.53,0,stageHeight)
  box(stageFlight.left,40.31,stageFlight.right,40.53,0,stageHeight,true)
  box(stageFlight.right,40.31,47.4,40.53,0,stageHeight)
  box(32,40.53,47.4,50.43,0,stageHeight-.025,true)
  box(32,40.33,33.76,50.43,0,6.9)
  box(45.64,40.33,47.4,50.43,0,6.9)
  box(33.7,40.34,45.7,50.43,5.94,6.9)
  box(33.7,47.65,45.7,50.43,0,5.94)
  for(const t of [40.98,43.56,46.15]) {
    box(33.7,t-.12,34.7,t+.12,.84,5.94)
    if(t>41) box(44.7,t-.12,45.7,t+.12,.84,5.94)
  }
  // Konzertflügel mit Bank, leicht gegen die Bühnenkante gedreht.
  box(38.58,41.88,40.37,43.44,.84,2.79)
  box(40.37,42,41.4,43.12,.84,2.14)
  box(37.94,42.49,38.49,43.29,.84,1.4)

  // Decken auf der Höhe des fertigen OG-Bodens. Über dem Treppenlauf
  // bleibt ein durchgehender Luftraum bis zur obersten Decke frei.
  const slab=(x,t,u,v,base=3.03)=>box(x,t,u,v,base,galleryHeight-.025,true)
  slab(22.91,.32,flight.left,landing,2.88)
  slab(flight.left,.32,32,flight.start)
  slab(22.91,landing,32,50.43)
  slab(32,.32,47.4,10.66)
  box(flight.right,40.55,32,landing,0,6.88)
  box(31.7,landing,32,50.43,0,6.88)
  box(flight.left-.046,flight.start,flight.left+.046,landing,0,4.69)
  box(flight.left,flight.start-.085,flight.right,flight.start,3.11,4.69)
  box(31.81,10.4,32.04,40.46,3.055,4.68)
  box(31.8,10.39,47.4,10.7,3.055,4.68)
  for(const t of [10.6,20.58,30.42,40.3])
    box(27.5,t-.21,32.02,t+.21,3.37,6.9)
  for(const t of [11.15,20.01,21.13,29.85,30.98,39.76])
    box(31.44,t-.36,31.71,t+.36,3.39,6.9)
  return bodies
}
