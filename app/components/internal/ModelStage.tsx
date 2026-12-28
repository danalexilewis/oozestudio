import { InspectionViews } from './InspectionViews.tsx'
import { captureInspection, type Inspection } from './inspection-geometry.ts'
import { bindRingDrag, createPrintBed, spinAxis } from './print-bed.ts'
import { profiles } from '../../domains/workshop.domain.ts'
import { useEffect, useRef, useState } from 'react'
import {
  AmbientLight,
  Color,
  DirectionalLight,
  Mesh,
  type Object3D,
  OrthographicCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import {
  cachedGeometry,
  prepareGeometry,
  projectedTriangles,
  readGeometry,
} from './model-geometry.ts'

type Move = 'left' | 'right' | 'top' | 'front' | 'home' | 'in' | 'out'

const iso = new Vector3(4, -6, 4)
const zoomMin = 0.55
const defaultBed = profiles['Custom standard']

function createFallback(model: Object3D, bed: ReturnType<typeof createPrintBed>) {
  const modelFaces = projectedTriangles(model)
  const bedFaces = projectedTriangles(bed.bed)
  const ringFaces = projectedTriangles(bed.ring)
  const markerFaces = projectedTriangles(bed.marker)
  return (canvas: HTMLCanvasElement, camera: OrthographicCamera, angle: number) => {
    const ctx = canvas.getContext('2d')
    if (!ctx) throw Error('This browser cannot display a 3D preview.')
    camera.updateMatrixWorld()
    const width = canvas.width
    const height = canvas.height
    const direction = camera.position.clone().normalize()
    ctx.clearRect(0, 0, width, height)

    function project(world: Vector3) {
      const point = world.clone().project(camera)
      return { x: ((point.x + 1) * width) / 2, y: ((1 - point.y) * height) / 2, z: point.z }
    }

    function paint(triangles: Vector3[][], color: string, spin = false) {
      if (!ctx) return
      const faces = triangles.map((corners) => {
        let world = corners
        let fill = color
        if (spin) world = corners.map((point) => point.clone().applyAxisAngle(spinAxis, angle))
        if (color === 'model') {
          const [a, b, c] = world
          const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
          fill = 'hsl(23 78% ' + Math.round(36 + Math.abs(normal.dot(direction)) * 26) + '%)'
        }
        const points = world.map(project)
        return { points, fill, depth: points.reduce((sum, point) => sum + point.z, 0) }
      })
      for (const face of faces.sort((a, b) => b.depth - a.depth)) {
        const [a, b, c] = face.points
        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
        ctx.lineTo(c.x, c.y)
        ctx.closePath()
        ctx.fillStyle = face.fill
        ctx.strokeStyle = face.fill
        ctx.fill()
        ctx.stroke()
      }
    }

    const above = camera.position.z >= bed.bed.position.z
    if (!above) paint(modelFaces, 'model', true)
    paint(bedFaces, '#323d4d')
    if (above) {
      ctx.beginPath()
      for (let i = 0; i < bed.gridPoints.length; i += 2) {
        const a = project(bed.gridPoints[i])
        const b = project(bed.gridPoints[i + 1])
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
      }
      ctx.strokeStyle = '#627085'
      ctx.stroke()
      paint(ringFaces, '#78c9e9')
      paint(markerFaces, '#183549', true)
      paint(modelFaces, 'model', true)
    }
  }
}

export function ModelStage({
  name,
  kind,
  body,
  points,
  bedVolume,
}: {
  name: string
  kind: string
  body?: string
  points?: number[]
  bedVolume: string
}) {
  const mount = useRef<HTMLDivElement>(null)
  const drawings = useRef<HTMLDivElement>(null)
  const move = useRef<(action: Move) => void>(() => {})
  const [error, report] = useState('')
  const [size, measure] = useState('')
  const [note, describe] = useState('')
  const [orientation, orient] = useState('Perspective')
  const [angle, showAngle] = useState(0)
  const [inspection, inspect] = useState<Inspection>()
  const configuredBed = Object.values(profiles).includes(bedVolume)
  let volume = defaultBed
  let bedLabel = 'Example bed'
  if (configuredBed) {
    volume = bedVolume
    bedLabel = 'Print bed'
  }
  const [width, depth] = volume.split('x').map(Number)

  useEffect(() => {
    const host = mount.current
    if (!host) return
    report('')
    inspect(undefined)
    showAngle(0)
    let prepared
    let millimetresPerUnit = 1
    try {
      if (body) {
        const source = readGeometry(body, kind)
        millimetresPerUnit = source.millimetresPerUnit
        prepared = prepareGeometry(source.raw)
      } else if (points?.length) prepared = prepareGeometry(cachedGeometry(points))
      else throw Error('No model available to display.')
    } catch (reason) {
      if (reason instanceof Error) report(reason.message)
      else report('This model could not be opened.')
      return
    }

    const { model, material } = prepared
    if (body)
      measure(
        prepared.size
          .toArray()
          .map((n) => Number(n.toFixed(2)))
          .join(' × '),
      )
    else measure('')
    const scene = new Scene()
    scene.background = new Color('#202631')
    inspect(captureInspection(model, prepared.size, !body))
    let unitScale = 3.6 / Math.max(width, depth)
    if (body) {
      unitScale = Math.min(unitScale, model.scale.x / millimetresPerUnit)
      model.scale.setScalar(unitScale * millimetresPerUnit)
    } else {
      // Cached preview triangles are normalised on the PC and carry no physical dimensions.
      model.scale.multiplyScalar(0.42)
    }
    const modelSize = prepared.size.clone().multiplyScalar(model.scale.x)
    const bedWidth = width * unitScale
    const bedDepth = depth * unitScale
    const bed = createPrintBed(model, modelSize, bedWidth, bedDepth)
    const sceneRadius =
      Math.max(modelSize.length(), Math.hypot(bedWidth, bedDepth, modelSize.z)) * 0.55
    const zoomMax = Math.max(3.6, (2.8 * sceneRadius) / modelSize.length())
    scene.add(bed.pivot, bed.bed, bed.grid, bed.ring, new AmbientLight(0xffe7dd, 2.1))
    const keyLight = new DirectionalLight(0xffefd4, 2.7)
    keyLight.position.set(2, -3, 6)
    const fill = new DirectionalLight(0xc3dfff, 1.3)
    fill.position.set(-4, 4, 2)
    scene.add(keyLight, fill)
    scene.updateMatrixWorld(true)

    const camera = new OrthographicCamera(-2.4, 2.4, 2.4, -2.4, 0.1, 40)
    camera.up.set(0, 0, 1)
    camera.position.copy(iso)
    camera.lookAt(0, 0, 0)

    let renderer: WebGLRenderer | undefined
    try {
      renderer = new WebGLRenderer({ antialias: true })
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    } catch {
      // Canvas rendering keeps orbit controls available on devices without WebGL.
    }
    const canvas = renderer?.domElement || document.createElement('canvas')
    canvas.setAttribute('role', 'img')
    canvas.setAttribute('aria-label', '3D view of ' + name)
    host.append(canvas)
    const fallback = !renderer && createFallback(model, bed)
    const controls = new OrbitControls(camera, canvas)
    // Keep the browser's wheel scrolling while leaving drag and touch zoom to OrbitControls.
    const allowScroll = (event: WheelEvent) => event.stopImmediatePropagation()
    canvas.addEventListener('wheel', allowScroll, { capture: true, passive: true })
    controls.enablePan = false
    controls.minZoom = zoomMin
    controls.maxZoom = zoomMax
    controls.update()

    if (!body) describe('Simplified PC preview · model not to scale')
    else if (!renderer) describe('Simplified display · graphics acceleration unavailable')
    else describe('')

    let frame = 0
    let disposed = false
    function draw() {
      if (frame || disposed) return
      frame = requestAnimationFrame(() => {
        frame = 0
        if (renderer) renderer.render(scene, camera)
        else if (fallback) fallback(canvas, camera, bed.pivot.rotation.z)
      })
    }

    function resize() {
      if (!host) return
      const width = Math.max(host.clientWidth, 1)
      const height = Math.max(host.clientHeight, 1)
      const horizontal = sceneRadius * Math.max(1, width / height)
      const vertical = sceneRadius * Math.max(1, height / width)
      camera.left = -horizontal
      camera.right = horizontal
      camera.top = vertical
      camera.bottom = -vertical
      camera.updateProjectionMatrix()
      if (renderer) renderer.setSize(width, height, false)
      else {
        canvas.width = width
        canvas.height = height
      }
      draw()
    }

    function turn(amount: number) {
      bed.pivot.rotation.z = (bed.pivot.rotation.z + amount) % (Math.PI * 2)
      bed.pivot.updateMatrixWorld(true)
      draw()
    }
    function updateAngle() {
      showAngle((Math.round((bed.pivot.rotation.z * 180) / Math.PI) + 360) % 360)
    }
    const unbindRing = bindRingDrag(
      canvas,
      camera,
      bed.ring,
      model,
      (paused) => {
        controls.enabled = !paused
      },
      turn,
      updateAngle,
    )
    const observer = new ResizeObserver(resize)
    observer.observe(host)
    controls.addEventListener('change', draw)
    controls.addEventListener('start', () => orient('Perspective'))
    orient('Perspective')
    move.current = (action) => {
      if (action === 'left' || action === 'right') {
        let amount = Math.PI / 8
        if (action === 'left') amount = -amount
        turn(amount)
        updateAngle()
      }
      if (action === 'front') {
        camera.position.set(0, -8, 0)
        orient('Front')
      }
      if (action === 'top') {
        camera.position.set(0, -0.01, 8)
        orient('Top')
      }
      if (action === 'home') {
        camera.position.copy(iso)
        turn(-bed.pivot.rotation.z)
        updateAngle()
        camera.zoom = 1
        orient('Perspective')
      }
      if (action === 'in') camera.zoom = Math.min(camera.zoom * 1.25, zoomMax)
      if (action === 'out') camera.zoom = Math.max(camera.zoom / 1.25, zoomMin)
      camera.updateProjectionMatrix()
      controls.update()
      draw()
    }
    resize()
    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      unbindRing()
      canvas.removeEventListener('wheel', allowScroll, true)
      controls.dispose()
      move.current = () => {}
      model.traverse((child) => {
        if (child instanceof Mesh) child.geometry.dispose()
      })
      material.dispose()
      bed.dispose()
      if (renderer) {
        renderer.dispose()
        renderer.forceContextLoss()
      }
      canvas.remove()
    }
  }, [name, kind, body, points, width, depth])

  function showDrawings() {
    const target = drawings.current
    const viewer = target?.closest('.model-page, .model-dialog')
    const header = viewer?.querySelector('.model-heading')
    if (!target || !header) return
    const offset = target.getBoundingClientRect().top - header.getBoundingClientRect().bottom
    if (viewer instanceof HTMLDialogElement) viewer.scrollBy({ top: offset })
    else window.scrollBy({ top: offset })
    target.focus({ preventScroll: true })
  }

  return (
    <>
      {error && <p role="alert">{error}</p>}
      <div className="model-frame" hidden={!!error}>
        <div className="model-stage" ref={mount} />
        {inspection && !error && (
          <button className="model-drawings-shortcut" onClick={showDrawings}>
            See drawings ↓
          </button>
        )}
        <div className="model-hud" role="group" aria-label="Zoom">
          <button aria-label="Zoom in" onClick={() => move.current('in')}>
            +
          </button>
          <button aria-label="Zoom out" onClick={() => move.current('out')}>
            −
          </button>
        </div>
      </div>
      {!error && (
        <>
          <div className="model-readout">
            <span className="model-gesture">
              Drag the blue ring to spin · drag elsewhere to orbit
            </span>
            {note && <span>{note}</span>}
            <span>
              {bedLabel} · {width} × {depth} mm
            </span>
            <span>
              {orientation}
              {size && ' · ' + size + ' file units'}
            </span>
            <span>Rotation {angle}°</span>
          </div>
          <div className="model-controls" role="group" aria-label="Model view controls">
            <button onClick={() => move.current('left')}>Spin left</button>
            <button onClick={() => move.current('right')}>Spin right</button>
            <button onClick={() => move.current('front')}>Front</button>
            <button onClick={() => move.current('top')}>Top</button>
            <button onClick={() => move.current('home')}>Reset view</button>
          </div>
        </>
      )}
      {!error && inspection && (
        <div ref={drawings} className="model-drawings" tabIndex={-1}>
          <InspectionViews data={inspection} />
        </div>
      )}
    </>
  )
}
