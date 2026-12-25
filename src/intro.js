// Die Steuerung und die Spieluhr werden erst nach dem Intro eingerichtet.
export function playIntro(doc=document) {
  const overlay=doc.getElementById('intro')
  const video=doc.getElementById('introVideo')
  const play=doc.getElementById('introPlay')
  const sound=doc.getElementById('introSound')
  const skip=doc.getElementById('introSkip')
  const events=new AbortController()
  const {signal}=events
  let resolve,timeout
  const done=new Promise(end=>{ resolve=end })

  function finish() {
    if(signal.aborted) return
    events.abort()
    clearTimeout(timeout)
    video.pause()
    // Auch beim frühen Überspringen den laufenden Download freigeben.
    video.removeAttribute('src')
    video.load()
    overlay.textContent='Spiel wird vorbereitet …'
    resolve()
  }

  // Bei einer unterbrochenen Verbindung kann das Fehlerereignis ausbleiben.
  function progress() {
    clearTimeout(timeout)
    if(!doc.hidden && play.hidden) timeout=setTimeout(finish,12000)
  }
  function waitForTap() {
    if(!video.paused || signal.aborted) return
    clearTimeout(timeout)
    if(!doc.hidden && !video.ended) play.hidden=false
  }
  async function start() {
    if(doc.hidden || signal.aborted) return
    play.hidden=true
    progress()
    try {
      await video.play()
    } catch(error) {
      if(video.error || error.name==='NotSupportedError') finish()
      else waitForTap()
    }
  }
  video.muted=true
  video.addEventListener('ended',finish,{signal})
  video.addEventListener('error',finish,{signal})
  video.addEventListener('timeupdate',progress,{signal})
  video.addEventListener('pause',waitForTap,{signal})
  play.addEventListener('click',start,{signal})
  sound.addEventListener('click',()=>{
    video.muted=!video.muted
    sound.setAttribute('aria-pressed',String(!video.muted))
    sound.querySelector('span').textContent=video.muted?'Ton einschalten':'Ton ausschalten'
    if(video.paused) start()
  },{signal})
  skip.addEventListener('click',finish,{signal})
  doc.addEventListener('keydown',event=>{
    if(event.repeat || event.altKey || event.metaKey || event.ctrlKey) return
    const activate=event.code==='Space' || event.code==='Enter'
    if(event.code==='Escape' || activate && event.target.tagName!=='BUTTON') {
      event.preventDefault()
      event.stopPropagation()
      finish()
    }
  },{signal})
  doc.addEventListener('visibilitychange',()=>{
    if(doc.hidden) {
      clearTimeout(timeout)
      video.pause()
    } else if(play.hidden) start()
  },{signal})
  if(video.error) finish()
  else start()
  return {done,finish}
}
