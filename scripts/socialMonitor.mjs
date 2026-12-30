import assert from 'node:assert/strict'

// Beobachten, ohne Kandidaten zu platzieren oder Entscheidungen auszulösen.
// Die Platz- und Stillstandsprüfung im routineMonitor läuft parallel.
export function socialMonitor(session) {
  const {social,memories,player}=session
  const people=[...memories.people,player],members=new Set()
  let orphans=0,conflicts=0,continued=0,peak=0,ms=0
  const activities=new Map(),ends={},watch=new Map()
  let returned=0
  return {
    update(dt,frame) {
      const before=performance.now()
      social.update(dt)
      ms+=performance.now()-before
      peak=Math.max(peak,social.active.size)
      for(const [e,stage] of activities) {
        if(!social.active.has(e)) {
          activities.delete(e)
          const reason=e.members[0].social.reason??'regulär'
          ends[reason]=(ends[reason]??0)+1
        } else if(stage!=='walk' && e.stage==='walk') continued++
      }
      for(const e of social.active) activities.set(e,e.stage)
      if(frame%3) return
      members.clear()
      for(const e of social.active) {
        if(e.members.length<2 || e.members.length>3 || e.age>e.until+.1) conflicts++
        for(const h of e.members) {
          if(h.social.meeting!==e || members.has(h)) conflicts++
          members.add(h)
        }
      }
      for(const h of people) {
        if((h.social.meeting || h.socialHold || h.routine?.citizen?.companion) && !members.has(h)) orphans++
        assert.ok(h.social.locks.size<people.length)
        if(h.socialPose) assert.ok(Number.isFinite(h.socialPose.progress+h.socialPose.target.y))
        if(h===player) continue
        // Erst nach Rückkehr in den regulären Ablauf zählen. Die gleiche
        // Routine muss noch existieren und ohne soziale Sperre weiterlaufen.
        const old=watch.get(h)
        if(members.has(h)) watch.set(h,{routine:h.routine,at:social.time,x:h.pose.x,z:h.pose.z})
        else if(old && !h.active && h.hp && !h.routine.interrupted && !h.socialHold &&
            !h.routine.citizen?.companion && h.routine===old.routine && social.time-old.at>.3 &&
            (h.inSeat || h.pose.interaction || h.routine.trip || h.routine.citizen?.wait>0 ||
             h.routine.citizen?.car || h.tripState || h===session.employee.health ||
             Math.hypot(h.pose.x-old.x,h.pose.z-old.z)>.06)) {
          returned++
          watch.delete(h)
        }
      }
    },
    result() {
      const waiting=[...watch].map(([h,old])=>({id:h.personality.index,
        since:Math.round((social.time-old.at)*10)/10,state:h.social.meeting?.state??h.routine.activity,
        reason:h.social.reason,task:h.routine.reason}))
      return {...social.stats,continued,ongoing:social.active.size,returned,pending:watch.size,
        waiting,peak,orphans,conflicts,ends,ms:Math.round(ms)}
    }
  }
}
