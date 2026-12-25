import { CAMERA,DYNAMICS } from './config.js'

const get = id => document.getElementById(id)

export function drivingAxes(keys,buttons,x=0) {
  const active=(code,id)=>keys.has(code) || buttons.has(id)
  const dead=DYNAMICS.steerDeadZone
  const t=Math.min(1,Math.max(0,(Math.abs(x)-dead)/(1-dead)))
  const analogue=t?Math.sign(x)*t*(.37+.63*t):0
  return {
    gas:active('KeyW','gas'),
    brake:active('KeyS','brake'),
    steer:Number(active('KeyD','right'))-Number(active('KeyA','left')) || analogue,
    handbrake:active('Space','handbrake')
  }
}

export function setupInput(canvas, camera, reset, sound) {
  const menu = get('menu'), stick = get('stick'), knob = get('knob')
  const keys = new Set(), buttons = new Set()
  const interact=get('interact'), label=get('interactText'), kmh=get('kmh'), gear=get('gear')
  const brake=get('brake'), busInfo=get('busInfo'), busSpeed=get('busSpeed')
  const line=get('busLine'), destination=get('busDestination')
  let driving=false
  let locked=false, lockFailed=false, pending=false
  const sensitivity=get('sensitivity'),invert=get('invertY')
  try {
    sensitivity.value=window.localStorage?.getItem('kreuzlingen.mouse')??'100'
    invert.checked=window.localStorage?.getItem('kreuzlingen.invert')==='1'
  } catch {}
  sensitivity.oninput=invert.onchange=()=>{
    try {
      window.localStorage?.setItem('kreuzlingen.mouse',sensitivity.value)
      window.localStorage?.setItem('kreuzlingen.invert',invert.checked?'1':'0')
    } catch {}
  }
  let x = 0, y = 0, sprint = false
  const input = {
    pause,
    jump: false,
    punch:false,
    interact:false,
    drive:()=>drivingAxes(keys,buttons,x),
    setMode(value,scooter=false,passenger=false) {
      clear()
      driving=value
      stick.setAttribute?.('aria-label',value?'Lenken':'Bewegen')
      get('hud').classList.toggle('driving',value)
      get('hud').classList.toggle('passenger',passenger)
      get('vehicleControls').hidden=!value || passenger
      get('handbrake').hidden=scooter || passenger
      busInfo.hidden=!passenger
      interact.hidden=!value
      interact.disabled=false
      label.textContent=scooter ? 'Absteigen' : value ? 'Aussteigen' : 'Einsteigen'
      brake.setAttribute?.('aria-label',scooter?'Bremsen und zurückschieben':'Bremsen und rückwärtsfahren')
    },
    display(session) {
      if(session.transition) {
        interact.disabled=true
        const action=session.transition.exiting?'Aussteigen …':session.subject.driver?'Übernehmen …':'Einsteigen …'
        if(label.textContent!==action) label.textContent=action
        return
      }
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
          vehicle && vehicle===session.bike ? vehicle.fall?'Aufrichten und fahren':'Motorrad fahren' :
          vehicle?.driver ? 'Übernehmen' : 'Einsteigen'
        if(label.textContent!==text) label.textContent=text
        return
      }
      const speed=session.subject.speed
      const action=session.scootering?'Absteigen':'Aussteigen'
      if(label.textContent!==action) label.textContent=action
      const value=String(Math.round(Math.abs(speed)*3.6))
      if(kmh.textContent!==value) kmh.textContent=value
      const direction=speed<-.01 ? 'R' : 'D'+(session.subject.gear>0?session.subject.gear:'')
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
      if(element===canvas && e.pointerType==='mouse' && locked) {
        if(!driving) input.punch=true
        return
      }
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
    const rect = stick.getBoundingClientRect(), radius = rect.width * (driving?.37:.34)
    const dx = (e.clientX-rect.left-rect.width/2)/radius
    const dy = driving ? 0 : (e.clientY-rect.top-rect.height/2)/radius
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
  for(const id of ['left','right','gas','brake','handbrake'])
    bind(get(id),()=>buttons.add(id),noop,()=>buttons.delete(id))
  interact.onclick=()=>{ input.interact=true }
  function failed() {
    pending=false
    lockFailed=true
  }
  function capture() {
    if(lockFailed || !canvas.requestPointerLock) return false
    if(pending || locked) return true
    pending=true
    try { canvas.requestPointerLock()?.catch(failed) }
    catch { failed() }
    return true
  }
  document.addEventListener('pointerlockerror',failed)
  document.addEventListener('pointerlockchange',()=>{
    const wasLocked=locked
    pending=false
    locked=document.pointerLockElement===canvas
    if(locked && menu.open) document.exitPointerLock()
    if(wasLocked && !locked && !menu.open) pause()
  })
  document.addEventListener('mousemove',e=>{
    if(!locked || menu.open || (!e.movementX && !e.movementY)) return
    camera.drag(e.movementX,e.movementY*(invert.checked?-1:1),CAMERA.mouse*Number(sensitivity.value)/100)
  })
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
    const mouse=e.pointerType==='mouse'
    camera.drag(e.clientX-lastX,(e.clientY-lastY)*(mouse && invert.checked?-1:1),
      CAMERA.drag*(mouse ? Number(sensitivity.value||100)/100 : 1))
    track(e)
  }, ()=>camera.endLook(), e=>{
    if(e.pointerType==='mouse' && !dragged && Math.hypot(e.clientX-startX,e.clientY-startY)<5 &&
      !capture() && !driving) input.punch=true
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
    sound?.pause()
    if(locked) document.exitPointerLock()
    if (!menu.open) menu.showModal?.()
  }
  function resume(e) {
    menu.close()
    sound?.enable()
    if(e?.pointerType==='mouse') {
      lockFailed=false
      capture()
    }
  }
  get('pause').onclick = pause
  get('resume').onclick = resume
  get('reset').onclick = e => { reset(); resume(e) }
  menu.oncancel = e => e.preventDefault()
  window.addEventListener('pointerdown',()=>{ if(!menu.open) sound?.enable() })
  // Auf Touchgeräten kann erst das Loslassen eine Audiogeste sein.
  window.addEventListener('pointerup',e=>{ if(e.pointerType==='touch' && !menu.open) sound?.enable() })
  window.addEventListener('keydown', e => {
    if (e.code === 'Escape' && !e.repeat) {
      e.preventDefault()
      if (menu.open) resume()
      else pause()
      return
    }
    if (menu.open) return
    if(e.repeat) return
    sound?.enable()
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
  window.addEventListener('blur', pause)
  window.addEventListener('pagehide', pause)
  window.addEventListener('orientationchange',clear)
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause() })
  for (const event of ['contextmenu','gesturestart','touchmove']) {
    document.addEventListener(event, e => { if (!menu.open) e.preventDefault() }, { passive:false })
  }
  return input
}
