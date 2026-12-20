import * as T from 'three'
import { wheelHeight } from './roadSurface.js'
import { Batch, canvasTexture } from './geometry.js'
import { CAR } from './config.js'

// Original coupe, local forward is -Z. Keep the painted shell and trim in
// one static batch. Only the suspension pivots and wheel hubs need transforms.
export function createCarModel(scene) {
  const root=new T.Group()
  scene.add(root)
  const b=new Batch()
  const black=0x111722, edge=0x303946, trim=0x080c13, alloy=0xabb5c1
  const front=0xd7f5ff, red=0xff172b
  const box=b.box.bind(b)
  function face(a,c,d,e,color) {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([...a,...c,...d,...d,...e,...a],3))
    g.computeVertexNormals()
    b.shape(g,0,0,0,1,1,1,color)
    g.dispose()
  }

  // Sections from nose to tail. Slightly flared arches frame the wheels.
  const body=[
    [-2.27,.79,.53],[-2.08,.94,.643],[-1.44,.985,.775],
    [-.83,.95,.79],[.31,.925,.77],[1.34,.995,.84],[2.07,.95,.79],[2.26,.84,.70]
  ].map(([z,w,h])=>[
    [-w*.89,.16,z],[-w,.32,z],[-w,h-.115,z],[-w*.9,h,z],[-w*.57,h-.018,z],
    [w*.57,h-.018,z],[w*.9,h,z],[w,h-.115,z],[w,.32,z],[w*.89,.16,z]
  ])
  const paint=[trim,black,edge,0x222a36,0x191f2a,0x222a36,edge,black,trim]
  for(let i=1;i<body.length;i++) {
    const a=body[i-1], c=body[i]
    for(let j=0;j<a.length-1;j++) face(a[j],c[j],c[j+1],a[j+1],paint[j])
  }
  for(const [row,side] of [[body[0],-1],[body.at(-1),1]]) {
    for(let i=0;i<4;i++) {
      const pts=[row[i],row[i+1],row[8-i],row[9-i]]
      if(side===1) pts.reverse()
      face(...pts,black)
    }
  }

  const roof=[
    [-1.12,.817,.749],[-.31,.647,1.253],[.05,.64,1.316],
    [.73,.623,1.28],[1.61,.831,.796]
  ]
  for(let i=1;i<roof.length;i++) {
    const [z,w,h]=roof[i-1], [v,breadth,y]=roof[i]
    face([-w,h,z],[-breadth,y,v],[breadth,y,v],[w,h,z],
      [0,0x3e596f,0x252d3a,0x191f2a,0x33485b][i])
  }
  for(const s of [-1,1]) {
    function flank(points,color) {
      const pts=points.map(([x,y,z])=>[s*x,y,z])
      if(s<0) pts.reverse()
      face(...pts,color)
    }
    flank([[.817,.749,-1.12],[.647,1.253,-.31],[.64,1.316,.05],[.84,.75,.05]],0x293d51)
    flank([[.84,.75,.05],[.64,1.316,.05],[.623,1.28,.73],[.831,.796,1.61]],0x23354a)
    flank([[.825,.753,-1.12],[.65,1.26,-.31],[.67,1.26,-.22],[.849,.753,-.997]],black)
    flank([[.848,.77,.41],[.642,1.30,.37],[.64,1.30,.48],[.846,.776,.55]],trim)
    flank([[.835,.79,1.05],[.636,1.28,.65],[.629,1.28,.74],[.841,.79,1.62]],edge)
    // Door shut lines, recessed handle, rocker, intake and mirror.
    box(s*.95,.48,-.865,.018,.44,.018,trim)
    box(s*.956,.492,.795,.018,.45,.022,trim)
    box(s*.96,.641,.562,.023,.036,.206,alloy)
    box(s*.95,.182,0,.085,.09,2.06,trim)
    flank([[.97,.265,.56],[.97,.576,.77],[.99,.606,1.03],[.99,.29,.90]],trim)
    box(s*.926,.869,-.71,.21,.065,.1,black)
    box(s*1.004,.912,-.69,.176,.105,.205,edge,s*.22)
    box(s*1.018,.915,-.588,.136,.071,.012,alloy,s*.22)
    // Swept white lamps wrap around the nose. Red blades flank the rear grille.
    box(s*.593,.482,-2.279,.367,.09,.024,0x687b8a)
    box(s*.593,.512,-2.295,.369,.042,.014,front)
    box(s*.754,.466,-2.3,.044,.095,.014,front)
    // Connect the lamp to the rising outer edge of the hood.
    flank([[.781,.463,-2.29],[.778,.528,-2.29],[.896,.598,-2.08],[.943,.534,-2.08]],front)
    for(let i=0;i<3;i++) {
      const z=-1.69+i*.076
      box(s*.398,.766+(z+1.44)*.206,z,.23,.011,.042,trim)
    }
    box(s*.64,.297,-2.278,.267,.153,.03,trim)
    box(s*.595,.623,2.275,.49,.069,.033,red)
    box(s*.77,.56,2.275,.123,.063,.033,red)
    box(s*.898,.622,2.157,.045,.056,.232,red,-s*.51)
    box(s*.647,.27,2.256,.296,.145,.06,alloy)
    box(s*.647,.27,2.292,.237,.095,.021,trim)
  }
  // A soft sky reflection across the two panes.
  face([-.798,.788,-1.065],[-.752,.931,-.833],[.752,.931,-.833],[.798,.788,-1.065],0x47627a)
  face([-.704,1.09,1.088],[-.777,.917,1.408],[.777,.917,1.408],[.704,1.09,1.088],0x3c5368)
  box(0,.318,-2.282,.875,.206,.036,trim)
  for(let i=0;i<3;i++) box(0,.264+i*.055,-2.304,.82,.012,.012,0x39404c)
  box(0,.154,-2.195,1.73,.057,.224,trim)
  box(0,.483,2.265,1.54,.154,.032,trim)
  box(0,.63,2.28,.71,.026,.02,0xb61828)
  box(0,.398,2.292,.49,.129,.013,0xf4f4ec)
  box(0,.40,2.303,.29,.034,.008,0x353a44)
  box(0,.817,2.105,1.82,.062,.144,edge)
  box(0,.194,2.173,1.72,.09,.217,trim)
  for(let i=-2;i<=2;i++) box(i*.176,.19,2.235,.03,.118,.13,0x242932)
  b.flush(root,false)

  // A single shared wheel mesh per corner. Axle runs along local X.
  const wheel=new Batch()
  const disc=new T.CylinderGeometry(.5,.5,1,20).rotateZ(Math.PI/2).toNonIndexed()
  wheel.shape(disc,0,0,0,.264,.7,.7,0x101217)
  for(const s of [-1,1]) {
    wheel.shape(disc,.135*s,0,0,.012,.528,.528,alloy)
    wheel.shape(disc,.143*s,0,0,.012,.484,.484,0x202532)
    wheel.shape(disc,.163*s,0,0,.02,.128,.128,alloy)
    for(let j=0;j<7;j++) {
      const a=j*Math.PI*2/7
      const spoke=new T.BoxGeometry(.022,.214,.035).translate(0,.135,0).rotateX(a).toNonIndexed()
      wheel.shape(spoke,.155*s,0,0,1,1,1,0xbcc6cd)
      spoke.dispose()
    }
  }
  disc.dispose()
  const template=wheel.flush(new T.Group(),false)
  const wheels=[]
  for(const side of [-1,1]) for(const axle of [-1,1]) {
    const pivot=new T.Group(), hub=template.clone()
    pivot.position.set(side*.919,CAR.tyreRadius,axle*CAR.wheelbase/2)
    root.add(pivot)
    pivot.add(hub)
    wheels.push({pivot,hub,front:axle<0})
  }
  const map=canvasTexture(128,256,ctx=>{
    ctx.filter='blur(9px)'
    ctx.fillStyle='#050817ac'
    ctx.fillRect(18,24,92,208)
    ctx.filter='blur(3px)'
    for(const side of [-1,1]) for(const axle of [-1,1]) {
      ctx.beginPath()
      ctx.ellipse(64+side*CAR.halfTrack*128/2.89,128+axle*CAR.wheelbase*128/5.58,8,15,0,0,Math.PI*2)
      ctx.fill()
    }
  })
  const shade=new T.Mesh(new T.PlaneGeometry(2.89,5.58),
    new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
  shade.name='Fahrzeug-Kontaktschatten'
  shade.rotation.x=-Math.PI/2
  shade.position.y=.012
  root.add(shade)
  return (car,visible)=>{
    root.visible=visible
    if(!visible) return
    root.position.copy(car.position)
    root.position.y=car.contact
    root.rotation.set(car.pitch,car.yaw,car.bank,'YXZ')
    for(const {pivot,hub,front} of wheels) {
      pivot.position.y=wheelHeight(car,pivot.position,CAR.tyreRadius)
      if(front) pivot.rotation.y=car.steer
      hub.rotation.x=car.roll
    }
  }
}
