// Nur Aufnahmen der passenden Gruppe verwenden. Vite löst jede Datei
// relativ zum Spiel auf und bettet sie in der Einzeldatei ein.
export const voiceFiles={
  male:[
    new URL('./Stimme-bereinigt.mp3',import.meta.url),
    new URL('./Stimme-1828-bereinigt.mp3',import.meta.url),
    new URL('./Stimme-1829-bereinigt.mp3',import.meta.url),
    new URL('./Stimme-1837-bereinigt.mp3',import.meta.url),
    new URL('./Stimme-1839-bereinigt.mp3',import.meta.url),
    new URL('./Stimme-1845-bereinigt.mp3',import.meta.url)
  ],
  female:[]
}

export class VoicePool {
  buffers=[]
  played=new Set()

  async load(ctx,files) {
    await Promise.all(files.map(async url=>{
      try {
        const response=await fetch(url)
        if(!response.ok) throw Error('HTTP '+response.status)
        this.buffers.push(await ctx.decodeAudioData(await response.arrayBuffer()))
      } catch(error) {
        console.warn('Eine NPC-Aufnahme konnte nicht geladen werden.',error)
      }
    }))
  }

  // Erst beim Abspielen ziehen. Auch zwischen zwei Runden und beim
  // Wechsel der sprechenden Person keine direkte Wiederholung.
  take(random=Math.random) {
    const {buffers,played}=this
    if(!buffers.length) return
    if(played.size===buffers.length) played.clear()
    const options=buffers.filter(clip=>!played.has(clip) && (buffers.length===1 || clip!==this.last))
    const clip=options[Math.floor(random()*options.length)]
    played.add(clip)
    this.last=clip
    return clip
  }
}
