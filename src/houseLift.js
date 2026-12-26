// Die Haltestellen und die Zugangsseite kommen aus dem jeweiligen Bauplan.
export function houseLift({landings,names,render,inside,atLanding,dispose}) {
  let stop,target,progress,open,height,phase,passenger
  const draw=()=>render(stop,phase,open,height)
  const aboard=p=>inside(p,height)
  function reset(floor=1) {
    stop=target=floor
    height=landings[stop]
    progress=0
    open=1
    passenger=false
    phase='idle'
    draw()
  }
  reset()
  function select(i,p) {
    if(phase!=='idle' || !aboard(p) || stop===i || landings[i]===undefined) return false
    passenger=true
    target=i
    phase='closing'
    draw()
    return true
  }
  function action(p) {
    if(!p) return null
    if(passenger) return {label:'Lift · '+names[target],run(){}}
    if(aboard(p)) {
      const next=(stop+1)%landings.length
      return {label:'Lift nach '+names[next],run:()=>select(next,p)}
    }
    if(!atLanding(p)) return null
    const i=landings.findIndex(h=>Math.abs(p.y-h)<.18)
    if(i<0 || i===stop && phase==='idle') return null
    if(phase!=='idle') return {label:'Lift unterwegs · '+names[target],run(){}}
    return {label:'Lift rufen',run() {
      if(phase!=='idle') return
      target=i
      phase='closing'
      draw()
    }}
  }
  function update(dt) {
    if(phase==='idle') return false
    if(phase==='closing') {
      open=Math.max(0,open-dt/.62)
      if(!open) { phase='moving';progress=0 }
    } else if(phase==='moving') {
      const delta=landings[target]-landings[stop]
      progress=Math.min(1,progress+dt/(.73+Math.abs(delta)/1.85))
      height=landings[stop]+delta*progress*progress*(3-2*progress)
      if(progress===1) {
        stop=target
        phase='opening'
      }
    } else {
      open=Math.min(1,open+dt/.62)
      if(open===1) {phase='idle';passenger=false}
    }
    draw()
    return true
  }
  return {
    update,select,action,reset,inside:aboard,
    get riding(){return passenger},get stop(){return stop},get height(){return height},
    get busy(){return phase!=='idle'},
    dispose
  }
}
