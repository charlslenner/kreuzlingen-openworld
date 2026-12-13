const get = id => document.getElementById(id)

export function setupInput(canvas, camera, reset) {
  const menu = get('menu'), stick = get('stick'), knob = get('knob')
  const keys = new Set()
  let x = 0, y = 0, sprint = false
  const input = {
    jump: false,
    get paused() { return menu.open },
    axes() {
      return {
        right: x + keys.has('KeyD') - keys.has('KeyA'),
        forward: y + keys.has('KeyW') - keys.has('KeyS'),
        running: sprint || keys.has('ShiftLeft') || keys.has('ShiftRight')
      }
    }
  }

  // Each surface independently captures one pointer, even if it leaves the button.
  const cancel = []
  function bind(element, start, move, end) {
    let id = null
    const stop = () => {
      id = null
      element.classList.remove('held')
      end()
    }
    cancel.push(stop)
    element.onpointerdown = e => {
      if (id !== null || menu.open || e.button !== 0) return
      e.preventDefault()
      id = e.pointerId
      element.setPointerCapture(id)
      element.classList.add('held')
      start(e)
    }
    element.onpointermove = e => { if (e.pointerId === id) move(e) }
    element.onpointerup = element.onpointercancel = element.onlostpointercapture =
      e => { if (e.pointerId === id) stop() }
  }

  function steer(e) {
    const rect = stick.getBoundingClientRect(), radius = rect.width * .34
    const dx = (e.clientX-rect.left-rect.width/2)/radius
    const dy = (e.clientY-rect.top-rect.height/2)/radius
    const scale = Math.max(1, Math.hypot(dx, dy))
    x = dx/scale
    y = -dy/scale
    knob.style.transform = `translate(${x*radius}px,${-y*radius}px)`
  }
  const noop = () => {}
  bind(stick, steer, steer, () => { x = y = 0; knob.style.transform = '' })
  bind(get('run'), () => { sprint = true }, noop, () => { sprint = false })
  bind(get('jump'), () => { input.jump = true }, noop, noop)
  let lastX, lastY
  const track = e => { lastX = e.clientX; lastY = e.clientY }
  bind(canvas, track, e => {
    camera.drag(e.clientX - lastX, e.clientY - lastY)
    track(e)
  }, noop)

  function clear() {
    cancel.forEach(fn => fn())
    keys.clear()
    input.jump = false
  }
  function pause() {
    clear()
    if (!menu.open) menu.showModal()
  }
  get('pause').onclick = pause
  get('resume').onclick = () => menu.close()
  get('reset').onclick = () => { reset(); menu.close() }
  menu.oncancel = e => e.preventDefault()
  window.addEventListener('keydown', e => {
    if (e.code === 'Escape' && !e.repeat) {
      e.preventDefault()
      if (menu.open) menu.close()
      else pause()
    }
    if (menu.open) return
    if (e.code === 'Space') {
      e.preventDefault()
      if (!e.repeat) input.jump = true
    }
    keys.add(e.code)
  })
  window.addEventListener('keyup', e => keys.delete(e.code))
  window.addEventListener('blur', clear)
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause() })
  for (const event of ['contextmenu','gesturestart','touchmove']) {
    document.addEventListener(event, e => { if (!menu.open) e.preventDefault() }, { passive:false })
  }
  return input
}
