import {
  BufferGeometry,
  CircleGeometry,
  DoubleSide,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  Plane,
  PlaneGeometry,
  Raycaster,
  RingGeometry,
  Vector2,
  Vector3,
  type Camera,
  type Object3D,
} from 'three'

export const spinAxis = new Vector3(0, 0, 1)

export function createPrintBed(model: Object3D, size: Vector3, width: number, depth: number) {
  const surface = -size.z / 2 - 0.01
  const bed = new Mesh(
    new PlaneGeometry(width, depth),
    new MeshBasicMaterial({ color: '#323d4d', side: DoubleSide }),
  )
  bed.position.z = surface

  const gridPoints: Vector3[] = []
  function line(x1: number, y1: number, x2: number, y2: number) {
    gridPoints.push(new Vector3(x1, y1, surface + 0.002), new Vector3(x2, y2, surface + 0.002))
  }
  const halfWidth = width / 2
  const halfDepth = depth / 2
  // Divide the bed into ten equal intervals on each axis.
  for (let step = 0; step <= 10; step++) {
    const x = -halfWidth + (step * width) / 10
    const y = -halfDepth + (step * depth) / 10
    line(x, -halfDepth, x, halfDepth)
    line(-halfWidth, y, halfWidth, y)
  }
  const grid = new LineSegments(
    new BufferGeometry().setFromPoints(gridPoints),
    new LineBasicMaterial({ color: '#627085' }),
  )

  const shortSide = Math.min(width, depth)
  const outer = Math.min(
    shortSide * 0.46,
    Math.max(shortSide * 0.24, Math.hypot(size.x, size.y) / 2 + shortSide * 0.04),
  )
  const band = shortSide * 0.042
  const ring = new Mesh(
    new RingGeometry(outer - band, outer, 96),
    new MeshBasicMaterial({ color: '#78c9e9', side: DoubleSide }),
  )
  ring.position.z = surface + 0.004

  const marker = new Mesh(
    new CircleGeometry(band * 0.37, 20),
    new MeshBasicMaterial({ color: '#183549', side: DoubleSide }),
  )
  marker.position.set(0, -outer + band / 2, surface + 0.006)

  const pivot = new Group()
  pivot.add(model, marker)
  return {
    bed,
    grid,
    gridPoints,
    ring,
    marker,
    pivot,
    dispose() {
      for (const piece of [bed, grid, ring, marker]) {
        piece.geometry.dispose()
        piece.material.dispose()
      }
    },
  }
}

export function bindRingDrag(
  canvas: HTMLCanvasElement,
  camera: Camera,
  ring: Mesh<RingGeometry>,
  model: Object3D,
  pauseOrbit: (paused: boolean) => void,
  rotate: (amount: number) => void,
  finished: () => void,
) {
  const ray = new Raycaster()
  const ndc = new Vector2()
  const point = new Vector3()
  const plane = new Plane(spinAxis, -ring.position.z)
  let drag: { id: number; x: number; angle: number | undefined } | undefined

  function aim(event: PointerEvent) {
    const rect = canvas.getBoundingClientRect()
    ndc.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    )
    ray.setFromCamera(ndc, camera)
  }

  function hitsRing() {
    if (ray.ray.origin.z <= ring.position.z) return false
    const hit = ray.intersectObject(ring, false)[0]
    if (!hit) return false
    const foreground = ray.intersectObject(model, true)[0]
    return !foreground || hit.distance < foreground.distance
  }

  function angleOnRing() {
    if (Math.abs(ray.ray.direction.z) < 0.25) return undefined
    const hit = ray.ray.intersectPlane(plane, point)
    if (!hit || Math.hypot(hit.x, hit.y) < ring.geometry.parameters.innerRadius * 0.2)
      return undefined
    return Math.atan2(hit.y, hit.x)
  }

  function begin(event: PointerEvent) {
    if (drag || event.button !== 0 || !event.isPrimary) return
    aim(event)
    if (!hitsRing()) return
    drag = { id: event.pointerId, x: event.clientX, angle: angleOnRing() }
    event.preventDefault()
    event.stopImmediatePropagation()
    canvas.setPointerCapture(event.pointerId)
    pauseOrbit(true)
  }

  function move(event: PointerEvent) {
    if (drag?.id !== event.pointerId) return
    aim(event)
    const angle = angleOnRing()
    let delta = ((event.clientX - drag.x) / canvas.clientWidth) * Math.PI * 2
    if (angle !== undefined && drag.angle !== undefined) {
      const difference = angle - drag.angle
      delta = Math.atan2(Math.sin(difference), Math.cos(difference))
    }
    rotate(delta)
    drag.x = event.clientX
    drag.angle = angle
  }

  function end(event: PointerEvent) {
    if (drag?.id !== event.pointerId) return
    drag = undefined
    pauseOrbit(false)
    finished()
  }

  canvas.addEventListener('pointerdown', begin, true)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', end)
  canvas.addEventListener('pointercancel', end)
  canvas.addEventListener('lostpointercapture', end)
  return () => {
    canvas.removeEventListener('pointerdown', begin, true)
    canvas.removeEventListener('pointermove', move)
    canvas.removeEventListener('pointerup', end)
    canvas.removeEventListener('pointercancel', end)
    canvas.removeEventListener('lostpointercapture', end)
    if (drag && canvas.hasPointerCapture(drag.id)) canvas.releasePointerCapture(drag.id)
  }
}
