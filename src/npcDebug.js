import * as T from 'three'
import { gap } from './npcRoutine.js'
import { worldY } from './terrain.js'
import { experiences } from './npcMemoryConfig.js'
import { idOf,position } from './npcSocialRules.js'

const gestures={look:'Hinsehen',nod:'Nicken',raise:'Hand heben',wave:'Winken',shrug:'Schulterzucken',
  point:'Zeigen',shake:'Kopfschütteln',fold:'Arme verschränken',palms:'Handflächen öffnen',
  both:'Beide Hände heben',hip:'Hand an der Hüfte',lean:'Vorbeugen',shift:'Gewicht verlagern',
  open:'Offene Hand',refuse:'Abwehr',angry:'Verärgert',thanks:'Dank',warn:'Warnen',away:'Abwenden',bye:'Abschied'}
const label=h=>h.memory?'#'+idOf(h):'Spieler'

export function socialLines(h,now) {
  const a=h.social,e=a.meeting,other=e?.members.find(b=>b!==h)??a.last
  const r=h.memory.relationship(other?idOf(other):'player')
  const lock=a.locks.get(other)
  const next=Math.ceil(Math.max(0,a.ready-now,(lock?.until??0)-now))
  const last=Number.isFinite(r.lastGreeting)?'vor '+Math.round(now-r.lastGreeting)+' s':'–'
  const distance=other && e?.seen?gap(h.pose,position(other)).toFixed(1)+' m':'–'
  return [
    'Geselligkeit '+Math.round(h.personality.traits.sociability*100)+' % · '+(gestures[h.socialPose?.gesture]??'Keine Geste'),
    (e?'Gruppe '+e.id+' · '+e.members.map(label).join(' / '):'Frei')+' · Abstand '+distance,
    (other?label(other):'Spieler')+' · '+r.state+' · '+r.encounters+(r.encounters===1?' Begegnung':' Begegnungen'),
    'Bekanntheit '+Math.round(r.fame)+' · Sympathie '+Math.round(r.sympathy)+' · Vertrauen '+Math.round(r.trust),
    'Letzter Gruss '+last+' · Sperre '+next+' s'+(lock && !lock.separated?' + Distanz':''),
    'Ziel '+(e?.walk?.goal??'–')+' · Rest '+Math.max(0,Math.ceil(e?e.until-e.age:0))+' s',
    'Vorher '+(a.previous??'–')+' → '+(h.routine.plan?.label??h.routine.activity),
    'Abgelehnt · '+(a.rejected??'–'),
    'Abbruch · '+(a.reason??'–')
  ]
}

const traits={fearful:'ängstlich',cautious:'vorsichtig',confident:'selbstbewusst',aggressive:'aggressiv'}
const needs={rest:'Ruhe',thirst:'Durst',shop:'Einkauf',move:'Bewegung',curiosity:'Neugier',pressure:'Eile',pause:'Pause'}
const ride={
  AT_HOME:'Beim Thai Express',WALK_TO_SCOOTER:'Zum Motorrad',WALK_BACK_TO_SCOOTER:'Zum Motorrad',
  MISSING_SCOOTER:'Motorrad suchen',WALK_HOME_WITHOUT_SCOOTER:'Zu Fuss nach Hause',
  WALK_TO_FOUND_SCOOTER:'Zum Motorrad',MOUNT_SCOOTER:'Aufsteigen',MOUNT_HOMEWARD:'Aufsteigen',
  REJOIN_ROUTE:'Zur Fahrspur',DRIVE_TO_TAMOIL:'Fahrt zur Tamoil',PARK_AT_TAMOIL:'Parkieren',
  DRIVE_HOME:'Heimfahrt',PARK_AT_HOME:'Parkieren',DISMOUNT_SCOOTER:'Absteigen',
  DISMOUNT_AT_HOME:'Absteigen',WALK_TO_SHOP:'Zum Shop',INSIDE_SHOP:'Im Shop',WALK_HOME:'Heimweg'
}
const events={horn:'Hupe',punch:'Schlag',impact:'Unfall',FLEEING:'Flucht',HIT_REACTION:'Treffer',
  UNCONSCIOUS:'Bewusstlos',STUMBLING:'Stolpern',CALMING:'Erholung',RESPAWNING:'Rückkehr'}

export function memoryLines(memory,compact=false) {
  const {relation:r,sight:s,vehicles,events,reaction}=memory
  const last=s?.last
  const seen=last?[last.x,last.y??0,last.z].map(x=>x.toFixed(1)).join(' / ')+' m':'–'
  const names=[...vehicles.values()].map(v=>v.id+' ('+Math.round(v.risk)+')')
  const lines=[
    'Bekanntheit '+Math.round(r.fame)+' · Vertrautheit '+Math.round(r.familiarity),
    'Vertrauen '+Math.round(r.trust)+' · Misstrauen '+Math.round(r.distrust)+
      ' · Gefahr '+Math.round(r.danger),
    'Angst '+Math.round(r.fear)+' · Ärger '+Math.round(r.anger)+' · Aufmerksamkeit '+Math.round(r.attention),
    'Sicht '+(s?.visible?'ja':'nein')+' · '+(s?.recognized?'Erkannt':'Identifikation')+
      ' '+Math.round(100*(s?.confidence??0))+' %',
    'Zuletzt (x/y/z) '+seen,
    'Fahrzeuge (Risiko) '+(names.join(' · ')||'–'),
    'Reaktion · '+(reaction?.reason??'Alltag')
  ]
  for(const e of events.slice(0,compact?2:4)) {
    const source=e.kind==='noise'?'gehört':e.direct?'erlebt':'beobachtet'
    const target=e.vehicle??(e.kind==='contact'?'#'+e.person:'')
    const driver=e.vehicle && e.kind!=='ownVehicle'?e.driver==='player'?'Spieler':
      e.driver==null?'?':'#'+e.driver:''
    const label=experiences[e.kind].name+(e.knockout?' (K. o.)':'')
    lines.push('Vor '+Math.floor(memory.now-e.time)+' s · '+label+' · '+source+' · '+
      Math.round(e.strength*100)+' %'+(target?' · '+target:'')+(driver?' / '+driver:''))
  }
  return lines
}

function route(r,task) {
  const path=[r.location],t=r.trip,c=r.citizen
  if(task) path.push(...(task.path??(task.target?[task.target]:[])))
  else if(t) {
    if(t.stage==='back') path.push(...t.points.slice(0,t.index+1).reverse())
    else if(t.stage==='out') path.push(...t.points.slice(t.index))
  } else if(c?.walkBack) path.push(c.walkBack.returning?c.walkBack.point:c.walkBack.goal)
  else if(c?.route && !c.car) {
    const end=r.plan?.node??c.node+3*c.direction
    for(let i=c.node+c.direction;c.route[i] && (end-i)*c.direction>=0;i+=c.direction) path.push(c.route[i])
    if(r.plan) path.push(...r.plan.path)
  }
  return path
}

export function createNpcDebug(scene,session,id) {
  const {rest}=session,shop=rest.shop
  const panel=document.createElement('aside')
  panel.id='npcDebug'
  panel.className='glass'
  panel.style.cssText='position:absolute;top:calc(env(safe-area-inset-top) + 58px);right:var(--right);max-width:min(340px,76vw);white-space:pre-line;padding:9px 12px;border-radius:9px;font:600 12px/1.42 system-ui;color:white;background:#071c2cdb;text-align:left;font-variant-numeric:tabular-nums'
  const params=new URLSearchParams(window.location.search)
  const showSocial=params.get('social')==='1'
  const showMemory=params.get('memory')==='1'
  let routine=panel,title,detail
  if(showMemory || showSocial) {
    routine=document.createElement('div')
    title=document.createElement('div')
    detail=document.createElement('div')
    panel.style.cssText+=';top:calc(max(var(--pad),env(safe-area-inset-top)) + 58px);'+
      'width:min(365px,88vw);max-width:none;font-size:clamp(10px,2.5vmin,12px);line-height:1.32'
    title.style.cssText='border-top:1px solid #ffffff45;padding-top:5px;margin:5px 0 2px;color:#72f6d6;font-weight:800'
    detail.style.color='#e1edfa'
    panel.append(routine,title,detail)
  }
  document.getElementById('hud').append(panel)
  const material={depthWrite:false,depthTest:false,fog:false,transparent:true}
  const path=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({...material,color:0x00ffbb}))
  const marks=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({...material,color:0xffd351,sizeAttenuation:false,size:9}))
  for(const o of [path,marks]) {
    o.renderOrder=110
    o.frustumCulled=false
    o.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(3*192),3))
    scene.add(o)
  }
  function draw(o,points) {
    const attr=o.geometry.attributes.position
    let i=0
    for(const q of points) {
      if(!q || i>=attr.count) break
      attr.setXYZ(i++,q.x,worldY(q)+.18,q.z)
    }
    attr.needsUpdate=true
    o.geometry.setDrawRange(0,i)
  }
  let next=0
  return ()=>{
    if(rest.time<next && next-rest.time<.25) return
    next=rest.time+.15
    const people=[...rest.states.values()],p=session.subject.position
    const r=people.find(r=>String(r.id)===id)??people.reduce((a,b)=>gap(a.location,p)<gap(b.location,p)?a:b)
    const {health:h,citizen:c}=r
    const task=shop.visits.get(h)??(session.employee?.health===h?shop.duty:null)
    const a=h.pose.interaction,slot=rest.system.users.get(h.pose)?.slot
    const order=shop.queue.index(h.pose)
    const action=a?.slot.kind??task?.stage??ride[h.tripState]??(c?.car?'Fahren':c?.walkBack?'Parkhalt':
      r.pause?'Kurze Pause':c?.crossing?'Queren':c?.wait>0?'Warten':r.activity)
    const target=r.trip?.stage==='back'?'Trottoir':task?.target?.name??r.plan?.label??(c?.car?'Fahrspur':c?.route?'Fussweg':'–')
    const budget=task===shop.duty?task.remaining:task?.stay?task.stay-(task.age??0):c?.walkBack?.pause??(r.deadline-rest.time)
    const planned=route(r,task)
    draw(path,planned)
    draw(marks,[planned.at(-1),...shop.queue.slots])
    const trigger=h.active?h.state:h.notice?.kind??(c?.evasion?'Fahrzeug':r.interrupted?.kind??'–')
    const lines=[
      '#'+r.id+'  '+r.role+' · '+traits[h.personality.type]+' · '+Math.round(gap(r.location,p))+' m',
      rest.period.name+' · '+r.name,
      action+' → '+target+' · '+Math.max(0,Math.ceil(budget))+' s',
      Object.entries(needs).map(([k,label])=>label+' '+Math.round(100*r.needs[k])).join(' · '),
      'Platz '+(slot?.id??'–')+' · Schlange '+(order<0?'–':order+1)+' · Weg '+(planned.length-1),
      'Störung '+(events[trigger]??trigger)+' · '+r.reason
    ]
    const compact=(showMemory || showSocial) && window.innerHeight<510
    if(compact) lines.length=3
    routine.textContent=lines.join('\n')
    if(showSocial && h.social) {
      title.textContent='Soziales · '+(h.social.meeting?.state??'Verfügbar')
      detail.textContent=socialLines(h,session.social.time).join('\n')
    } else if(showMemory && h.memory) {
      const m=h.memory
      title.textContent='Gedächtnis · '+m.relation.state+' · '+m.events.length+' Einträge'
      detail.textContent=memoryLines(m,compact).join('\n')
    }
  }
}
