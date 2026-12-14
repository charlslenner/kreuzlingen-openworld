import clipping from 'polygon-clipping'
import { members, model } from './city.mjs'
import { inside, signedArea } from './seams.mjs'

const homes = ['664887', '190066213']

export async function residentialSurvey(paths, base) {
  const models = []
  for (const path of paths) for await (const xml of members(path, 700)) {
    const egid = xml.match(/name="EGID">\s*<gen:value>(\d+)</)?.[1]
    if (homes.includes(egid)) models.push(model(xml))
  }
  if (models.length !== homes.length || homes.some(id => models.filter(b => b?.egid === id).length !== 1))
    throw Error('CityGML-Modelle an Tellstrasse und Gottliebenstrasse prüfen')

  function footprint(point) {
    const matches = base.buildings.filter(b => inside(b.p, point))
    if (matches.length !== 1) throw Error('Wohnhaus-Grundrisszuordnung prüfen')
    return matches[0]
  }

  const tell = footprint([300, 576])
  const tellGarage = footprint([292, 588])
  const gott = footprint([45, -426])
  // Separate the corner house at the surveyed seams of the attached row.
  const corner = [[32, -440], [58, -440], [51.81, -421.22], [48.7, -422.86],
    [47.79, -421.15], [46.33, -421.89], [46.04, -421.33], [40.66, -424.17],
    [40.9, -424.65], [37, -422.62], [31, -425]]
  const gottSurvey = models.find(b => b.egid === '190066213')
  const remainder = clipping.difference([gott.p], [corner], [gottSurvey.p])
  const area = ring => Math.abs(signedArea(ring))
  if (remainder.some(rings => rings.length !== 1) ||
      remainder.reduce((sum, [ring]) => sum + area(ring), 0) < .7 * area(gott.p))
    throw Error('Abtrennung des Eckhauses von der Häuserzeile prüfen')

  return {
    source: '© swisstopo, swissBUILDINGS3D 3.0 Beta und ch.swisstopo.base.vt',
    origin: base.origin,
    replaced: [tell.p, tellGarage.p, gott.p],
    retained: remainder.filter(([ring]) => area(ring) > .5)
      .map(([ring]) => ({h: gott.h, p: ring.slice(0, -1)})),
    models: models.sort((a, b) => homes.indexOf(a.egid) - homes.indexOf(b.egid))
  }
}
