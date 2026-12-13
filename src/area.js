import german from './konstanz.json' with { type: 'json' }
import data from './area.json' with { type: 'json' }

// Rotate the metric map so the shop door faces +Z. The shop front spans
// two shared survey vertices. Coordinates in the JSON are east and south.
const left = data.shop.p[0], right = data.shop.p.at(-1)
const X = (right[0]+left[0])/2, Z = (right[1]+left[1])/2
export const rotation = Math.atan2(left[1]-right[1],right[0]-left[0])
const c = Math.cos(rotation), s = Math.sin(rotation)
function project([x,z]) {
  return [(x-X)*c-(z-Z)*s, (x-X)*s+(z-Z)*c]
}
function projectObject(obj) { return {...obj, p: obj.p.map(project)} }

export const dataCoverage = data.coverage
export const centre = project([0,0])
export const buildings = data.buildings.concat(german.buildings).map(projectObject)
export const trees = data.trees.concat(german.trees).map(project)
export const roads = data.roads.concat(german.roads).map(projectObject)
export const shop = projectObject(data.shop)
export const canopy = projectObject(data.canopy)
export const spawn = { x: 3.2, z: 22.8, yaw: Math.atan2(3.2,22.8) }
