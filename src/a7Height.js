import data from './a7Height.json' with { type:'json' }

// Pro Zeile nur die belegten Streifen ablegen. Die meisten Koordinaten im
// umschliessenden Rechteck liegen weit von der Autobahn entfernt.
function decode({step,scale,rows}) {
  const grid=new Map()
  for(const [j,start,text] of rows) {
    const bytes=atob(text),heights=new Float32Array(bytes.length)
    let h=0,count=0
    for(let i=0;i<bytes.length;i++) {
      const b=bytes.charCodeAt(i)
      if(b===128) h=(bytes.charCodeAt(++i)|bytes.charCodeAt(++i)<<8)<<16>>16
      else h+=b<128?b:b-256
      heights[count++]=400+h/scale
    }
    if(!grid.has(j)) grid.set(j,[])
    grid.get(j).push({start,end:start+count-1,heights})
  }
  function row(j,i,t) {
    const runs=grid.get(j)
    if(runs) for(const {start,end,heights} of runs) {
      if(i<start||i>=end) continue
      return (1-t)*heights[i-start]+t*heights[i-start+1]
    }
    return null
  }
  return (east,south)=>{
    const x=(east-data.offset[0])/step,z=(south-data.offset[1])/step
    const i=Math.floor(x),j=Math.floor(z)
    const a=row(j,i,x-i),b=row(j+1,i,x-i)
    return a===null||b===null?null:a+(b-a)*(z-j)
  }
}
const detail=decode(data.detail),landscape=decode(data.landscape)

// Ost/Süd relativ zum amtlichen Stationspunkt, vor der Szenendrehung.
// Absolute Geländehöhe in Metern LN02, ausserhalb der Abdeckung null.
export function a7Elevation(east,south) {
  return detail(east,south)??landscape(east,south)
}
