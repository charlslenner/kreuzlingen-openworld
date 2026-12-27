import fs from 'node:fs'
import { unzipSync } from 'three/addons/libs/fflate.module.js'

const url='https://data.geo.admin.ch/ch.swisstopo.digitales-hoehenmodell_25/data.zip'
const cache='.cache/terrain/a7-dhm25-200m.zip'
fs.mkdirSync('.cache/terrain',{recursive:true})
if(!fs.existsSync(cache)) {
  const r=await fetch(url,{signal:AbortSignal.timeout(120000)})
  if(!r.ok) throw Error(url+' HTTP '+r.status)
  fs.writeFileSync(cache,Buffer.from(await r.arrayBuffer()))
}

// © swisstopo, DHM25 / 200 m, ESRI ASCII GRID in LV03/LN02.
// Das Archiv enthält auch ein umfangreiches DXF. Nur die Matrix öffnen.
const grid=unzipSync(fs.readFileSync(cache),{filter:f=>f.name==='DHM200.asc'})['DHM200.asc']
if(!grid) throw Error('DHM200.asc im DHM25-Archiv prüfen')
const tokens=new TextDecoder().decode(grid).matchAll(/\S+/g)
const header={}
for(let i=0;i<6;i++) {
  const key=tokens.next().value[0].toUpperCase()
  header[key]=Number(tokens.next().value[0])
}
const {NCOLS,NROWS,XLLCORNER,YLLCORNER,CELLSIZE:step,NODATA_VALUE}=header
if(step!==200||!Number.isFinite(NODATA_VALUE)) throw Error('DHM25-Rasterweite und Leerwert prüfen')

// Für die Fernansicht die Zentren im 200-m-Netz über den geänderten
// Koordinatenursprung an LV95 annähern. Details in docs/A7-Fernsicht.md.
const west=2707000,south=1261000
const width=1+(2740000-west)/step,height=1+(1289000-south)/step
const column=(west-2000000-XLLCORNER-step/2)/step
const row=(south-1000000-YLLCORNER-step/2)/step
if(!Number.isInteger(column)||!Number.isInteger(row)||column<0||row<0||
  column+width>NCOLS||row+height>NROWS) throw Error('Ausdehnung der DHM25-Matrix prüfen')

// Die Datei läuft ab Norden. Zeilen können umbrochen sein, daher
// Stützpunkte zählen und nur Werte aus dem Ausschnitt speichern.
const heights=new Array(width*height).fill(-1)
let count=0
for(const [token] of tokens) {
  const i=count%NCOLS-column,j=NROWS-1-Math.floor(count/NCOLS)-row
  count++
  if(i<0||i>=width||j<0||j>=height) continue
  const value=Number(token)
  if(value===NODATA_VALUE) continue
  if(!(value>300&&value<1200)) throw Error('DHM25-Höhe prüfen bei '+(west+i*step)+' / '+(south+j*step))
  heights[j*width+i]=Math.round(value)
}
if(count!==NCOLS*NROWS) throw Error('Anzahl der DHM25-Stützpunkte prüfen')
const valid=heights.filter(h=>h!==-1)
if(valid.length<width*height*.55) throw Error('DHM25-Abdeckung unzureichend')
fs.writeFileSync('src/a7Hills.json',JSON.stringify({west,south,width,height,step,heights})+'\n')
console.log({width,height,valid:valid.length,gaps:heights.length-valid.length,
  min:Math.min(...valid),max:Math.max(...valid)})
