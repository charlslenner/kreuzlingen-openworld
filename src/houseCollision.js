// Ein gemeinsamer Höhenbezug für die Etagen und die beweglichen Bauteile.
export function houseCollision(world,site,project) {
  const active=new Set()
  function add(p,top,base,owner=null,step=false) {
    const ring=p.map(([x,z])=>project(x,z))
    const release=world.add(ring,top,base,owner,step,site.y,true,false)
    active.add(release)
    return ()=>{ if(active.delete(release)) release() }
  }
  function box(x,z,u,v,base,top,step=false) {
    return add([[x,z],[u,z],[u,v],[x,v]],top,base,null,step)
  }
  return {add,box,dispose() { for(const release of active) release();active.clear() }}
}
