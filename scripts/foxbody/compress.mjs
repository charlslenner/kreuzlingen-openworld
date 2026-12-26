// Nach dem Blender-Export ausführen mit node scripts/foxbody/compress.mjs
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { Box3, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptEncoder } from 'meshoptimizer/encoder'
import { MeshoptDecoder } from 'meshoptimizer/decoder'

const dir = new URL('../../.tools/Foxbody/', import.meta.url)
const original = readFileSync(new URL('Foxbody.glb', dir))
const ext = 'EXT_meshopt_compression'
const padding = n => Buffer.alloc((4 - n % 4) % 4)
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready])

function compress(data) {
  const end = 20 + data.readUInt32LE(12)
  const gltf = JSON.parse(data.toString('utf8', 20, end))
  const bin = data.subarray(end + 8)
  assert.equal(gltf.buffers.length, 1, 'Ein einziger eingebetteter Puffer erwartet')
  gltf.extensionsUsed = [...(gltf.extensionsUsed ?? []), ext]
  gltf.extensionsRequired = [...(gltf.extensionsRequired ?? []), ext]
  gltf.buffers = [{byteLength: 0}, {byteLength: bin.length, extensions: {[ext]: {fallback: true}}}]
  const stream = []
  // Mehrere Materialien können dieselben Positionen und Normalen verwenden.
  // Jeder Blender-Puffer wird nur einmal kodiert, die Zuordnung bleibt bestehen.
  const byView = new Map(gltf.accessors.map(a => [a.bufferView, a]))
  assert.equal(byView.size, gltf.accessors.length, 'Verschachtelte Attribute nicht unterstützt')
  for (const [id, view] of gltf.bufferViews.entries()) {
    const accessor = byView.get(id)
    const {count, type, componentType} = accessor
    const stride = view.byteLength / count
    const offset = view.byteOffset ?? 0
    let bytes = bin.subarray(offset, offset + view.byteLength)
    let filter = 'NONE', mode = 'TRIANGLES'
    assert(!accessor.byteOffset && !accessor.sparse)
    if (type === 'VEC3' && componentType === 5126 && stride === 12) {
      mode = 'ATTRIBUTES'
      filter = 'EXPONENTIAL'
      const values = new Float32Array(bytes.buffer, bytes.byteOffset, count * 3)
      bytes = MeshoptEncoder.encodeFilterExp(values, count, stride, accessor.min ? 18 : 16, 'SharedComponent')
    } else {
      assert(type === 'SCALAR' && [5123, 5125].includes(componentType) && count % 3 === 0,
        'Nur Positionen, Normalen und Dreiecksindizes aus dem Foxbody-Export erwartet')
    }
    const packed = MeshoptEncoder.encodeGltfBuffer(bytes, count, stride, mode)
    // Die Begrenzung bezieht sich auf die tatsächlich dekodierten Positionen.
    if (mode === 'ATTRIBUTES' && accessor.min) {
      const decoded = new Float32Array(count * 3)
      MeshoptDecoder.decodeGltfBuffer(new Uint8Array(decoded.buffer), count, stride, packed, mode, filter)
      const box = new Box3().setFromArray(decoded)
      accessor.min = box.min.toArray()
      accessor.max = box.max.toArray()
    }
    view.buffer = 1
    view.extensions = {[ext]: {buffer: 0, byteOffset: gltf.buffers[0].byteLength,
      byteLength: packed.length, byteStride: stride, count, mode, filter}}
    const pad = padding(packed.length)
    stream.push(packed, pad)
    gltf.buffers[0].byteLength += packed.length + pad.length
  }
  const json = Buffer.from(JSON.stringify(gltf))
  const pad = padding(json.length).fill(32)
  const size = json.length + pad.length, length = gltf.buffers[0].byteLength
  const words = (...numbers) => Buffer.from(Uint32Array.from(numbers).buffer)
  return Buffer.concat([words(0x46546c67, 2, 28 + size + length, size, 0x4e4f534a),
    json, pad, words(length, 0x004e4942), ...stream])
}

async function load(data) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const {scene} = await loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.length), '')
  scene.updateMatrixWorld()
  const root = scene.getObjectByName('Foxbody_1989_50')
  const meshes = []
  root.traverse(node => {
    assert(node.scale.toArray().every(x => x > 0), 'Ungültige Skalierung an ' + node.name)
    if (node.isMesh) meshes.push(node)
  })
  for (const name of ['doorLeft', 'doorRight', 'steering', 'wheelFL', 'wheelFR', 'wheelRL', 'wheelRR']) {
    const parts = root.children.filter(child => child.name === name)
    assert.equal(parts.length, 1, 'Einzelnes bewegliches Teil erwartet für ' + name)
    const [part] = parts
    const box = new Box3().setFromObject(part, true)
    assert(!box.isEmpty(), 'Leeres Bauteil ' + name)
    if (name.startsWith('wheel')) {
      const centre = new Vector3(name.endsWith('L') ? -.735 : .735, .318, name[5] === 'F' ? -1.277 : 1.277)
      assert(part.getWorldPosition(new Vector3()).distanceTo(centre) < .0001, 'Radposition ' + name)
      assert(Math.abs(box.min.y) < .0001, 'Bodenkontakt ' + name)
    }
  }
  return meshes
}

const compressed = compress(original)
const [before, after] = await Promise.all([load(original), load(compressed)])
assert.equal(before.length, after.length)
let triangles = 0, positionError = 0, normalError = 0
const a = new Vector3(), b = new Vector3()
for (const [i, mesh] of before.entries()) {
  const src = mesh.geometry, dest = after[i].geometry
  assert.equal(mesh.material.name, after[i].material.name)
  assert(mesh.matrixWorld.equals(after[i].matrixWorld))
  assert.equal(src.index.count, dest.index.count)
  // Der Dreieckscodec darf den ersten Eckpunkt wechseln, aber die
  // Reihenfolge der drei Ecken weder umkehren noch anders verbinden.
  const u = src.index.array, v = dest.index.array
  for (let j = 0; j < u.length; j += 3) {
    const [p, q, r] = [u[j], u[j + 1], u[j + 2]]
    assert((v[j] === p && v[j + 1] === q && v[j + 2] === r) ||
      (v[j] === q && v[j + 1] === r && v[j + 2] === p) ||
      (v[j] === r && v[j + 1] === p && v[j + 2] === q), 'Verändertes Dreieck an ' + mesh.name)
  }
  triangles += src.index.count / 3
  for (const key of ['position', 'normal']) {
    const x = src.attributes[key], y = dest.attributes[key]
    assert.equal(x.count, y.count)
    for (let k = 0; k < x.count; k++) {
      a.fromBufferAttribute(x, k)
      b.fromBufferAttribute(y, k)
      if (key === 'position') positionError = Math.max(positionError, a.distanceTo(b))
      else normalError = Math.max(normalError, a.angleTo(b))
    }
  }
}
assert(positionError < .0001 && normalError < .0001, 'Genauigkeit der Geometrie ungenügend')
writeFileSync(new URL('Foxbody-meshopt.glb', dir), compressed)
console.log('Foxbody', original.length, '→', compressed.length, 'Bytes,', triangles, 'Dreiecke')
console.log('Maximale Abweichung', (positionError * 1000).toFixed(4), 'mm,', (normalError * 180 / Math.PI).toFixed(4), '°')
