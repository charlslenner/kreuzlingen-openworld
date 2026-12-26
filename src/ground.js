import { canvasTexture, randomSequence } from './geometry.js'
import { layout } from './shopLayout.js'
import { STATION, WORLD } from './config.js'

// Ein gemeinsamer Ausschnitt für beide Abschnitte, x = −10…4, z = −8…0.
// Die 7 Pixel pro Meter der Stadtkarte allein würden die Schrift verlieren.
let floorMap
function tiles(ctx,shop) {
  ctx.scale(64,64)
  ctx.translate(10,8)
  ctx.beginPath()
  for(const p of shop.p) ctx.lineTo(...p)
  ctx.clip()
  const tone=randomSequence(321)
  ctx.fillStyle='#544e45'
  ctx.fillRect(-10,-8,14,8)
  for(let i=-25;i<=10;i++) for(let j=1;j<=20;j++) {
    const gray=210+Math.floor(tone()*9)
    ctx.fillStyle=`rgb(${gray},${gray-4},${gray-15})`
    ctx.fillRect(.4*i-.19,-.4*j+.005,.39,.39)
  }
  // Sanfte Lichtinseln der Holzpendel und der kalten Vitrinen.
  for(const [x,z,color] of [[-6.84,-1.99,'#ffe29766'],[.06,-5.69,'#ffde895e'],
    [-2.27,-5.22,'#fffcee8c'],[-4.26,-5.22,'#f0ffff77']]) {
    const glow=ctx.createRadialGradient(x,z,.18,x,z,1.54)
    glow.addColorStop(0,color)
    glow.addColorStop(1,'#fff7d500')
    ctx.fillStyle=glow
    ctx.fillRect(x-1.54,z-1.54,3.08,3.08)
  }
  // Weiche Kontaktkanten unter den Sockeln, unabhängig vom Sonnenstand.
  for(const item of [layout.counter,layout.window,layout.sweets,layout.coolers,layout.ice,
    layout.fruit,...layout.islands,layout.showcase,layout.press,layout.stand,layout.trolley]) {
    ctx.fillStyle='#2a21161c'
    for(const r of [.16,.08,.04]) ctx.fillRect(item.left-r,item.back-r,item.w+2*r,item.d+2*r)
  }
  const near=-.06,far=layout.stand.front+.12
  ctx.fillStyle='#343339'
  ctx.fillRect(-1.2,far,2.4,near-far)
  ctx.fillStyle='#615e66'
  ctx.fillRect(-1.14,far+.06,2.28,near-far-.12)
  for(const side of [-1,1]) {
    ctx.save()
    ctx.translate(.865*side,(near+far)/2)
    ctx.rotate(side*Math.PI/2)
    ctx.fillStyle='#b4b1b2'
    ctx.fillRect(-1.62,-.26,3.24,.52)
    ctx.scale(.01,.01)
    ctx.fillStyle='#38373d'
    ctx.textAlign='center'
    ctx.font='italic 1000 47px Arial Black, Arial'
    ctx.fillText('TAMOIL',0,19,292)
    ctx.restore()
  }
  // Kurzer, gesprenkelter Flor auf den beiden hellen Streifen und der Mitte.
  for(let i=0;i<4300;i++) {
    ctx.fillStyle=i%2?'#ededeb27':'#211d2833'
    ctx.fillRect(tone()*2.34-1.17,far+.03+tone()*3.29,.018,.016)
  }
  ctx.save()
  ctx.translate(layout.counter.right+1,layout.counter.z+.18)
  ctx.rotate(-Math.PI/2)
  ctx.scale(.01,.01)
  ctx.beginPath()
  ctx.arc(0,0,30,0,2*Math.PI)
  ctx.fillStyle='#fcf9ed'
  ctx.fill()
  ctx.clip()
  ctx.beginPath()
  ctx.arc(0,0,28,0,2*Math.PI)
  ctx.fillStyle='#174592'
  ctx.fill()
  ctx.fillStyle='#ffffff'
  ctx.fillRect(-30,-5,60,10)
  ctx.textAlign='center'
  ctx.font='bold 7px Arial'
  ctx.fillText('Tanken',0,-11)
  ctx.fillText('Vorteile',0,16)
  ctx.fillStyle='#d13331'
  for(const x of [-26,-13,0,13,26]) ctx.fillRect(x-5,-3,10,6)
  ctx.restore()
}

// In das vorhandene Geländematerial einbetten. Die UVs bleiben beim
// Detailwechsel und am gemeinsamen Rand x=0 an dieselben Meter gebunden.
export function shopFloor(material,{left,top}) {
  if(top!==-WORLD.chunk || (left!==-WORLD.chunk && left!==0)) return
  const draw=material.onBeforeCompile
  const key=material.customProgramCacheKey()+'-shop'
  material.customProgramCacheKey=()=>key
  material.onBeforeCompile=(shader,renderer)=>{
    draw.call(material,shader,renderer)
    shader.uniforms.shopTiles={value:floorMap}
    shader.vertexShader='varying vec2 floorUV;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vec3 floorPosition=(modelMatrix*vec4(transformed,1.0)).xyz;
      floorUV=vec2((floorPosition.x+10.0)/14.0,-floorPosition.z/8.0);
    `)
    shader.fragmentShader='varying vec2 floorUV; uniform sampler2D shopTiles;\n'+
      shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        vec2 du=dFdx(floorUV), dv=dFdy(floorUV);
        if(all(greaterThanEqual(floorUV,vec2(0.0))) && all(lessThanEqual(floorUV,vec2(1.0)))) {
          vec4 tile=textureGrad(shopTiles,floorUV,du,dv);
          diffuseColor.rgb=mix(diffuseColor.rgb,tile.rgb,tile.a);
          totalEmissiveRadiance+=0.39*tile.rgb*tile.a;
        }
      `)
  }
}

// Alle Details in Szenenmetern auf die vorhandene Geländetextur malen.
// Auch am Kachelrand x=0 müssen Zufallsfolge und Strichanfänge übereinstimmen.
export function paintForecourt(ctx,shop,concrete) {
  const random=randomSequence(450)
  ctx.save()
  function line(points,width,color) {
    ctx.beginPath()
    for(const p of points) ctx.lineTo(...p)
    ctx.lineWidth=width
    ctx.strokeStyle=color
    ctx.stroke()
  }
  function disc(x,z,r,color) {
    ctx.fillStyle=color
    ctx.beginPath()
    ctx.arc(x,z,r,0,Math.PI*2)
    ctx.fill()
  }
  ctx.beginPath()
  for(const p of shop.p) ctx.lineTo(...p)
  ctx.fillStyle='#e1dfd5'
  ctx.fill()
  floorMap??=canvasTexture(896,512,c=>tiles(c,shop))
  ctx.drawImage(floorMap.image,-10,-8,14,8)

  // Bündiger Anschluss an die bestehenden Randsteine beidseits der Zufahrt.
  const edge=x=>30.422+.015765*x
  line([[-9,edge(-9)+.15],[12.07,edge(12.07)+.15]],.066,'#554f49')
  line([[-9,edge(-9)],[12.07,edge(12.07)]],.22,'#c8c5b8')
  for(let x=-9;x<=12;x++) line([[x,edge(x)-.11],[x,edge(x)+.11]],.035,'#888579')

  ctx.beginPath()
  for(const p of [[-16,8],[-9,0],[13,0],[13,10],[17.3,11],[17.3,18],
    [13.4,18],[13.3,28.3],[-13,28],[-13,27.4],[-5.8,27.3],[-5.6,16.8],[-13,16.8]]) ctx.lineTo(...p)
  ctx.clip()
  ctx.fillStyle=concrete
  ctx.fillRect(-16,0,34,29)
  ctx.fillStyle='#95979a72'
  ctx.fillRect(-16,0,34,16)
  for(let i=0;i<170;i++) {
    ctx.fillStyle=i%3?'#53432e0a':'#f1eee60c'
    ctx.beginPath()
    ctx.ellipse(random()*30-14,random()*28,.12+random()*.51,.04+random()*.11,random()*6,0,7)
    ctx.fill()
  }
  line([[-13,16],[13,16]],.075,'#64635e')
  // Kontaktbereiche unter den Einbauten direkt auf dem Asphalt.
  ctx.fillStyle='#26252a42'
  ctx.fillRect(-9.34,0,7.97,1.19)
  ctx.fillRect(2.92,0,2.18,1.18)
  for(const x of STATION.pumps) {
    ctx.fillRect(x-STATION.islandWidth/2-.06,STATION.row-STATION.islandLength/2-.04,
      STATION.islandWidth+.12,STATION.islandLength+.08)
    line([[x,0],[x,16]],.055,'#676862a6')
    for(const d of [-1,1]) {
      const z=STATION.row+d*(STATION.islandLength/2+.38)
      line([[x-.79,z],[x+.79,z]],.09,'#e5e1cf')
    }
  }
  line([[-9.35,1.37],[9.35,1.37]],.095,'#4d4c49')
  line([[-1.18,.15],[1.18,.15]],.16,'#343435')
  for(const [x,z] of [[6.4,15.2],[6.7,24.9]]) {
    line([[x-.61,z],[x+.61,z]],.11,'#e1decd')
    line([[x,z-.49],[x,z+.49]],.11,'#e1decd')
  }
  for(const [x,z] of [[-2.8,18.6],[8.4,21.2],[1.1,26.3],[-8,10.5]]) {
    const path=[[x,z]]
    for(let i=1;i<10;i++) path.push([x+i*.21,z+i*.13+random()*.23])
    line(path,.042,'#625c545c')
  }
  for(const [x,z,r] of [[-3.1,26.9,.36],[-2.78,25.24,.33],[-2.46,23.6,.33],
    [1.65,22.8,.39],[3.3,14.84,.36],[10.65,15.78,.43],[2.54,4.12,.38]]) {
    disc(x,z,r+.045,'#8a847a')
    disc(x,z,r,'#555555')
    disc(x,z,r-.068,z>23?'#c9c6bc':'#797976')
    for(const d of [-1,1]) disc(x+d*r*.53,z,.042,'#464847')
  }
  // Schmale Pflasterrinne vor dem Trottoir.
  line([[-13,27.82],[13.4,28.12]],.21,'#807d76')
  for(let x=-13;x<13.4;x+=.29) {
    const z=27.97+x*.0114
    line([[x,z],[x+.21,z]],.15,random()<.5?'#d6cfc0':'#bab8af')
  }
  ctx.restore()
}
