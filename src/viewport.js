// The CSS rectangle defines the projection. Render scale changes pixel
// density only, including when the iOS home screen app changes orientation.
export function dimensions(width,height,dpr,resolution) {
  if(!(width>0 && height>0)) return null
  const scale=Math.min(dpr || 1,2,Math.sqrt(2_000_000/(width*height)))*resolution
  return {
    aspect:width/height,
    pixelsX:Math.max(1,Math.round(width*scale)),
    pixelsY:Math.max(1,Math.round(height*scale))
  }
}

export function setupViewport(canvas,renderer,camera,wake) {
  const stage=canvas.parentElement
  const visual=window.visualViewport
  let scale=1, pending=0, timeout

  function apply() {
    pending=0
    if(document.hidden) return
    // WebKit sometimes reports the previous orientation for the first event.
    // CSS dvh/dvw is the fallback until the visible rectangle catches up.
    const valid=visual?.width>0 && visual.height>0 && Math.abs(visual.scale-1)<.01 &&
      (visual.width>visual.height)===(innerWidth>innerHeight)
    const w=valid ? visual.width+'px' : ''
    const h=valid ? visual.height+'px' : ''
    if(stage.style.width!==w) stage.style.width=w
    if(stage.style.height!==h) stage.style.height=h
    const rect=canvas.getBoundingClientRect()
    const next=dimensions(rect.width,rect.height,devicePixelRatio,scale)
    if(!next) return
    camera.aspect=next.aspect
    camera.fov=next.aspect<1 ? 73 : 58
    camera.updateProjectionMatrix()
    if(canvas.width!==next.pixelsX || canvas.height!==next.pixelsY)
      renderer.setSize(next.pixelsX,next.pixelsY,false)
    wake()
  }
  function schedule() {
    if(!pending) pending=requestAnimationFrame(apply)
  }
  function settle() {
    schedule()
    clearTimeout(timeout)
    timeout=setTimeout(schedule,350)
  }
  const observer=new ResizeObserver(schedule)
  observer.observe(stage)
  observer.observe(document.documentElement)
  visual?.addEventListener('resize',settle)
  visual?.addEventListener('scroll',schedule)
  window.addEventListener('resize',settle)
  window.addEventListener('orientationchange',settle)
  window.addEventListener('pageshow',settle)
  document.addEventListener('visibilitychange',settle)
  apply()
  return value=>{ scale=value; schedule() }
}
