import { randomSequence } from './geometry.js'

// Periodic noise at several scales gives each material both grain and mottling.
export function surfacePixels(size,seed,color,scales,grain) {
  const random=randomSequence(seed)
  const layers=scales.map(([cells,strength])=>({
    cells,strength, values:Float32Array.from({length:cells*cells},()=>random()-.5)
  }))
  const pixels=new Uint8ClampedArray(size*size*4)
  const fade=t=>t*t*(3-2*t)
  const mix=(a,b,t)=>a+(b-a)*t
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    let shade=(random()-.5)*grain
    for(const {cells,strength,values} of layers) {
      const u=x*cells/size,v=y*cells/size
      const i=Math.floor(u),j=Math.floor(v),next=(i+1)%cells
      const a=j*cells,b=((j+1)%cells)*cells
      const t=fade(u-i)
      shade+=strength*mix(mix(values[a+i],values[a+next],t),
        mix(values[b+i],values[b+next],t),fade(v-j))
    }
    const index=(y*size+x)*4
    pixels.set([color[0]+shade,color[1]+shade,color[2]+shade,255],index)
  }
  return pixels
}
