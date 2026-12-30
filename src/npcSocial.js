import { WORLD, PEOPLE_DETAIL } from './config.js'
import { randomSequence } from './geometry.js'
import { gap } from './npcRoutine.js'
import { danger } from './pedestrianSafety.js'
import { beginWalk, joinWalk, advanceWalk, endWalk } from './npcCompanions.js'
import { eventVisible } from './npcSocialEvents.js'
import { SOCIAL as cfg } from './npcSocialConfig.js'
import { idOf, position, seated, traffic, busy, hostile, guarded, known, closeFriend,
  facing, gazeAt, recognize, visible, chooseTarget, canGreet, unavailable, freeHand,
  willing, response, greeting, spareTime, spaceFor } from './npcSocialRules.js'

const length=gesture=>cfg.duration[gesture]??cfg.duration.other
const task=h=>h.routine?.plan?.label??h.routine?.activity??'Unterwegs'
const relationship=(a,b)=>(a.memory??b.memory).relationship(a.memory?idOf(b):'player')
const distance=(a,b)=>gap(position(a),position(b))
const neutral=new Set(['look','away','refuse','shake'])
const walking={walk:'Gemeinsam unterwegs',wait:'Aufeinander warten',sit:'Gemeinsame Sitzpause',
  approach:'Zum gemeinsamen Ziel',shop:'Einkaufen',observe:'Gemeinsam beobachten'}

// Die Instanz gehört zur laufenden Session. Mitglieder sind die bestehenden
// NpcHealth-Objekte oder der Player. Keine Kopie von Weg, Aufgabe oder Körper.
export class NpcSocial {
  constructor(session,seed=cfg.seed) {
    this.session=session
    this.seed=seed
    this.people=session.memories.people
    this.active=new Set()
    this.reset()
  }

  reset() {
    for(const e of this.active) endWalk(e.walk)
    this.active.clear()
    this.random=randomSequence(this.seed)
    this.time=this.serial=this.nextTarget=0
    this.target=null
    this.stats={started:0,answered:0,talks:0,seatTalks:0,walks:0,seats:0,groups:0,met:0,
      interrupted:0,completed:0,events:0,shared:0}
    for(const h of [...this.people,this.session.player]) {
      h.socialPose=h.socialHold=h.socialEvent=null
      h.social={meeting:null,locks:new Map(),ready:0,scan:idOf(h)===4?0:((idOf(h)*13)%35||0)*cfg.scan/35,
        last:null,previous:null,rejected:null,reason:null,cue:null}
    }
  }

  sample([lo,hi]) { return lo+(hi-lo)*this.random() }
  pick(list) { return list[Math.floor(this.random()*list.length)] }
  nearby(h) { return gap(position(h),this.session.subject.position)<=WORLD.npcRange+cfg.margin }

  // Das Paar muss sich erst trennen. Durchgehende Nähe erzeugt auch
  // nach Ablauf der Frist keinen zweiten Versuch.
  lock(a,b,seconds) {
    const lock={until:this.time+seconds,separated:false}
    a.social.locks.set(b,lock)
    b.social.locks.set(a,lock)
  }

  available(a,b) {
    if(a===b || a.social.meeting || b.social.meeting || a.social.ready>this.time || b.social.ready>this.time) return false
    const lock=a.social.locks.get(b)
    return !lock || lock.separated && lock.until<=this.time
  }

  update(dt,pressed=false) {
    if(!(dt>0)) return
    const s=this.session,p=s.player
    this.time+=dt
    for(const h of this.people) {
      if(h.socialPose) h.socialPose=null
      if(h.socialEvent?.expires<=s.memories.time) h.socialEvent=null
    }
    p.socialPose=null
    for(const e of this.active) this.advance(e,dt)
    if(pressed || this.time>=this.nextTarget || p.social.meeting) {
      this.nextTarget=this.time+cfg.targetScan
      const e=p.social.meeting
      this.target=!canGreet(s)?null:e?
        e.members[1]===p && !e.answer && e.age>=e.eye && e.age<=e.until?e.members[0]:null:
        chooseTarget(s,this.target,h=>this.available(p,h))
      if(pressed && this.target) {
        if(e) {
          e.answer=greeting(p,relationship(p,this.target),distance(p,this.target))
          e.reply=e.age
          e.until=e.reply+length(e.answer)+cfg.release
        } else this.start(p,this.target)
        this.target=null
      }
    }
    for(const h of this.people) {
      const state=h.social
      if(state.scan<=this.time) {
        const local=this.nearby(h)
        state.scan=this.time+(local?cfg.scan:cfg.scan*3)
        for(const [other,lock] of state.locks) {
          if(distance(h,other)>cfg.separation) lock.separated=true
          if(lock.separated && lock.until<=this.time) {
            state.locks.delete(other)
            other.social.locks.delete(h)
          }
        }
        if(local && !state.meeting && state.ready<=this.time && !unavailable(s,h)) this.find(h)
      }
      if(h.socialEvent || state.cue) this.react(h)
    }
    if(this.target && this.target.social.meeting!==p.social.meeting) this.target=null
  }

  find(a) {
    const s=this.session,p=s.player,q=a.pose,grid=s.people.contacts
    const chunks=s.interactions.chunks
    if(chunks && !chunks.ready(q.x,q.z,1)) return
    // Bereits gemeinsam unterwegs, wenn die beiden zum ersten Mal in
    // Reichweite geraten. Auch dieses Paar muss sich tatsächlich sehen.
    if(idOf(a)===4 && !a.social.last) {
      const b=s.people.people[5]?.health
      if(b && this.available(a,b) && distance(a,b)<2 && !unavailable(s,b) && visible(s,a,b)) {
        const walk=beginWalk(s,a,b,this.random,'weiher')??beginWalk(s,a,b,this.random)
        if(walk) { this.start(a,b,walk);return }
      }
    }
    const r=a.memory.relation
    const sight=a.memory.sight
    if(this.available(a,p) && known(r) && !guarded(r) && canGreet(s) && sight.recognized &&
       !sight.visit?.invited &&
       distance(a,p)<cfg.range && facing(p,a)>-.12 && recognize(s,a,p)) {
      if(sight.visit) sight.visit.invited=true
      if(this.random()<cfg.chance.visitor*willing(a,r)) { this.start(a,p);return }
    }
    let best=null,score=-Infinity
    for(const b of grid.nearby(q.x,q.z,cfg.range)) {
      if(!this.available(a,b) || unavailable(s,b) || distance(a,b)>cfg.range ||
         !recognize(s,a,b) || !recognize(s,b,a)) continue
      const rel=relationship(a,b)
      if(hostile(rel)) { a.social.rejected='Negative Erfahrung';continue }
      const value=willing(a,rel)-.09*distance(a,b)+.13*facing(a,b)
      if(value>score) { best=b;score=value }
    }
    if(!best) return
    const rel=relationship(a,best)
    if(this.random()<willing(a,rel)) this.start(a,best)
    else {
      a.social.rejected='Zurückhaltung oder Zeitdruck'
      this.lock(a,best,cfg.retry)
    }
  }

  start(a,b,walk=null) {
    if(!this.available(a,b)) return null
    const s=this.session,p=s.player,d=distance(a,b),ra=relationship(a,b),rb=relationship(b,a)
    const eye=a===p?0:this.sample(cfg.eye)
    const reply=eye+this.sample(cfg.replyDelay)
    const first=greeting(a,ra,d)
    const answer=b===p?null:response(b,rb,this.random)
    const pair=a!==p && b!==p
    const mutual=pair && !guarded(ra) && !guarded(rb) && !neutral.has(answer)
    const familiar=known(ra) && known(rb)
    const until=b===p?eye+cfg.replyWindow:Math.max(eye+length(first),reply+length(answer))+cfg.release
    const e={id:++this.serial,members:[a,b],age:0,state:'Blickkontakt',seen:true,
      eye,reply,first,answer,until,check:0,nextJoin:0,stage:'greet',pair,
      warm:closeFriend(ra) && closeFriend(rb),newPair:!familiar,
      canWalk:mutual && familiar && Math.min(ra.sympathy,rb.sympathy)>5 && this.random()<cfg.chance.walk &&
        !!a.routine.citizen?.route && a.routine.citizen.route===b.routine.citizen?.route,
      canTalk:mutual && this.random()<cfg.chance.talk*(familiar?cfg.chance.knownTalk:cfg.chance.newTalk)*
        (.66+.44*(a.personality.traits.sociability+b.personality.traits.sociability)),
      turn:0,nextTurn:0}
    this.active.add(e)
    this.attach(e,a,b)
    this.attach(e,b,a)
    if(walk) this.walk(e,walk)
    else this.stats.started++
    return e
  }

  attach(e,h,other) {
    Object.assign(h.social,{meeting:e,last:other,previous:task(h),reason:null,rejected:null,cue:null})
  }

  advance(e,dt) {
    const s=this.session,[a,b,c]=e.members
    e.age+=dt
    for(const h of e.members) {
      const reason=unavailable(s,h,!!e.walk && h!==c)
      if(reason) {
        if(h===c) this.leave(e,h,reason)
        else return this.finish(e,reason)
      }
    }
    if(e.age>=e.check) {
      e.check=e.age+cfg.sightScan
      for(const h of e.members) {
        if(h===s.player) continue
        const q=h.pose,chunks=s.interactions.chunks
        if(chunks && !chunks.ready(q.x,q.z,1)) return this.finish(e,'Abschnitt entladen')
        if(!traffic(h) && danger(h,s.people.vehicles,s.world)?.time<cfg.dangerTime) return this.finish(e,'Nahendes Fahrzeug')
      }
      e.seen=visible(s,a,b,e.walk?cfg.separation*2:cfg.passRange)
      if(!e.walk && !e.seen) return this.finish(e,'Sichtkontakt verloren')
      if(e.held && (!this.safeToStay(a) || !this.safeToStay(b))) return this.finish(e,'Aufgabe oder Durchgang')
      if(c && c.social.meeting && (!visible(s,c,a) || !visible(s,c,b) || !this.safeToStay(c)))
        this.leave(e,c,'Gruppe verlassen')
    }
    if(!this.nearby(a) && !this.nearby(b)) {
      e.far=(e.far??0)+dt
      if(e.far>cfg.awayLimit) return this.finish(e,'Ausser Reichweite')
    } else e.far=0
    if(e.stage==='greet') this.greet(e)
    else if(e.stage==='walk') this.together(e,dt)
    else if(e.stage==='talk') {
      if(e.age>=e.until) this.goodbye(e)
      else this.converse(e)
    } else if(e.age>=e.until) this.finish(e)
    else {
      this.pose(a,'bye',b,e.age-e.farewell)
      this.pose(b,'nod',a,e.age-e.farewell-.42)
    }
  }

  safeToStay(h) {
    const s=this.session
    if(gap(h.pose,s.player.position)<.78 || h.routine.citizen?.walkBack?.returning || h.routine.trip && !seated(h)) return false
    if(h===s.employee.health && (s.rest.shop.queue.length || s.rest.shop.duty.requested || h.pose.gait>.16)) return false
    if(h===s.scooterNPC.health && h.pose.gait>.16) return false
    for(const b of s.people.contacts.nearby(h.pose.x,h.pose.z,.84))
      if(b!==h && b.social.meeting!==h.social.meeting && gap(b.pose,h.pose)<.84) return false
    return true
  }

  greet(e) {
    const s=this.session,[a,b]=e.members,t=e.age,d=distance(a,b)
    if((e.canTalk || e.canWalk) && !e.held && d<=cfg.approach && spaceFor(s,e.members)) {
      e.held=true
      a.socialHold=b.pose
      b.socialHold=a.pose
    }
    if(t<e.eye) {
      this.pose(a,'look',b,t,e.eye)
      this.pose(b,'look',a,t-e.eye*.4,e.eye*.65)
      return
    }
    this.pose(a,e.first,b,t-e.eye,undefined,e.warm?1.24:1)
    if(b!==s.player) {
      if(t<e.reply) this.pose(b,'look',a,t-e.eye,e.reply-e.eye)
      if(!e.perceived && t>=e.eye+cfg.arrival && facing(b,a)>-.37 && e.seen) e.perceived=true
    }
    e.state=!e.answer?'Auf Antwort warten':t<e.reply?'Begrüssen':'Antworten'
    if(e.answer && t>=e.reply && (e.perceived || b===s.player)) {
      this.pose(b,e.answer,a,t-e.reply,undefined,e.warm?1.2:busy(b)?.55:.88)
      if(!e.greeted && !neutral.has(e.answer) && t>=e.reply+length(e.answer)*.42 &&
         e.seen && facing(a,b)>-.39 && facing(b,a)>-.45) {
        e.greeted=true
        this.stats.answered++
      }
    }
    if(t<e.until) return
    if(e.canTalk && e.held && e.greeted) {
      const pressure=Math.max(a.routine.needs.pressure,b.routine.needs.pressure)
      const duration=Math.min(spareTime(s,a),spareTime(s,b),
        this.sample(e.canWalk || pressure>cfg.shortPressure || e.newPair?cfg.brief:e.warm?cfg.long:cfg.talk))
      if(duration>=cfg.brief[0]) {
        e.stage='talk'
        e.state='Unterhaltung'
        e.began=t
        e.until=t+duration
        e.nextJoin=t+cfg.joinAfter
        this.stats.talks++
        return
      }
    }
    if(e.greeted && e.canWalk && this.continueWalk(e)) return
    if(!e.greeted) a.social.rejected=neutral.has(e.answer)?'Zurückhaltende Reaktion':'Keine wahrgenommene Antwort'
    this.finish(e)
  }

  continueWalk(e) {
    const [a,b]=e.members
    const walk=joinWalk(this.session,a,b,this.random)
    if(!walk) return false
    this.walk(e,walk)
    return true
  }

  walk(e,walk) {
    for(const h of e.members) h.socialHold=null
    e.held=false
    e.walk=walk
    e.stage='walk'
    e.state=walking.walk
    e.began=e.age
    e.until=e.age+Math.min(cfg.walkLimit,...walk.pair.map(r=>r.deadline-this.session.rest.time))
    e.nextTurn=e.age+cfg.walkStart
    this.stats.walks++
  }

  together(e,dt) {
    const [a,b,c]=e.members
    const state=advanceWalk(e.walk,dt,e.seen)
    if(state==='lost') return this.finish(e,e.walk.reason)
    if(state==='done' || e.age>=e.until) return this.goodbye(e)
    e.state=walking[state]
    if(c && state!=='sit') this.leave(e,c)
    if(state==='sit' && !e.sat) {
      e.sat=true
      e.satAt=e.age
      e.nextTurn=e.age
      e.nextJoin=e.age+cfg.joinAfter
      this.stats.seats++
    }
    if(state==='sit' && !e.seatTalk && e.age-e.satAt>=cfg.brief[0]) {
      e.seatTalk=true
      this.stats.seatTalks++
    }
    if(!e.seen || state==='approach' || state==='shop') return
    if(state==='wait') {
      const lead=e.walk.lanes[0].wait?a:b
      this.pose(lead,'look',lead===a?b:a,e.age%cfg.waitCycle,cfg.waitLook)
    } else if(state==='observe' && e.walk.focus) {
      const focus=e.walk.focus
      this.pose(a,'point',focus,e.age%cfg.lookCycle)
      this.pose(b,'look',focus,(e.age+cfg.seeAlso)%cfg.waitCycle,cfg.waitLook)
    } else this.converse(e,state==='walk')
  }

  converse(e,moving=false) {
    const t=e.age
    if(!moving && t>=e.nextJoin && e.members.length===2 && t<e.until-cfg.visit[0]) this.invite(e)
    const [a,b,c]=e.members
    if(c && t>=e.leaveAt) this.leave(e,c)
    if(t>=e.nextTurn || !e.members.includes(e.speaker) || !e.members.includes(e.listener)) {
      const i=e.turn++%e.members.length
      e.speaker=e.members[i]
      e.listener=e.members[(i+1)%e.members.length]
      e.spoke=t
      e.nextTurn=t+this.sample(moving?cfg.walkTurn:cfg.turn)
      const options=moving?cfg.walking:cfg.gestures
      const chosen=this.pick(options)
      e.gesture=chosen===e.gesture?options[(options.indexOf(chosen)+1)%options.length]:chosen
      e.react=this.pick(cfg.listening)
      if(e.gesture===e.react) e.react='lean'
    }
    const elapsed=t-e.spoke
    this.pose(e.speaker,e.gesture,e.listener,elapsed,undefined,moving?.67:1)
    this.pose(e.listener,e.react,e.speaker,elapsed-cfg.reaction,cfg.reactDuration,.73)
    for(const h of e.members) if(h!==e.listener && h!==e.speaker)
      this.pose(h,'look',e.speaker,elapsed-.16,1.32)
    if(c && c.social.meeting && t>e.leaveAt-cfg.parting) this.pose(c,'bye',a,t-e.leaveAt+cfg.parting,cfg.parting)
  }

  invite(e) {
    const [a,b]=e.members,s=this.session,p=a.pose
    e.nextJoin=e.age+cfg.groupScan
    for(const c of s.people.contacts.nearby(p.x,p.z,cfg.thirdRange)) {
      if(c===a || c===b || c.social.meeting || c.social.ready>this.time ||
         c.social.locks.has(a) || c.social.locks.has(b) || unavailable(s,c)) continue
      // Ein gegenseitiger Bekannter kann eine dritte Person vorstellen.
      // Die beiden anderen beurteilen sich unabhängig und müssen sich sehen.
      const friends=[a,b].filter(h=>known(relationship(c,h)) && known(relationship(h,c)))
      if(!friends.length || ![a,b].every(h=>!guarded(relationship(c,h)) &&
          !guarded(relationship(h,c)) && visible(s,c,h)) ||
          !recognize(s,c,friends[0]) || !spaceFor(s,[a,b,c])) continue
      if(friends.length===1) {
        const other=friends[0]===a?b:a
        if(!recognize(s,other,c) || this.random()>willing(other,relationship(other,c))) continue
      }
      if(this.random()>cfg.chance.join) { c.social.ready=this.time+cfg.retry;continue }
      this.attach(e,c,a)
      e.members.push(c)
      e.joined=e.age
      e.leaveAt=Math.min(e.until,e.age+this.sample(cfg.visit),e.age+spareTime(s,c))
      c.socialHold={x:(a.pose.x+b.pose.x)/2,z:(a.pose.z+b.pose.z)/2}
      this.stats.groups++
      return
    }
  }

  goodbye(e) {
    if(e.members[2]) this.leave(e,e.members[2])
    if(!e.seen || distance(...e.members)>cfg.range) return this.finish(e)
    if(!e.walk && e.canWalk && this.continueWalk(e)) return
    endWalk(e.walk)
    e.stage='bye'
    e.state='Verabschiedung'
    e.farewell=e.age
    e.until=e.age+length('bye')
  }

  pose(h,gesture,to,elapsed,duration=length(gesture),intensity=1) {
    if(elapsed<0 || elapsed>duration || traffic(h) || !this.nearby(h)) return
    const p=position(h),s=this.session
    if(p.interaction && !seated(h) || h.routine?.citizen?.glance) return
    const state=h.social
    const start=this.time-elapsed
    const target=to.pose || to.position?gazeAt(to):to
    if(state.gesture!==gesture || Math.abs(start-state.start)>.05 || state.prop!==p.prop) {
      state.hand=freeHand(s,h)
      if(gesture==='point' && state.hand==='both') {
        const yaw=h.pose?p.yaw:h.yaw+Math.PI
        state.hand=(target.x-p.x)*Math.cos(yaw)-(target.z-p.z)*Math.sin(yaw)>0?'left':'right'
      }
      state.gesture=gesture
      state.start=start
      state.prop=p.prop
    }
    const hand=busy(h)?'none':state.hand
    const e=state.meeting
    const focus=e?.stage==='greet' && e.members.includes(to) && h!==s.player?
      Math.min(1,Math.max(0,(e.age-(e.members[1]===h?e.eye*.4:0))/cfg.gazeIn),
        Math.max(0,((h===e.members[0]?e.eye+length(e.first):e.reply+length(e.answer))-e.age)/cfg.gazeOut)):undefined
    h.socialPose={gesture,progress:elapsed/duration,target,hand,weight:1,focus,seated:!!seated(h),
      walking:(p.gait??h.speed)>.13,intensity:gap(p,s.subject.position)>PEOPLE_DETAIL.near?intensity*.82:intensity}
  }

  react(h) {
    const s=this.session,r=h.social,ev=h.socialEvent,e=r.meeting
    const car=h.routine.citizen?.car
    if(h.active || !h.hp || h.fall || h.routine.citizen?.evasion || car?.driver?.exit ||
       car && Math.abs(car.speed)>.1) { h.socialEvent=r.cue=null;return }
    if(traffic(h) || h.notice && h.notice.age<h.notice.duration || h.pose.interaction && !seated(h)) return
    if(ev && (!e || ev.priority!=='attention' || e.walk && e.walk.status==='walk')) {
      h.socialEvent=null
      if(eventVisible(s,h,ev)) {
        r.cue={event:ev,start:this.time,next:this.time+cfg.eventScan}
        this.stats.events++
        if(e && ev.priority==='attention') {
          for(const other of e.members) if(other!==h && !other.social.cue && !traffic(other)) {
            const hint={...ev,gesture:'look',target:{...ev.target}}
            if(eventVisible(s,other,hint)) {
              other.social.cue={event:hint,start:this.time+cfg.seeAlso,next:this.time+cfg.seeAlso}
              this.stats.shared++
            }
          }
        }
      }
    }
    const cue=r.cue
    if(!cue) return
    const elapsed=this.time-cue.start,g=cue.event.gesture
    if(elapsed>length(g) || this.time>=cue.next && !eventVisible(s,h,cue.event)) { r.cue=null;return }
    if(this.time>=cue.next) cue.next=this.time+cfg.eventScan
    if(!e || e.walk || cue.event.priority!=='attention') this.pose(h,g,cue.event.target,elapsed)
  }

  record(e,a,b,activity,greeted) {
    const met=activity || greeted
    const fresh=met && a.memory && b.memory && !known(relationship(a,b))
    for(const [h,other] of [[a,b],[b,a]]) {
      if(h.memory && met) h.memory.social({id:e.id,person:idOf(other),time:this.session.memories.time,greeted,activity})
    }
    if(fresh && known(relationship(a,b))) this.stats.met++
    this.lock(a,b,e.pair?this.sample(cfg.pairPause):cfg.playerPause)
  }

  release(h,reason) {
    const state=h.social
    state.meeting=null
    state.ready=this.time+this.sample(cfg.pause)
    state.reason=reason??null
    h.socialHold=h.socialPose=null
  }

  leave(e,c,reason) {
    e.members.pop()
    for(const h of e.members) this.record(e,h,c,e.age-e.joined>=cfg.activityMinimum,false)
    this.release(c,reason)
  }

  finish(e,reason) {
    if(!this.active.delete(e)) return
    const [a,b,c]=e.members
    if(c) this.leave(e,c,reason)
    endWalk(e.walk)
    this.record(e,a,b,e.age-e.began>=cfg.activityMinimum,!!e.greeted)
    if(reason) this.stats.interrupted++
    else this.stats.completed++
    this.release(a,reason)
    this.release(b,reason)
  }
}
