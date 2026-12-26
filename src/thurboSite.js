import { bahnhof } from './area.js'
import { across, railHead } from './bahnhofRails.js'
import { islandEdge } from './bahnhofPerrons.js'
import { openings } from './bahnhofAccess.js'
import { terrain } from './terrain.js'

// Ab der Westkupplung in Richtung Osten. Lokales +z zeigt zum Inselperron.
// Die Gerade liegt ganz auf derselben Kartenkante, vor der östlichen Rampe.
const start=40,track=across(start)[2]
const [x0,z0]=bahnhof.point(start,track.at(start))
const [x1,z1]=bahnhof.point(start+1,track.at(start+1))
const c=(x1-x0)/track.scale,s=(z1-z0)/track.scale
const deck=openings.find(o=>o.id==='inselOst').height
function point(x,z=0) {
  return [x0+c*x-s*z,z0+s*x+c*z]
}
function local(x,z) {
  return [(x-x0)*c+(z-z0)*s,(z-z0)*c-(x-x0)*s]
}
function railY(x) {
  return terrain(x0+c*x,z0+s*x)+railHead
}
function edge(x) {
  return (track.at(start+x/track.scale)-islandEdge)*track.scale
}
function platformY(x) {
  return terrain(...point(x,edge(x)))+deck
}
function steps(x) {
  const y=platformY(x),rise=(railY(x)+.585-y)/3
  return [{from:1.39,to:1.80,y:y+2*rise},{from:1.80,to:2.21,y:y+rise}]
}

export const thurbo=Object.freeze({
  length:54.447,doors:Object.freeze([8.28,31.65,46.167]),yaw:Math.atan2(-s,c),
  point,local,railY,edge,platformY,steps
})
