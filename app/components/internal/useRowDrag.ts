import { useEffect, useRef, useState } from 'react'

const edge = 90
const scrollSpeed = 9

type Drag = { id: string; from: number; to: number; offset: number; height: number }
type Start = { y: number; scroll: number; pointer: number; tops: number[]; heights: number[] }

// Moves a row with a finger, pen or mouse. The rows keep their places in the page while the
// drag lasts, and are only drawn somewhere else, because moving them would end a touch.
export function useRowDrag(drop: (id: string, index: number) => void, first: number) {
  const [drag, setDrag] = useState<Drag>()
  const start = useRef<Start>(undefined)
  const pointerY = useRef(0)
  const latest = useRef<Drag>(undefined)
  latest.current = drag
  const dropRef = useRef(drop)
  dropRef.current = drop
  const active = drag !== undefined

  function begin(event: React.PointerEvent, id: string, index: number) {
    if (event.button !== 0) return
    const list = event.currentTarget.closest('ol')
    if (!list) return
    const boxes = [...list.children].map((row) => row.getBoundingClientRect())
    start.current = {
      y: event.clientY,
      scroll: window.scrollY,
      pointer: event.pointerId,
      tops: boxes.map((box) => box.top + window.scrollY),
      heights: boxes.map((box) => box.height),
    }
    pointerY.current = event.clientY
    setDrag({ id, from: index, to: index, offset: 0, height: boxes[index].height })
  }

  useEffect(() => {
    if (!active) return
    let frame = 0

    function update() {
      const origin = start.current
      const current = latest.current
      if (!origin || !current) return
      const offset = pointerY.current - origin.y + window.scrollY - origin.scroll
      const top = origin.tops[current.from] + offset
      const bottom = top + origin.heights[current.from]
      let to = first
      for (let index = first; index < origin.tops.length; index++) {
        if (index === current.from) continue
        const middle = origin.tops[index] + origin.heights[index] / 2
        // A row gives way once the dragged one covers half of it.
        if (index < current.from && top > middle) to++
        if (index > current.from && bottom > middle) to++
      }
      if (to !== current.to || offset !== current.offset) setDrag({ ...current, to, offset })
    }

    function follow() {
      if (pointerY.current < edge) window.scrollBy(0, -scrollSpeed)
      if (pointerY.current > window.innerHeight - edge) window.scrollBy(0, scrollSpeed)
      update()
      frame = requestAnimationFrame(follow)
    }

    function move(event: PointerEvent) {
      if (event.pointerId === start.current?.pointer) pointerY.current = event.clientY
    }

    function finish(event: PointerEvent) {
      if (event.pointerId !== start.current?.pointer) return
      const current = latest.current
      setDrag(undefined)
      if (event.type === 'pointerup' && current && current.to !== current.from)
        dropRef.current(current.id, current.to)
    }

    frame = requestAnimationFrame(follow)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
    }
  }, [active, first])

  // How far to draw each row from its own place.
  function shift(index: number, gap: number) {
    if (!drag) return 0
    if (index === drag.from) return drag.offset
    if (index > drag.from && index <= drag.to) return -(drag.height + gap)
    if (index < drag.from && index >= drag.to) return drag.height + gap
    return 0
  }

  return { dragging: drag?.id, begin, shift }
}
