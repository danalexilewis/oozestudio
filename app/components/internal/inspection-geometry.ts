import { Mesh, Vector3, type Object3D } from 'three'
import { projectedTriangles } from './model-geometry.ts'

export type Axis = 0 | 1 | 2
export type DrawingView = {
  title: string
  cut: string
  horizontal: Axis
  vertical: Axis
  depth: Axis
  direction: number
}

export const drawingViews: DrawingView[] = [
  { title: 'Front', cut: 'Front section', horizontal: 0, vertical: 2, depth: 1, direction: -1 },
  { title: 'Right', cut: 'Side section', horizontal: 1, vertical: 2, depth: 0, direction: 1 },
  { title: 'Top', cut: 'Horizontal section', horizontal: 0, vertical: 1, depth: 2, direction: 1 },
]

type Segment = [number, number, number, number]
const tolerance = 1e-6

export function intersectTriangle(
  corners: Vector3[],
  view: DrawingView,
  plane: number,
): Segment | undefined {
  const distances = corners.map((point) => point.getComponent(view.depth) - plane)
  if (distances.every((d) => d > tolerance) || distances.every((d) => d < -tolerance)) return
  // Ignore faces that lie in the cutting plane. Their adjacent faces supply the outline.
  if (distances.every((d) => Math.abs(d) <= tolerance)) return

  const ends: [number, number][] = []
  function add(x: number, y: number) {
    if (!ends.some(([u, v]) => Math.abs(u - x) < tolerance && Math.abs(v - y) < tolerance))
      ends.push([x, y])
  }
  for (let i = 0; i < 3; i++) {
    const a = corners[i]
    const b = corners[(i + 1) % 3]
    const first = distances[i]
    const second = distances[(i + 1) % 3]
    if (Math.abs(first) <= tolerance)
      add(a.getComponent(view.horizontal), a.getComponent(view.vertical))
    if ((first < -tolerance && second > tolerance) || (second < -tolerance && first > tolerance)) {
      const weight = first / (first - second)
      const x = a.getComponent(view.horizontal)
      const y = a.getComponent(view.vertical)
      add(
        x + weight * (b.getComponent(view.horizontal) - x),
        y + weight * (b.getComponent(view.vertical) - y),
      )
    }
  }
  if (ends.length === 2) return [...ends[0], ...ends[1]]
}

export function captureInspection(model: Object3D, size: Vector3, simplified: boolean) {
  const scale = model.scale.x
  const extent = size.clone().multiplyScalar(scale)
  const parts: { mesh: Mesh; matrix: Object3D['matrixWorld'] }[] = []
  let faceCount = 0
  model.traverse((child) => {
    if (!(child instanceof Mesh) || !child.geometry.attributes.position) return
    parts.push({ mesh: child, matrix: child.matrixWorld.clone() })
    faceCount += (child.geometry.index || child.geometry.attributes.position).count / 3
  })
  // Elevations can be downsampled for a large preview. Cut lines use every triangle.
  const faces = projectedTriangles(model, 12000)
  function cut(view: DrawingView, fraction: number) {
    const plane = (fraction - 0.5) * extent.getComponent(view.depth)
    const lines: Segment[] = []
    const corners = [new Vector3(), new Vector3(), new Vector3()]
    for (const { mesh, matrix } of parts) {
      const geometry = mesh.geometry
      const position = geometry.attributes.position
      const index = geometry.index
      const length = (index || position).count
      for (let i = 0; i + 2 < length; i += 3) {
        for (let n = 0; n < 3; n++) {
          let vertex = i + n
          if (index) vertex = index.getX(vertex)
          corners[n].fromBufferAttribute(position, vertex).applyMatrix4(matrix)
        }
        const segment = intersectTriangle(corners, view, plane)
        if (segment) lines.push(segment)
      }
    }
    return lines
  }
  return { size: size.clone(), extent, faces, cut, simplified, sampledElevation: faceCount > 12000 }
}

export type Inspection = ReturnType<typeof captureInspection>
