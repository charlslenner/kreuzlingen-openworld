import { SWIM } from './config.js'

// Die Standhöhe bleibt lokal zum Gebäude, die Wasserlinie für die
// Spielfigur liegt in Szenenmetern. Der Übergang gilt in beide Richtungen.
export function poolLevel(site,name,level,depth,edge,lip) {
  const t=Math.min(1,edge/SWIM.rim)
  const lift=t*t*(3-2*t)
  const floor=lip*(1-lift)+(level-Math.min(depth,SWIM.draft))*lift
  return {name,level,depth,floor,surface:site.y+level}
}
