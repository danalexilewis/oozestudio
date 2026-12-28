import { useEffect, useId, useRef, useState } from 'react'
import { drawingViews, type DrawingView, type Inspection } from './inspection-geometry.ts'

const width = 340
const height = 226
const inset = 26

function draw(canvas: HTMLCanvasElement, data: Inspection, view: DrawingView, cutAt?: number) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, width, height)
  // Establish the same scale across all elevations and sections.
  const scale =
    Math.min(width - inset * 2, height - inset * 2) /
    Math.max(data.extent.x, data.extent.y, data.extent.z)
  const x = (u: number) => width / 2 + u * scale
  const y = (v: number) => height / 2 - v * scale
  ctx.strokeStyle = '#b7c0ca'
  ctx.lineWidth = 0.8
  ctx.setLineDash([4, 5])
  ctx.beginPath()
  ctx.moveTo(inset / 2, height / 2)
  ctx.lineTo(width - inset / 2, height / 2)
  ctx.moveTo(width / 2, inset / 2)
  ctx.lineTo(width / 2, height - inset / 2)
  ctx.stroke()
  ctx.setLineDash([])

  if (cutAt !== undefined) {
    ctx.strokeStyle = '#8a381a'
    ctx.lineWidth = 2.2
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.beginPath()
    for (const [u1, v1, u2, v2] of data.cut(view, cutAt)) {
      ctx.moveTo(x(u1), y(v1))
      ctx.lineTo(x(u2), y(v2))
    }
    ctx.stroke()
    return
  }

  const depth = view.depth
  const faces = data.faces
    .map((corners) => {
      const level = corners.reduce((sum, point) => sum + point.getComponent(depth), 0) / 3
      return { corners, level: level * view.direction }
    })
    .sort((a, b) => a.level - b.level)
  const span = Math.max(data.extent.getComponent(depth), 0.01)
  for (const { corners, level } of faces) {
    ctx.beginPath()
    for (const [index, point] of corners.entries()) {
      const u = x(point.getComponent(view.horizontal))
      const v = y(point.getComponent(view.vertical))
      if (index === 0) ctx.moveTo(u, v)
      else ctx.lineTo(u, v)
    }
    ctx.closePath()
    ctx.fillStyle = 'hsl(24 55% ' + Math.round(60 + (level / span) * 23) + '%)'
    ctx.fill()
    ctx.strokeStyle = ctx.fillStyle
    ctx.lineWidth = 0.55
    ctx.stroke()
  }
}

function Drawing({ data, view, cutAt }: { data: Inspection; view: DrawingView; cutAt?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const element = useRef<HTMLElement>(null)
  const [visible, setVisible] = useState(false)
  const section = cutAt !== undefined
  let title = view.title
  if (section) title = view.cut

  useEffect(() => {
    if (!element.current) return
    const watcher = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true)
          watcher.disconnect()
        }
      },
      { rootMargin: '160px' },
    )
    watcher.observe(element.current)
    return () => watcher.disconnect()
  }, [])

  useEffect(() => {
    if (!visible || !canvas.current) return
    const frame = requestAnimationFrame(() => {
      if (canvas.current) draw(canvas.current, data, view, cutAt)
    })
    return () => cancelAnimationFrame(frame)
  }, [visible, data, view, cutAt])

  const axes = ['X', 'Y', 'Z']
  const range = axes[view.horizontal] + ' × ' + axes[view.vertical]
  const units = (axis: 0 | 1 | 2) => Number(data.size.getComponent(axis).toFixed(2))
  let detail = range
  if (!data.simplified) {
    detail = units(view.horizontal) + ' × ' + units(view.vertical) + ' file units · ' + range
    if (cutAt !== undefined) {
      const axis = axes[view.depth]
      detail = Number((units(view.depth) * cutAt).toFixed(2)) + ' file units from minimum ' + axis
    }
  }

  return (
    <figure className="inspection-drawing" ref={element}>
      <figcaption>
        {title}
        <small>{detail}</small>
      </figcaption>
      <canvas
        ref={canvas}
        width={width}
        height={height}
        role="img"
        aria-label={title + ' drawing'}
      />
    </figure>
  )
}

export function InspectionViews({ data }: { data: Inspection }) {
  const slider = useId()
  const [cut, moveCut] = useState(50)
  function step(amount: number) {
    moveCut((value) => Math.min(95, Math.max(5, value + amount)))
  }

  return (
    <div className="model-inspection">
      <section aria-label="Elevations">
        <h3>Elevations</h3>
        {(data.simplified || data.sampledElevation) && (
          <small>These drawings use simplified geometry.</small>
        )}
        <div className="inspection-grid">
          {drawingViews.map((view) => (
            <Drawing key={view.title} data={data} view={view} />
          ))}
        </div>
      </section>
      <section aria-label="Cross-sections">
        <h3>Cross-sections</h3>
        <p>
          Move the cut through the model. The drawings stay aligned to the file axes as the plate
          turns.
        </p>
        <div className="cut-control">
          <label htmlFor={slider}>Cut position · {cut}%</label>
          <input
            id={slider}
            type="range"
            min="5"
            max="95"
            value={cut}
            aria-valuetext={cut + ' percent'}
            onChange={(event) => moveCut(Number(event.target.value))}
          />
          <div className="inline-actions">
            <button onClick={() => step(-10)}>Move cut back</button>
            <button onClick={() => step(10)}>Move cut forward</button>
          </div>
        </div>
        {data.simplified && (
          <small>Sections are drawn from the cached preview. Load the full model for detail.</small>
        )}
        <div className="inspection-grid">
          {drawingViews.map((view) => (
            <Drawing key={view.cut} data={data} view={view} cutAt={cut / 100} />
          ))}
        </div>
      </section>
    </div>
  )
}
