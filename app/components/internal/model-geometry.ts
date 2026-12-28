import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Vector3,
  DoubleSide,
  type Object3D,
} from 'three'
import { STLLoader } from 'three/addons/loaders/STLLoader.js'
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js'
import { ThreeMFLoader } from 'three/addons/loaders/3MFLoader.js'
import { unzipSync } from 'three/addons/libs/fflate.module.js'

export const modelSizeLimit = 48 * 1024 * 1024

function decodeBody(body: string): ArrayBuffer {
  const comma = body.indexOf(',')
  if (!body.startsWith('data:') || comma < 0) throw Error('This model file could not be read.')
  if (body.length - comma > Math.ceil((modelSizeLimit * 4) / 3) + 4)
    throw Error('This model is too large for the browser. Open the original in Bambu Studio.')
  const data = body.slice(comma + 1)
  if (body.slice(0, comma).includes(';base64')) {
    const binary = atob(data)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    return bytes.buffer
  }
  return new TextEncoder().encode(decodeURIComponent(data)).buffer
}

export function readGeometry(body: string, kind: string) {
  const bytes = decodeBody(body)
  if (kind === 'stl') {
    if (bytes.byteLength >= 84) {
      const size = 84 + new DataView(bytes).getUint32(80, true) * 50
      const startsWithSolid = new TextDecoder().decode(bytes.slice(0, 5)) === 'solid'
      if (size !== bytes.byteLength && !startsWithSolid) throw Error('This STL file is incomplete.')
    }
    return { raw: new Mesh(new STLLoader().parse(bytes)), millimetresPerUnit: 1 }
  }
  if (kind === 'obj') {
    return { raw: new OBJLoader().parse(new TextDecoder().decode(bytes)), millimetresPerUnit: 1 }
  }
  if (kind === '3mf') {
    let expanded = 0
    let entries = 0
    const documents = unzipSync(new Uint8Array(bytes), {
      filter: (entry) => {
        expanded += entry.originalSize
        entries++
        if (expanded > 96 * 1024 * 1024 || entries > 2048)
          throw Error('The 3MF expands beyond the browser preview limit. Open it in Bambu Studio.')
        return entry.name === '_rels/.rels' || /^3D\/[^/]*\.model$/i.test(entry.name)
      },
    })
    const decoder = new TextDecoder()
    const parser = new DOMParser()
    const rels = parser.parseFromString(decoder.decode(documents['_rels/.rels']), 'application/xml')
    const modelRel = Array.from(rels.getElementsByTagNameNS('*', 'Relationship')).find((rel) =>
      rel.getAttribute('Target')?.toLowerCase().endsWith('.model'),
    )
    const modelPath = modelRel?.getAttribute('Target')?.replace(/^\//, '') || ''
    const definition = parser.parseFromString(
      decoder.decode(documents[modelPath]),
      'application/xml',
    )
    const unit = definition.documentElement.getAttribute('unit') || 'millimeter'
    const lengths = new Map([
      ['micron', 0.001],
      ['millimeter', 1],
      ['centimeter', 10],
      ['inch', 25.4],
      ['foot', 304.8],
      ['meter', 1000],
    ])
    return { raw: new ThreeMFLoader().parse(bytes), millimetresPerUnit: lengths.get(unit) || 1 }
  }
  throw Error('This format needs a desktop viewer.')
}

export function cachedGeometry(points: number[]) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(Float32Array.from(points), 3))
  geometry.computeVertexNormals()
  return new Mesh(geometry)
}

export function prepareGeometry(raw: Object3D) {
  const material = new MeshStandardMaterial({
    color: '#ec874c',
    roughness: 0.73,
    metalness: 0.04,
    side: DoubleSide,
  })
  const model = new Group()
  const discarded = new Set<import('three').Material>()
  raw.traverse((child) => {
    if (!(child instanceof Mesh)) return
    const materials = [child.material].flat()
    for (const previous of materials) discarded.add(previous)
    child.material = material
  })
  for (const previous of discarded) {
    if ('map' in previous && previous.map instanceof Object && 'dispose' in previous.map) {
      const texture = previous.map as import('three').Texture
      const image = texture.source.data
      if (image instanceof HTMLImageElement && image.src.startsWith('blob:'))
        URL.revokeObjectURL(image.src)
      texture.dispose()
    }
    previous.dispose()
  }
  model.add(raw)
  const box = new Box3().setFromObject(model)
  const size = box.getSize(new Vector3())
  const center = box.getCenter(new Vector3())
  const extent = size.length()
  if (!Number.isFinite(extent) || extent <= 0) {
    raw.traverse((child) => {
      if (child instanceof Mesh) child.geometry.dispose()
    })
    material.dispose()
    throw Error('The file has no visible model geometry.')
  }
  raw.position.sub(center)
  model.scale.setScalar(3.5 / extent)
  model.updateMatrixWorld(true)
  return { model, size, material }
}

export function projectedTriangles(model: Object3D, limit = 3000) {
  const triangles: Vector3[][] = []
  const meshes: Mesh[] = []
  model.traverse((child) => {
    if (child instanceof Mesh) meshes.push(child)
  })
  const count = meshes.reduce(
    (sum, mesh) => sum + (mesh.geometry.index || mesh.geometry.attributes.position).count,
    0,
  )
  const stride = Math.max(1, Math.ceil(count / (limit * 3)))
  let face = 0
  for (const piece of meshes) {
    const geometry = piece.geometry
    const position = geometry.attributes.position
    const index = geometry.index
    const length = (index || position).count
    for (let i = 0; i + 2 < length; i += 3) {
      if (face++ % stride) continue
      const corners: Vector3[] = []
      for (let vertex = i; vertex < i + 3; vertex++) {
        let number = vertex
        if (index) number = index.getX(vertex)
        corners.push(
          new Vector3().fromBufferAttribute(position, number).applyMatrix4(piece.matrixWorld),
        )
      }
      triangles.push(corners)
    }
  }
  return triangles
}
