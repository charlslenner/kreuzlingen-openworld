import { MathUtils } from 'three'
import { FLIGHT } from './config.js'

// Eine gemeinsame Schleife für die sechs Druckstösse pro Umdrehung,
// die tiefe Lastschwankung und das Turbinenpfeifen. Ganze Perioden und
// umlaufende Impulsenden verhindern einen Sprung an der Puffergrenze.
const sampleRate=24000, turns=14, tau=Math.PI*2
export function rotorWave() {
  const wave=new Float32Array(sampleRate*2)
  let seed=923
  const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648-1)
  for(let i=0;i<turns*6;i++) {
    const amplitude=.8+.19*Math.cos(tau*i/6)+.14*noise()
    const start=Math.round((i+.03+.024*noise())*wave.length/(turns*6))
    let air=0
    for(let j=0;j<sampleRate*.055;j++) {
      const t=j/sampleRate
      air+=.27*(noise()-air)
      const thump=Math.sin(tau*86*t)*Math.exp(-95*t)
      const rush=(.29*Math.sin(tau*211*t)+air*.87)*Math.exp(-157*t)
      wave[(start+j)%wave.length]+=amplitude*(thump+rush)*(1-Math.exp(-2600*t))
    }
  }
  let sum=0
  for(let i=0;i<wave.length;i++) {
    const phase=tau*i/wave.length
    const turbine=Math.sin(phase*1685+.8*Math.sin(phase*17))
    const tail=Math.sin(phase*313+.42*Math.sin(phase*turns))
    sum+=wave[i]=.79*Math.tanh(wave[i]+.062*turbine+.09*tail)
  }
  for(let i=0;i<wave.length;i++) wave[i]-=sum/wave.length
  return wave
}

export class RotorSound {
  constructor(audio,pan) {
    const {ctx}=audio
    this.ctx=ctx
    if(!audio.rotorBuffer) {
      const samples=rotorWave()
      audio.rotorBuffer=ctx.createBuffer(1,samples.length,sampleRate)
      audio.rotorBuffer.getChannelData(0).set(samples)
    }
    this.source=ctx.createBufferSource()
    this.source.buffer=audio.rotorBuffer
    this.source.loop=true
    this.filter=ctx.createBiquadFilter()
    this.filter.type='lowpass'
    this.filter.Q.value=.4
    this.gain=ctx.createGain()
    this.gain.gain.value=0
    this.pan=ctx.createStereoPanner()
    this.pan.pan.value=pan
    this.source.connect(this.filter).connect(this.gain).connect(this.pan).connect(audio.vehicles)
    this.source.start()
  }

  update(body,volume,pan,distance,dt) {
    const t=this.ctx.currentTime
    const approach=MathUtils.clamp(((this.distance??distance)-distance)/Math.max(.001,dt),-42,42)
    this.distance=distance
    const rate=FLIGHT.rotorSpeed*body.rotor/(turns*Math.PI)/(1-approach/343)
    const load=Math.min(1,Math.abs(body.speed)/FLIGHT.speed+Math.max(0,body.velocity.y)/FLIGHT.climb)
    this.source.playbackRate.setTargetAtTime(rate,t,.034)
    this.filter.frequency.setTargetAtTime(500+body.rotor*(1820+1650*load)/(1+distance*.035),t,.045)
    this.gain.gain.setTargetAtTime(volume*body.rotor*(.53+.16*load),t,.042)
    this.pan.pan.setTargetAtTime(pan,t,.06)
  }

  stop() {
    const t=this.ctx.currentTime,end=t+.025
    this.gain.gain.setValueAtTime(this.gain.gain.value,t)
    this.gain.gain.linearRampToValueAtTime(0,end)
    this.source.onended=()=>{
      for(const node of [this.source,this.filter,this.gain,this.pan]) node.disconnect()
    }
    this.source.stop(end)
    return end
  }
}
