import { CAMERA,DYNAMICS,FLIGHT } from './config.js'

const get = id => document.getElementById(id)
function setText(element,text) {
  if(element.textContent!==text) element.textContent=text
}
const limit=v=>Math.max(-1,Math.min(1,v))

export function steeringValue(x) {
  const dead=DYNAMICS.steerDeadZone
  const t=Math.min(1,Math.max(0,(Math.abs(x)-dead)/(1-dead)))
  return t?Math.sign(x)*t*(.37+.63*t):0
}

export function drivingAxes(keys,buttons,x=0) {
  const active=(code,id)=>keys.has(code) || buttons.has(id)
  return {
    gas:active('KeyW','gas'),
    brake:active('KeyS','brake'),
    steer:Number(active('KeyD','right'))-Number(active('KeyA','left')) || steeringValue(x),
    handbrake:active('Space','handbrake')
  }
}

export function setupInput(canvas, camera, reset, sound) {
  const menu = get('menu'), stick = get('stick'), knob = get('knob')
  const keys = new Set(), buttons = new Set()
  const interact=get('interact'), label=get('interactText'), kmh=get('kmh'), gear=get('gear')
  const panel=get('liftPanel')
  const greet=get('greet')
  const hud=get('hud'),flightInfo=get('flightInfo'),flightLift=get('flightLift')
  const flightState=get('flightState'),flightSpeed=get('flightSpeed'),altitude=get('altitude'),flightHint=get('flightHint')
  const flightKeys=get('flightKeys'),flightTouch=get('flightTouch')
  let currentFloor=null,currentStops
  const brake=get('brake'), busInfo=get('busInfo'), busSpeed=get('busSpeed')
  const line=get('busLine'), destination=get('busDestination')
  let driving=false, mode='foot',swimming=false
  const steeringRoad=()=>mode==='car'||mode==='bike'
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
    greet:false,
    horn:false,
    interact:false,
    drive:()=>drivingAxes(keys,buttons,x),
    flight() {
      const up=buttons.has('climb') || keys.has('Space')
      const down=buttons.has('descend') || keys.has('ShiftLeft') || keys.has('ShiftRight')
      return {
        forward:limit(y + keys.has('KeyW') - keys.has('KeyS')),
        turn:limit(x + keys.has('KeyD') - keys.has('KeyA')),
        lift:mode==='pilot'?Number(up)-Number(down):0
      }
    },
    setMode(value,scooter=false,passenger=false,airMode) {
      const next=airMode || (passenger?'bus':!value?'foot':scooter?'bike':'car')
      // Beim Herantreten wird auf Fahrsteuerung gewechselt. Bis die Tür
      // schliesst, können Gas und Lenkung bereits bewusst gehalten werden.
      if(next!==mode || next==='foot' || next==='bus') clear()
      else input.interact=input.jump=input.punch=input.horn=false
      mode=next
      input.greet=false
      greet.hidden=true
      driving=value
      stick.setAttribute?.('aria-label',airMode?'Flugrichtung und Tempo':value?'Lenken':'Bewegen')
      hud.classList.toggle('driving',value && !airMode)
      hud.classList.toggle('passenger',passenger)
      hud.classList.toggle('flight',!!airMode)
      flightLift.hidden=mode!=='pilot'
      flightInfo.hidden=!airMode
      get('vehicleControls').hidden=!steeringRoad()
      get('handbrake').hidden=scooter || passenger || !!airMode
      busInfo.hidden=!passenger
      interact.hidden=!value
      interact.disabled=false
      label.textContent=scooter ? 'Absteigen' : value ? 'Aussteigen' : 'Einsteigen'
      brake.setAttribute?.('aria-label',scooter?'Bremsen und zurückschieben':'Bremsen und rückwärtsfahren')
    },
    display(session) {
      greet.hidden=mode!=='foot' || !session.social?.target
      hud.classList.toggle('resting',!!session.player?.interaction)
      if(!!session.player?.swimming!==swimming) {
        swimming=!!session.player?.swimming
        get('hud').classList.toggle('swimming',swimming)
        get('run').setAttribute?.('aria-label',swimming?'Schneller schwimmen':'Rennen')
      }
      const house=session.house??session.dolden
      const airborne=mode==='pilot' || mode==='parachute'
      const floor=airborne?null:house?.panel??null
      if(floor!==currentFloor || floor!==null && currentStops!==house.names) {
        currentStops=house?.names
        currentFloor=floor
        panel.hidden=floor===null
        for(const button of panel.children) {
          const index=Number(button.dataset.floor)
          button.disabled=index===floor
          if(currentStops) {
            button.hidden=index>=currentStops.length
            if(!button.hidden) button.lastChild.textContent=currentStops[index]
          }
        }
      }
      if(airborne) {
        displayFlight(session)
        return
      }
      if(session.transition) {
        interact.disabled=true
        const action=session.twoWheels ?
          (session.transition.exiting?'Absteigen …':session.transition.raising?'Aufrichten …':'Aufsteigen …') :
          session.transition.exiting?'Aussteigen …':session.subject.driver?'Übernehmen …':'Einsteigen …'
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
        if(house?.action && !session.player?.interaction) {
          interact.hidden=interact.disabled=false
          const text=house.action.label
          if(label.textContent!==text) label.textContent=text
          return
        }
        const vehicle=session.player?.interaction?null:session.entry()
        const rest=session.interactions?.label(vehicle)
        if(rest) {
          interact.hidden=false
          interact.disabled=!!session.player.interaction?.stopping
          if(label.textContent!==rest) label.textContent=rest
          return
        }
        interact.disabled=false
        interact.hidden=!vehicle
        const text=vehicle && session.buses.includes(vehicle) ? (vehicle.stop?.destination ?? '923')+' · Einsteigen' :
          vehicle && vehicle===session.helicopter ? 'MH-6M fliegen' :
          vehicle && vehicle===session.vrod ? vehicle.fall?'V-Rod aufrichten':'V-Rod fahren' :
          vehicle && vehicle===session.huracan ? 'Huracán fahren' :
          vehicle && vehicle===session.bike ? vehicle.fall?'Aufrichten und fahren':'Motorrad fahren' :
          vehicle?.spec?.electric ? 'E-Scooter fahren' : vehicle?.driver ? 'Übernehmen' : 'Einsteigen'
        if(label.textContent!==text) label.textContent=text
        return
      }
      const {speed,rollover,disabled}=session.subject
      const canExit=!!session.exitPoint()
      const action=rollover ? rollover.settled ? canExit?'Aussteigen':'Ausstieg blockiert':'Überschlag' :
        disabled ? canExit?'Aussteigen':'Motor aus' : session.twoWheels || session.scootering?'Absteigen':'Aussteigen'
      if(label.textContent!==action) label.textContent=action
      const value=String(Math.round(Math.hypot(speed,session.subject.lateral??0)*3.6))
      if(kmh.textContent!==value) kmh.textContent=value
      const direction=disabled||rollover?'Aus':speed<-.01 ? 'R' : 'D'+(session.subject.gear>0?session.subject.gear:'')
      if(gear.textContent!==direction) gear.textContent=direction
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

  function displayFlight(session) {
    const heli=session.helicopter,chute=session.player.parachute
    const pilot=mode==='pilot'
    const height=pilot?heli.altitude:chute.altitude
    setText(altitude,String(Math.max(0,Math.floor(height))))
    setText(flightSpeed,String(Math.round(3.6*Math.abs(pilot?heli.speed:session.player.speed))))
    setText(flightState,pilot?'MH-6M':chute.open>0?'Fallschirm':'Freier Fall')
    let hint='',blocked=false
    if(pilot) {
      blocked=!session.exitPoint()
      setText(label,heli.grounded?'Aussteigen':'Abspringen')
      setText(flightKeys,heli.grounded?'Zum Abheben die Leertaste halten':'W/S fliegen · A/D drehen · Leertaste ↑ · Shift ↓')
      setText(flightTouch,heli.grounded?'Zum Abheben «Steigen» halten':'Joystick zum Fliegen und Drehen')
      if(heli.landingBlocked) hint='Zum Landen eine freie, ebene Fläche suchen'
      else if(blocked) hint=heli.grounded?'Freien Platz zum Aussteigen suchen':
        height<FLIGHT.jumpHeight?'Zum Absprung auf '+FLIGHT.jumpHeight+' m steigen':'Seitlich Platz schaffen'
    } else {
      setText(label,'Schirm öffnen')
      setText(flightKeys,'A/D lenken · W beschleunigen · S bremsen')
      setText(flightTouch,'Joystick zum Lenken und Bremsen')
      if(heli.state==='return') hint='MH-6M auf Rückflug nach Bernegg'
    }
    const hidden=!pilot && chute.open>0
    if(interact.hidden!==hidden) interact.hidden=hidden
    if(interact.disabled!==blocked) interact.disabled=blocked
    const hideHint=!hint
    if(flightHint.hidden!==hideHint) flightHint.hidden=hideHint
    setText(flightHint,hint)
  }

  // Eine Lenkfläche und eine Pedalfläche mit je einem eigenen Finger.
  // Der ursprüngliche Empfänger behält den Pointer auch beim Hinüberziehen.
  const cancel = []
  function bind(element, start, move, end, release=noop, group=null) {
    let id = null
    const stop = () => {
      if(id===null) return
      const previous=id
      id = null
      if(group) group.busy=false
      if(element.hasPointerCapture(previous)) element.releasePointerCapture(previous)
      element.classList.remove('held')
      end()
    }
    cancel.push(stop)
    element.onpointerdown = e => {
      if (id !== null || group?.busy || menu.open || e.button !== 0) return
      if(element===canvas && e.pointerType==='mouse' && locked) {
        if(mode==='foot') input.punch=true
        return
      }
      e.preventDefault()
      id = e.pointerId
      element.setPointerCapture(id)
      if(group) group.busy=true
      element.classList.add('held')
      start(e)
    }
    element.onpointermove = e => { if (e.pointerId === id) move(e) }
    element.onpointerup = e => { if(e.pointerId===id) { release(e); stop() } }
    element.onpointercancel = element.onlostpointercapture = e => {
      if(e.pointerId!==id) return
      if(element===get('punch')) clearPunch()
      if(element===greet) input.greet=false
      if(element===get('horn')) input.horn=false
      stop()
    }
  }

  const steering={},left=get('left'),right=get('right')
  function steer(e,initial=0) {
    const rect=steering.rect??=stick.getBoundingClientRect?.()
    const road=steeringRoad()
    const radius=(rect?.width??0)*(road?.33:.34)
    const dx=radius ? (e.clientX-rect.left-rect.width/2)/radius : initial
    const dy=road || !radius ? 0 : (e.clientY-rect.top-rect.height/2)/radius
    const scale = Math.max(1, Math.hypot(dx, dy))
    x = dx/scale
    y = -dy/scale
    const value=road?steeringValue(x):x
    knob.style.transform = `translate(${value*radius}px,${-y*radius}px)`
    if(road) {
      left.classList.toggle('held',value<0)
      right.classList.toggle('held',value>0)
    }
  }
  function centre() {
    x=y=0
    steering.rect=null
    knob.style.transform=''
    left.classList.remove('held')
    right.classList.remove('held')
  }
  const noop = () => {}
  for(const [surface,initial] of [[stick,0],[left,-1],[right,1]])
    bind(surface,e=>steer(e,initial),steer,centre,noop,steering)
  // Pedale und Höhenregler lassen sich mit demselben Finger wechseln.
  function bindPair(first,second,vertical) {
    const pair={},ids=[first,second]
    function activate(id) {
      for(const name of ids) {
        if(name===id) buttons.add(name)
        else buttons.delete(name)
        get(name).classList.toggle('held',name===id)
      }
    }
    function slide(e) {
      const {a,b}=pair
      if(!a || !b) return
      if(e.clientX<a.left-22 || e.clientX>b.right+22 ||
         e.clientY<Math.min(a.top,b.top)-22 || e.clientY>b.bottom+22) return activate(null)
      const onFirst=vertical?e.clientY<(a.bottom+b.top)/2:e.clientX<(a.right+b.left)/2
      activate(onFirst?first:second)
    }
    for(const id of ids) bind(get(id),()=>{
      pair.a=get(first).getBoundingClientRect?.()
      pair.b=get(second).getBoundingClientRect?.()
      activate(id)
    },slide,()=>activate(null),noop,pair)
  }
  bindPair('brake','gas',false)
  bindPair('climb','descend',true)
  bind(get('run'), () => { sprint = true }, noop, () => { sprint = false })
  bind(get('jump'), () => { input.jump = true }, noop, noop)
  bind(get('punch'), () => { if(mode==='foot') input.punch=true }, noop, noop)
  bind(greet,()=>{ if(mode==='foot' && !greet.hidden) input.greet=true },noop,noop)
  function honk() {
    if(mode==='car' || mode==='bike') input.horn=true
  }
  bind(get('horn'),honk,noop,noop)
  bind(get('handbrake'),()=>buttons.add('handbrake'),noop,()=>buttons.delete('handbrake'))
  interact.onclick=()=>{ input.interact=true }
  if(panel) panel.onclick=e=>{
    const button=e.target.closest('button[data-floor]')
    if(button && !button.disabled && !menu.open) input.liftFloor=Number(button.dataset.floor)
  }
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
      !capture() && mode==='foot') input.punch=true
  })

  function clearPunch() {
    input.punch=false
    input.cancelPunch?.()
  }
  function clear() {
    cancel.forEach(fn => fn())
    keys.clear()
    buttons.clear()
    input.horn=false
    input.interact=false
    input.greet=false
    input.liftFloor=null
    input.jump = false
    clearPunch()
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
    if(currentFloor!==null && /^(Digit|Numpad)[0-4]$/.test(e.code)) {
      e.preventDefault()
      const index=Number(e.code.at(-1))
      if(!currentStops || index<currentStops.length) input.liftFloor=index
      return
    }
    if(e.code==='KeyH') {
      honk()
      return
    }
    if(e.code==='KeyG') {
      if(mode==='foot') input.greet=true
      return
    }
    if(e.code==='KeyE') {
      e.preventDefault()
      input.interact=true
      return
    }
    if (e.code === 'Space') {
      e.preventDefault()
      if (mode==='foot') input.jump = true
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
