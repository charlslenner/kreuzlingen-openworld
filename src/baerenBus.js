import { elevation } from './landmarks.js'
import { PostBus, busRoute } from './postBus.js'

// Lokale Spielsimulation ohne Liniennummer. s nimmt nach Süden zu,
// d vom Perron zur Parkseite. Die rechte Tür liegt jeweils 16 cm vor der Kante.
export const edges=[
  {id:'baeren-west',destination:'Löwenkreisel',s:54,d:-3.42},
  {id:'baeren-ost',destination:'Bärenkreisel',s:56,d:3.42}
]

export function baerenRoute({main,platform}) {
  const ref=elevation(main.at(0),main.at(main.length)).point
  const west=s=>platform.point(s,edges[0].d),east=s=>platform.point(s,edges[1].d)
  const north=west(edges[0].s),south=east(edges[1].s)
  // Beide Kreisel gegen den Uhrzeigersinn. Der Spurwechsel erfolgt vor
  // den Perronspitzen im offenen Einmündungsbereich.
  const route=busRoute([
    north,west(39),west(29),west(23),ref(14,4.1),ref(9,5.6),
    ref(5,8.2),ref(0,9.4),ref(-5,8),ref(-8.4,4.4),ref(-9.5,0),
    ref(-8,-5),ref(-4.5,-8.4),ref(0,-9.5),ref(5,-8),ref(9,-4.4),
    ref(14,2.8),ref(19,9.2),east(25),east(32),east(42),
    south,east(72),east(79),east(85),ref(90,10.8),ref(96,3.6),
    ref(101,-3.8),ref(105,-7.9),ref(110,-9.4),ref(115,-8),
    ref(118.4,-4.4),ref(119.6,0),ref(118.2,4.8),ref(115,8.1),
    ref(110,9.4),ref(105,8.2),ref(100,5.7),ref(95,5.2),
    west(89),west(79),west(69)
  ],south)
  const {second,length}=route
  route.speed=5.5
  route.stops=edges
  route.direction=d=>edges[d<second/2 || d>(second+length)/2 ? 0 : 1]
  route.clearance=(bus,buses=[])=>{
    let limit=Infinity
    for(const other of buses) {
      if(other===bus || other.route!==route) continue
      const gap=(other.distance-bus.distance+length)%length
      limit=Math.min(limit,gap-16)
      // Pro Einmündung nur einen Bus zulassen, bis sein Heck die
      // kreuzende Spur wieder verlassen hat. Auch nach einer Blockade.
      const entry=(bus.next===second?0:second)+12
      if(bus.distance<=entry && other.next===bus.next && other.distance>=entry && other.distance<bus.next-12)
        limit=Math.min(limit,entry-bus.distance)
    }
    return Math.max(0,limit)
  }
  return route
}

export function baerenBuses(world,k) {
  const route=baerenRoute(k)
  return [route.length-22,route.second-20].map(d=>new PostBus(world,route,d))
}
