import { STLLoader } from 'three/addons/loaders/STLLoader.js'
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js'
import { STLExporter } from 'three/addons/exporters/STLExporter.js'
import { Box3, Mesh, Vector3, BoxGeometry } from 'three'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { unzipSync } from 'fflate'
export function hash(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}
export function uri(bytes, type) {
  return 'data:' + type + ';base64,' + Buffer.from(bytes).toString('base64')
}
export function mesh(bytes, kind) {
  let object
  if (kind === 'stl') object = new Mesh(new STLLoader().parse(Uint8Array.from(bytes).buffer))
  if (kind === 'obj') object = new OBJLoader().parse(bytes.toString())
  if (!object)
    throw Error('Use STL or OBJ for PC geometry work. Open other formats manually in Studio.')
  const size = new Box3().setFromObject(object).getSize(new Vector3()).toArray()
  if (size.some((v) => !Number.isFinite(v) || v <= 0)) throw Error('Invalid or flat geometry')
  return { object, size }
}
export function stl(object) {
  return Buffer.from(new STLExporter().parse(object, { binary: true }).buffer)
}
export function block(mm) {
  if (!Number.isInteger(mm) || mm < 5 || mm > 150) throw Error('Choose 5–150 whole mm')
  return new Mesh(new BoxGeometry(mm, 20, 5))
}
export function preview(object, limit = 4500) {
  const faces = []
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity
  object.traverse((child) => {
    if (!child.isMesh) return
    let g = child.geometry
    if (g.index) g = g.toNonIndexed()
    const pos = g.attributes.position
    const step = 3 * Math.max(1, Math.ceil(pos.count / (3 * limit)))
    for (let n = 0; n + 2 < pos.count; n += step) {
      const points = []
      let z = 0
      for (let j = n; j < n + 3; j++) {
        const v = new Vector3().fromBufferAttribute(pos, j).applyMatrix4(child.matrixWorld)
        const x = v.x - v.y * 0.64,
          y = -v.z + 0.38 * v.y + 0.26 * v.x
        z += v.x + v.y + v.z
        minX = Math.min(x, minX)
        maxX = Math.max(x, maxX)
        minY = Math.min(y, minY)
        maxY = Math.max(y, maxY)
        points.push([x, y])
      }
      const [a, b, c] = points
      const light = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
      faces.push({ points, z, light })
    }
  })
  const scale = 170 / Math.max(maxX - minX, maxY - minY)
  let svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="#e5f1ed"/>'
  for (const f of faces.sort((a, b) => a.z - b.z)) {
    let color = '#528c80'
    if (f.light < 0) color = '#85bbae'
    const points = f.points.map(([x, y]) => [
      Math.round((x - (minX + maxX) / 2) * scale + 100),
      Math.round((y - (minY + maxY) / 2) * scale + 100),
    ])
    svg +=
      '<polygon stroke="#235849" stroke-width=".35" fill="' +
      color +
      '" points="' +
      points.join(' ') +
      '"/>'
  }
  return uri(svg + '</svg>', 'image/svg+xml')
}
export function catalogue(root) {
  const files = []
  function walk(folder) {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      if (entry.name.startsWith('.') || entry.isSymbolicLink()) continue
      const file = path.join(folder, entry.name)
      if (entry.isDirectory()) {
        walk(file)
        continue
      }
      const kind = path.extname(file).slice(1).toLowerCase()
      if (
        !entry.isFile() ||
        !['stl', 'obj', 'step', 'stp', '3mf', 'jpg', 'jpeg', 'png', 'pdf', 'txt', 'webp'].includes(
          kind,
        )
      )
        continue
      const bytes = fs.readFileSync(file),
        pc = path.relative(root, file).split(path.sep).join('/')
      const row = {
        name: entry.name,
        pc,
        kind,
        hash: hash(bytes),
        tags: pc.split('/').slice(0, -1).join(' '),
        thumb: '',
        settings: '',
      }
      try {
        if (['stl', 'obj'].includes(kind)) row.thumb = preview(mesh(bytes, kind).object, 180)
        if (['jpg', 'jpeg', 'png', 'webp'].includes(kind) && bytes.length < 200000)
          row.thumb = uri(bytes, 'image/' + kind)
        if (kind === '3mf') {
          const entries = unzipSync(bytes, {
            filter: (f) =>
              f.originalSize < 1000000 &&
              ['Metadata/plate_1.png', 'Metadata/project_settings.config'].includes(f.name),
          })
          if (entries['Metadata/plate_1.png'])
            row.thumb = uri(entries['Metadata/plate_1.png'], 'image/png')
          if (entries['Metadata/project_settings.config'])
            row.settings = Buffer.from(entries['Metadata/project_settings.config']).toString()
        }
      } catch (e) {
        row.warning = e.message
      }
      files.push(row)
    }
  }
  walk(root)
  return { format: 'print-pc-1', files }
}

// A bounded triangle sample keeps the phone independent of the source file size.
export function reduced(object) {
  const box = new Box3().setFromObject(object)
  const center = box.getCenter(new Vector3())
  const scale = 100 / box.getSize(new Vector3()).length()
  const triangles = []
  const meshes = []
  object.traverse((child) => {
    if (child.isMesh) meshes.push(child)
  })
  const total = meshes.reduce(
    (n, m) => n + (m.geometry.index || m.geometry.attributes.position).count,
    0,
  )
  const stride = Math.max(1, Math.ceil(total / 6000))
  let index = 0
  for (const child of meshes) {
    const g = child.geometry,
      position = g.attributes.position
    const count = (g.index || position).count
    for (let n = 0; n + 2 < count; n += 3) {
      if (index++ % stride !== 0) continue
      for (let j = n; j < n + 3; j++) {
        let vertex = j
        if (g.index) vertex = g.index.getX(j)
        const v = new Vector3()
          .fromBufferAttribute(position, vertex)
          .applyMatrix4(child.matrixWorld)
          .sub(center)
          .multiplyScalar(scale)
        triangles.push(Math.round(v.x), Math.round(v.y), Math.round(v.z))
      }
    }
  }
  return triangles
}
