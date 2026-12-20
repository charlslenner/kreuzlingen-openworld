const get = id => document.getElementById(id)

export function drivingAxes(keys,buttons) {
  const active=(code,id)=>keys.has(code) || buttons.has(id)
  return {
    gas:active('KeyW','gas'),
    brake:active('KeyS','brake'),
    steer:Number(active('KeyD','right'))-Number(active('KeyA','left'))
  }
}

export function setupInput(canvas, camera, reset) {
  const menu = get('menu'), stick = get('stick'), knob = get('knob')
  const keys = new Set(), buttons = new Set()
  const interact=get('interact'), label=get('interactText'), kmh=get('kmh'), gear=get('gear')
  const brake=get('brake'), busInfo=get('busInfo'), busSpeed=get('busSpeed')
  const line=get('busLine'), destination=get('busDestination')
  let driving=false
  let x = 0, y = 0, sprint = false
  const input = {
    jump: false,
    punch:false,
    interact:false,
    drive:()=>drivingAxes(keys,buttons),
    setMode(value,scooter=false,passenger=false) {
      clear()
      driving=value
      get('hud').classList.toggle('driving',value)
      get('hud').classList.toggle('passenger',passenger)
      get('vehicleControls').hidden=!value || passenger
      busInfo.hidden=!passenger
      interact.hidden=!value
      interact.disabled=false
      label.textContent=value ? 'Aussteigen' : 'Einsteigen'
      brake.setAttribute?.('aria-label',scooter?'Bremsen':'Bremsen und rückwärtsfahren')
    },
    display(session) {
      if(session.passenger) {
        const bus=session.bus, open=bus.accessible
        if(destination.textContent!==bus.destination) {
          line.textContent=bus.stop?'Simulation':'923'
          destination.textContent=bus.destination
        }
        const speed=Math.round(bus.speed*3.6)+' km/h'
        if(busSpeed.textContent!==speed) busSpeed.textContent=speed
        const blocked=open && !session.exitPoint()
        const text=blocked ? 'Ausstieg blockiert' : open ? 'Aussteigen · '+bus.exitSeconds+' s' :
          session.exitRequested ? 'Ausstieg stornieren' : 'Ausstieg vormerken'
        if(label.textContent!==text) label.textContent=text
        interact.disabled=blocked
        return
      }
      if(!driving) {
        const vehicle=session.entry()
        interact.hidden=!vehicle
        const text=vehicle && session.buses.includes(vehicle) ? (vehicle.stop?.destination ?? '923')+' · Einsteigen' :
          vehicle && vehicle===session.bike ? 'Vespa fahren' : 'Einsteigen'
        if(label.textContent!==text) label.textContent=text
        return
      }
      const speed=session.subject.speed
      const value=String(Math.round(Math.abs(speed)*3.6))
      if(kmh.textContent!==value) kmh.textContent=value
      const direction=speed<-.01 ? 'R' : 'D'
      if(gear.textContent!==direction) gear.textContent=direction
      const canExit=!!session.exitPoint()
      if(interact.disabled===canExit) interact.disabled=!canExit
    },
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
  function bind(element, start, move, end, release=noop) {
    let id = null
    const stop = () => {
      if(id!==null && element.hasPointerCapture(id)) element.releasePointerCapture(id)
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
    element.onpointerup = e => { if(e.pointerId===id) { release(e); stop() } }
    element.onpointercancel = element.onlostpointercapture =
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
  bind(get('punch'), () => { if(!driving) input.punch=true }, noop, noop)
  for(const id of ['left','right','gas','brake'])
    bind(get(id),()=>buttons.add(id),noop,()=>buttons.delete(id))
  interact.onclick=()=>{ input.interact=true }
  let lastX, lastY, startX, startY, dragged
  const track = e => { lastX = e.clientX; lastY = e.clientY }
  bind(canvas, e=>{
    camera.beginLook()
    track(e)
    startX=lastX
    startY=lastY
    dragged=false
  }, e => {
    if(e.pointerType==='mouse' && !dragged && Math.hypot(e.clientX-startX,e.clientY-startY)<5) return
    dragged=true
    camera.drag(e.clientX - lastX, e.clientY - lastY)
    track(e)
  }, ()=>camera.endLook(), e=>{
    if(!driving && e.pointerType==='mouse' && !dragged &&
      Math.hypot(e.clientX-startX,e.clientY-startY)<5) input.punch=true
  })

  function clear() {
    cancel.forEach(fn => fn())
    keys.clear()
    buttons.clear()
    input.interact=false
    input.jump = false
    input.punch=false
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
    if(e.repeat) return
    if(e.code==='KeyE') {
      e.preventDefault()
      input.interact=true
      return
    }
    if (e.code === 'Space') {
      e.preventDefault()
      if (!driving) input.jump = true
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
