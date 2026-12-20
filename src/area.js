import { customsRoofs } from './customs.js'
import seam from './borderOsm.json' with {type:'json'}
import { boundary } from './boundary.js'
import data from './area.json' with { type: 'json' }
import detail from './detail.json' with { type: 'json' }
import landmarkSurvey from './landmarkSurvey.json' with { type: 'json' }
import residentialSurvey from './residentialSurvey.json' with { type: 'json' }
import orientation from './orientation.json' with { type: 'json' }
import { WORLD } from './config.js'
import { createSchuetzen34 } from './schuetzen34.js'
import { createLandmark, garageFrontage } from './landmarks.js'
import { createResidentialLandmark } from './residentialLandmarks.js'
import { konstanzerFacade } from './konstanzerFacades.js'
import { streetTrees } from './konstanzerStreet.js'
import { finkernFacade } from './finkernFacades.js'
import { finkernTrees } from './finkernStreet.js'
import { rebstockFacade } from './rebstockFacades.js'
import { rebstockTrees } from './rebstockGardens.js'
import { unterseeFacade } from './unterseeFacades.js'
import { unterseeAxis, unterseeTrees } from './unterseeStreet.js'
import { emmishofenAxis } from './emmishofenAxis.js'
import { emmishofenTrees } from './emmishofenStreet.js'
import { emmishofenFacades } from './emmishofenFacades.js'
import { brueckenAxis } from './brueckenAxis.js'
import { brueckenFacades } from './brueckenFacades.js'
import { brueckenTrees } from './brueckenStreet.js'
import { hauptAxis } from './hauptAxis.js'
import { hauptTrees } from './hauptStreet.js'
import { hauptFacades } from './hauptFacades.js'
import { kreiselAxis } from './kreiselAxis.js'
import { kreiselTrees } from './kreiselStreet.js'
import { kreiselFacades } from './kreiselFacades.js'
import { bahnhofAxis } from './bahnhofAxis.js'
import { bahnhofFacades } from './bahnhofFacades.js'
import { loewenAxis } from './loewenAxis.js'
import { loewenFacades } from './loewenFacades.js'
import { loewenTrees } from './loewenStreet.js'

// Rotate the metric map so the shop door faces +Z. The shop front spans
// two shared survey vertices. Coordinates in the JSON are east and south.
const left = data.shop.p[0], right = data.shop.p.at(-1)
const X = (right[0]+left[0])/2, Z = (right[1]+left[1])/2
export const rotation = Math.atan2(left[1]-right[1],right[0]-left[0])
const c = Math.cos(rotation), s = Math.sin(rotation)
export function project([x,z]) {
  return [(x-X)*c-(z-Z)*s, (x-X)*s+(z-Z)*c]
}
function projectObject(obj) { return {...obj, p: obj.p.map(project)} }

export const dataCoverage = data.coverage
export const centre = project([0,0])
export const country=boundary(project,data.origin)
if(detail.radius!==WORLD.detailRadius || orientation.radius!==detail.radius)
  throw Error('Detaildaten für den Testbereich neu erzeugen')
if(String(residentialSurvey.origin)!==String(data.origin)) throw Error('Wohnhaus-Vermessung prüfen')
const replaced=new Set(detail.replaced.concat(landmarkSurvey.replaced,residentialSurvey.replaced).map(String))
const base=data.buildings.filter(b=>!replaced.has(String(b.p)))
if(data.buildings.length-base.length!==replaced.size) throw Error('Geänderte Grundrisse prüfen')
const surveyed=detail.models.concat(landmarkSurvey.models,residentialSurvey.models).map(m=>({
  ...projectObject(m),v:m.v.map(([x,z,y])=>{
    const [u,w]=project([x,z])
    return [u,y,w]
  })
}))
export const buildings = base.concat(seam.buildings,residentialSurvey.retained).map(projectObject).concat(surveyed)
export const schuetzen34=surveyed.find(b=>b.egid==='191660695')
if(schuetzen34) schuetzen34.site=createSchuetzen34(schuetzen34)
export const streets=orientation.streets.map(projectObject)
export const places=orientation.places.map(o=>({...o,pt:project(o.pt)}))
for(const building of surveyed) {
  if(building!==schuetzen34) {
    const site=createLandmark(building,places) ?? createResidentialLandmark(building,project)
    if(site) building.site=site
  }
}
export const parking=orientation.parking.map(p=>p.map(project))
for(const house of buildings) {
  if(house.site) continue
  if(house.egid==='400059335') {
    house.frontage=garageFrontage(house)
    continue
  }
  const frontage=konstanzerFacade(house)
  if(frontage) house.frontage={...frontage,street:'Konstanzerstrasse'}
  else {
    const detail=finkernFacade(house) ?? rebstockFacade(house) ?? unterseeFacade(house)
    if(detail) house.frontage=detail
  }
}
export const surface=detail.surface
export const crossings=[[-14.5,-.5],[-73,118],[168,19]].map(project)
// Rows traced on the local orthophoto. First and last ends of the kerb
// plus the direction into the row, expressed in metres east and south.
export const bays=[
  [[-54,-38],[-36,-29],-8],
  [[-70,-19],[-57,-45],11],
  [[-35,-11],[-21,-19],6],
  [[53,-113],[67,-106],-6],
  [[130,-115],[135,-135],8],
  [[136,12],[146,14],4],
  [[-58,144],[-39,134],8]
].map(([a,b,count])=>({p:[project(a),project(b)],count}))
export const trees = data.trees.map(project).filter(p=>country.inside(...p))
streetTrees(trees)
finkernTrees(trees)
rebstockTrees(trees)
export const roads = data.roads.concat(seam.roads).map(projectObject)
export const untersee=unterseeAxis(roads)
unterseeTrees(untersee,trees)
export const emmishofen=emmishofenAxis(roads,project)
emmishofenFacades(buildings,project,emmishofen)
emmishofenTrees(emmishofen,trees)
export const bruecken=brueckenAxis(roads,project)
brueckenFacades(buildings,project)
brueckenTrees(bruecken,trees)
export const haupt=hauptAxis(roads,project)
hauptFacades(buildings,project,haupt)
hauptTrees(haupt,trees)
export const kreisel=kreiselAxis(roads,project,haupt)
kreisel.trimmed=kreiselTrees(kreisel,trees)
kreiselFacades(buildings,project)
export const bahnhof=bahnhofAxis(roads,project,trees)
bahnhofFacades(buildings,project,bahnhof)
customsRoofs(buildings,project)
export const loewen=loewenAxis(roads,project,kreisel)
loewenFacades(buildings,project)
loewenTrees(loewen,trees)
// Die dokumentierten Achsen behalten ihre Kartenanker. Sichtbare Striche
// und Kollisionsflächen enden am amtlichen Polygon.
const retained=buildings.flatMap(house=>{
  const parts=country.clipBuilding(house)
  // Eine einzelne Überdachung kann nach dem Schnitt zwei Teilflächen
  // haben. Das individuelle Modell einmal zeichnen, beide Teile kollidieren.
  if(parts.length>1 && house.frontage) {
    const {solids,top,base}=house.frontage
    for(const {p} of parts.slice(1)) solids.push({p,top,base})
    return [parts[0]]
  }
  return parts
})
buildings.splice(0,buildings.length,...retained)
const clipped=roads.flatMap(country.clipRoad)
roads.splice(0,roads.length,...clipped)
export const shop = projectObject(data.shop)
export const canopy = projectObject(data.canopy)
export const spawn = { x: 3.2, z: 22.8, yaw: Math.atan2(3.2,22.8) }
