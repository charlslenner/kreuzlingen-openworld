import { railHead } from './bahnhofRails.js'

// Im Koordinatensystem des GTW, Höhen ab Schienenoberkante. Die Körper
// folgen wie das Gleis dem Gelände. Nur die Schiebetritte liegen waagrecht.
export function addThurboPhysics(world,train) {
  const {point,doors,length}=train
  const release=[]
  const rect=(a,b,l,r)=>[point(a,l),point(b,l),point(b,r),point(a,r)]
  function solid(a,b,l,r,top=3.85,base=0) {
    release.push(world.add(rect(a,b,l,r),railHead+top,base?railHead+base:0))
  }
  function tread(a,b,y) {
    release.push(world.add(rect(a,b,-1.4,1.39),railHead+y,0,null,true))
  }

  // Durchgehende Rückwand, gesperrte Führerstände und Kupplungen.
  const nose=[[.54,-.67],[.81,-1.24],[1.34,-1.5],[3.81,-1.5],
    [3.81,1.5],[1.34,1.5],[.81,1.24],[.54,.67]]
  for(const end of [x=>x,x=>length-x]) {
    release.push(world.add(nose.map(([x,z])=>point(end(x),z)),railHead+3.85))
    solid(end(0),end(.57),-.45,.45,1.32)
    for(const z of [-.89,.89]) solid(end(.27),end(.83),z-.21,z+.21,1.23,.83)
  }
  solid(3.72,length-3.72,-1.5,-1.4)
  solid(3.72,length-3.72,-1.5,1.5,3.85,3)
  let start=3.72
  for(const x of doors) {
    solid(start,x-.75,1.39,1.5)
    start=x+.75
    // Die geöffneten Flügel liegen aussen neben dem Einstieg.
    solid(x-1.56,x-.75,1.5,1.68,3.09)
    solid(x+.75,x+1.56,1.5,1.68,3.09)
    for(const post of [x-.934,x+.934]) {
      solid(post-.06,post+.06,1.06,1.4,3)
      solid(post-.06,post+.06,-1.4,-1.06,3)
    }
    for(const {from,to,y} of train.steps(x))
      release.push(world.add(rect(x-.75,x+.75,from,to),y,0,null,true,0))
  }
  solid(start,length-3.72,1.39,1.5)
  for(const x of [7.55,9.175,30.466,44.983])
    solid(x-.074,x+.074,-.483,.483,2.89,2.71)

  // Zwei Stufen je Hochflurbereich. Die Trittflächen reagieren nur auf
  // den Fusspunkt, damit das Hinuntergehen am Rand ohne Sprung gelingt.
  const low=.585,mid=(low+1)/2
  tread(3.72,6.957,1)
  tread(6.957,7.222,mid)
  tread(7.222,32.825,low)
  tread(32.825,33.09,mid)
  tread(33.09,39.068,1)
  tread(39.068,39.333,mid)
  tread(39.333,47.342,low)
  tread(47.342,47.607,mid)
  tread(47.607,length-3.72,1)

  // Die Bänke bilden pro Gangseite einen zusammenhängenden Block.
  // Über den Lehnen bleibt der Kameraschwenk bis zur Fensterwand frei.
  for(const [a,b,floor] of [
    [3.8,6.92,1],[11.21,17.12,low],[22.36,30.08,low],
    [33.13,36.54,1],[37.34,39.01,1],[39.61,44.76,low],[47.68,50.65,1]
  ]) {
    solid(a,b,-1.4,-.37,floor+1.24)
    solid(a,b,.37,1.4,floor+1.24)
  }
  for(const [a,b] of [[6.89,7.28],[32.76,33.17],[38.99,39.39],[47.28,47.69]]) {
    solid(a,b,-1.4,-.43,2.8)
    solid(a,b,.43,1.4,2.8)
  }
  solid(9.3,11.22,-1.4,-.38,3)
  solid(9.53,10.96,1.1,1.4,1.82)
  // Abschlusswände, schmaler Durchgang durch das Antriebsmodul und Faltenbalg.
  for(const [a,b] of [[17.11,22.27],[36.57,37.34]]) {
    solid(a,b,-1.4,-.54)
    solid(a,b,.54,1.4)
  }
  solid(17.11,22.27,-.54,.54,3,2.75)
  return ()=>{ for(const remove of release) remove() }
}
