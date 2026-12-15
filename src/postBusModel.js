import { Group, CylinderGeometry, MathUtils } from 'three'
import { Batch, canvasTexture, panel } from './geometry.js'
import { WORLD } from './config.js'

const yellow=0xffc600, black=0x17191d, glass=0x203440, red=0xdb171b, white=0xfafafa
const halfPi=Math.PI/2

// Fahrzeugfront +Z, Einstieg rechts (-X). Statische Teile gemeinsam zeichnen.
export function postBusModel(scene) {
  const root=new Group(), b=new Batch(), wheels=[], doors=[]
  scene.add(root)
  b.box(0,.83,0,2.5,1.12,11.96,yellow)
  b.box(0,2.19,0,2.48,1.61,11.92,black)
  b.box(0,1.4,0,2.52,.085,12,red)
  b.box(0,3,0,2.45,.15,11.86,white)
  b.box(0,3.15,-.9,1.83,.18,4.8,white)
  b.box(0,.27,0,2.24,.25,10,black)
  b.box(0,1.99,5.972,2.34,1.03,.04,glass)
  b.box(0,2.13,-5.972,2.29,1.22,.04,glass)
  b.box(0,.49,5.99,1.48,.13,.04,black)
  b.box(0,.38,-5.99,2.36,.09,.04,black)
  for(const side of [-1,1]) {
    for(let i=0;i<8;i++) {
      const z=-5.25+1.5*i
      b.box(side*1.241,2.18,z,.018,1.31,1.435,glass)
      b.box(side*1.252,2.76,z,.012,.055,1.41,0x415769)
    }
    b.box(side*1.31,2.72,5.66,.48,.055,.08,black)
    b.box(side*1.51,2.49,5.66,.14,.47,.19,black)
    b.box(side*.97,.69,5.99,.41,.25,.045,black)
    b.box(side*.97,.71,6.02,.34,.13,.025,white)
    b.box(side*1.06,.86,6,.19,.046,.035,0xff9500)
    b.box(side*1.08,.83,-6,.19,.76,.04,red)
    for(const z of [-5.62,-2.63,2.39,5.72])
      b.box(side*1.253,.49,z,.018,.06,.15,0xff9500)
    for(const z of [-3.66,3.5]) {
      const wheel=new Group(), rim=new Batch()
      wheel.position.set(side*1.15,.51,z)
      const cylinder=new CylinderGeometry(1,1,1,24).toNonIndexed()
      rim.shape(cylinder,0,0,0,.51,.34,.51,black,0,halfPi)
      rim.shape(cylinder,side*.18,0,0,.333,.04,.333,0xc8ced1,0,halfPi)
      rim.shape(cylinder,side*.21,0,0,.146,.052,.146,0x62686c,0,halfPi)
      for(let i=0;i<10;i++) {
        const a=Math.PI*i/5
        rim.box(side*.205,.25*Math.sin(a),.25*Math.cos(a),.02,.055,.055,black)
      }
      cylinder.dispose()
      rim.flush(wheel,false)
      wheels.push(wheel)
      root.add(wheel)
    }
  }
  for(const z of [4.96,.97]) {
    b.box(-1.26,1.53,z,.045,2.59,1.29,black)
    for(let i=0;i<3;i++) b.box(-1.29,.32+i*.14,z,.03,.036,1.17,0xffd652)
    b.box(-1.292,1.66,z+.47,.03,1.8,.04,yellow)
    for(const sign of [-1,1]) {
      const door=new Group(), leaf=new Batch()
      leaf.box(0,1.54,0,.045,2.55,.628,black)
      leaf.box(-.024,1.72,0,.014,1.99,.55,glass)
      leaf.box(-.024,.47,0,.014,.32,.55,yellow)
      leaf.flush(door,false)
      root.add(door)
      doors.push({door,z,sign})
    }
  }
  b.flush(root,false)
  const display=canvasTexture(1024,144,ctx=>{
    ctx.fillStyle='#101312'
    ctx.fillRect(0,0,1024,144)
    ctx.fillStyle='#ffbf41'
    ctx.font='bold 124px sans-serif'
    ctx.textAlign='center'
    ctx.fillText('923  Altnau',512,117,982)
  })
  panel(root,0,2.736,5.98,2.31,.36,display)
  panel(root,0,2.57,-6,2.12,.34,display,Math.PI)
  panel(root,-1.265,2.53,2.98,2.11,.34,display,-halfPi)
  const badge=canvasTexture(512,128,ctx=>{
    ctx.fillStyle='#ffc600'
    ctx.fillRect(0,0,512,128)
    ctx.fillStyle='#18191a'
    ctx.lineWidth=13
    ctx.strokeStyle='#18191a'
    ctx.beginPath()
    ctx.arc(201,59,40,0,2*Math.PI)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(114,69)
    ctx.quadraticCurveTo(207,145,268,14)
    ctx.lineTo(307,32)
    ctx.quadraticCurveTo(210,175,114,80)
    ctx.fill()
    ctx.fillStyle='#e3191b'
    ctx.fillRect(403,52,48,14)
    ctx.fillRect(420,35,14,48)
    ctx.fillStyle='#151619'
    ctx.font='bold 73px sans-serif'
    ctx.fillText('P',449,85)
  })
  for(const side of [-1,1]) panel(root,1.26*side,.87,-1.45,3.34,.84,badge,side*halfPi)
  const brand=canvasTexture(256,64,ctx=>{
    ctx.fillStyle='#ffc600'
    ctx.fillRect(0,0,256,64)
    ctx.fillStyle='#424951'
    ctx.font='900 56px sans-serif'
    ctx.fillText('IVECO',38,52)
  })
  panel(root,0,.9,5.99,.8,.2,brand)
  const shadow=canvasTexture(64,64,ctx=>{
    ctx.shadowBlur=4
    ctx.shadowColor='#101225'
    ctx.fillStyle='#101225'
    ctx.fillRect(5,4,54,56)
  })
  panel(root,0,.033,0,3.2,13.3,shadow,0,.48).rotation.x=-halfPi

  return (bus,step,observer)=>{
    const {x,z,yaw}=bus.pose
    root.visible=Math.hypot(x-observer.x,z-observer.z)<WORLD.view+7
    root.position.set(x,0,z)
    root.rotation.y=yaw
    for(const wheel of wheels) wheel.rotation.x+=(step||0)/.51
    const open=MathUtils.clamp(Math.min(8-bus.wait,bus.wait)*1.3,0,1)
    for(const {door,z,sign} of doors)
      door.position.set(-1.33-.06*open,0,z+sign*(.32+.61*open))
    return root.visible
  }
}
