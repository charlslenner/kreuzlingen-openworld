import assert from 'node:assert/strict'
import test from 'node:test'
import roads from '../src/a7Roads.json' with {type:'json'}
import area from '../src/area.json' with {type:'json'}
import tunnels from '../src/tunnels.json' with {type:'json'}

const {outbound,inbound,ramps}=roads
const index=(p,[x,z])=>p.findIndex(([u,v])=>u===x&&v===z)
const distance=([x,z],[u,v])=>Math.hypot(x-u,z-v)
const length=p=>p.slice(1).reduce((n,q,i)=>n+distance(p[i],q),0)
const west=outbound.slice(index(outbound,[-856.42,-15.3]),ramps.outbound+1)
const east=inbound.slice(ramps.inbound,index(inbound,[-850.09,-2.58])+1)

test('A7 – gemeinsame LV95-Referenz, Zoll, Tunnelanschlüsse und Bauwerke',()=>{
  assert.deepEqual(roads.origin,area.origin)
  assert.ok(Math.abs(length(outbound)-15767)<1)
  assert.ok(Math.abs(length(inbound)-15780)<1)
  assert.deepEqual(west[0],[-856.42,-15.3])
  assert.deepEqual(east.at(-1),[-850.09,-2.58])
  const stubs=tunnels.filter(t=>t.kind==='motorway').flatMap(t=>t.p)
  for(const [dir,portal] of [['outbound',[-884.24,39.57]],['inbound',[-873.67,43.76]]]) {
    const p=roads[dir],ranges=roads.tunnels[dir]
    assert.ok(index(stubs,portal)>=0)
    assert.equal(index(p,portal),dir==='outbound'?ranges[0][0]:ranges.at(-1)[1])
    const sizes=ranges.map(([a,b])=>length(p.slice(a,b+1)))
    if(dir==='inbound') sizes.reverse()
    for(const [i,target] of [1747,54,209,148].entries())
      assert.ok(Math.abs(sizes[i]-target)<5,dir+' Tunnel '+i)
    assert.equal(roads.bridges[dir].length,1)
    const [[a,b]]=roads.bridges[dir]
    assert.ok(Math.abs(length(p.slice(a,b+1))-73)<1)
  }
})

test('A7 – beide Fahrtrichtungen bleiben vom Girsberg bis zur Verzweigung rechts',()=>{
  for(const [p,q] of [[west,east],[east,west]]) {
    for(let i=1;i<p.length;i++) {
      const [x,z]=p[i-1],[u,v]=p[i],dx=u-x,dz=v-z
      const cx=(x+u)/2,cz=(z+v)/2
      let nearest=Infinity,side,alignment
      for(let j=1;j<q.length;j++) {
        const [a,b]=q[j-1],[c,d]=q[j],ex=c-a,ez=d-b
        const t=Math.min(1,Math.max(0,((cx-a)*ex+(cz-b)*ez)/(ex*ex+ez*ez)))
        const rx=a+t*ex-cx,rz=b+t*ez-cz,n=Math.hypot(rx,rz)
        if(n>=nearest) continue
        nearest=n
        side=dx*rz-dz*rx
        alignment=(dx*ex+dz*ez)/(Math.hypot(dx,dz)*Math.hypot(ex,ez))
      }
      assert.ok(nearest>9&&nearest<34&&side<0&&alignment<-.99,'Gegenfahrbahn bei '+p[i])
    }
  }
})

// Beide Achsen auf echte Schnittpunkte prüfen. Eine Berührung der
// gemeinsamen Start- und Endpunkte zählt dabei nicht als Kreuzung.
function crossings(p,q) {
  let count=0
  for(let i=1;i<p.length;i++) for(let j=1;j<q.length;j++) {
    const [x,z]=p[i-1],[u,v]=p[i],[a,b]=q[j-1],[c,d]=q[j]
    const dx=u-x,dz=v-z,ex=c-a,ez=d-b,det=dx*ez-dz*ex
    if(det===0) continue
    const t=((a-x)*ez-(b-z)*ex)/det,s=((a-x)*dz-(b-z)*dx)/det
    if(t>0&&t<1&&s>0&&s<1) count++
  }
  return count
}

test('Kreuzlingen Süd und Müllheim – Brückenpaare und durchgehende Rückfahrt',()=>{
  assert.equal(crossings(outbound,inbound),0)
  assert.deepEqual(outbound.at(-1),inbound[0])
  const loop=outbound.slice(ramps.outbound).concat(inbound.slice(1,ramps.inbound+1))
  assert.ok(Math.abs(length(loop)-670)<2)
  const branch=id=>[...roads.south,...roads.scenery].find(r=>r.id===id)
  const bridge=id=>{
    const {p,bridges:[[a,b]]}=branch(id)
    return p.slice(a,b+1)
  }
  assert.deepEqual(branch('mainWest').p[0],west.at(-1))
  assert.deepEqual(branch('mainEast').p.at(-1),east[0])
  for(const id of ['mainWest','mainEast']) {
    assert.equal(crossings(bridge(id),loop),1)
    assert.equal(crossings(bridge(id),branch('a23West').p),1)
  }
  for(const id of ['offWest','onWest']) {
    assert.equal(crossings(bridge(id),west),1)
    assert.equal(crossings(bridge(id),east),1)
  }
})
