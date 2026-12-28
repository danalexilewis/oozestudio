import type { Look } from '../../domains/workshop.domain.ts'

const circle = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`

// Things people print, on a 24 × 24 grid. A shape is coloured in, and a line is only drawn.
export const projectIcons: Record<string, { label: string; shape?: string; line?: string }> = {
  cube: {
    label: 'Cube',
    shape: 'M12 3l8 4.5v9L12 21l-8-4.5v-9Z',
    line: 'M4 7.5l8 4.5 8-4.5M12 12v9',
  },
  hook: { label: 'Hook', shape: circle(15, 4.7, 2.2), line: 'M15 7v8a5 5 0 0 1-10 0v-3.5l3.5 3' },
  phone: {
    label: 'Phone',
    shape:
      'M8 2.5h8A1.5 1.5 0 0 1 17.5 4v16a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 20V4A1.5 1.5 0 0 1 8 2.5Z',
    line: 'M10.5 18h3',
  },
  drawers: {
    label: 'Drawers',
    shape: 'M4 3h16v18H4Z',
    line: 'M4 9h16M4 15h16M10.5 6h3M10.5 12h3M10.5 18h3',
  },
  clip: { label: 'Clip', line: 'M8 8v8a4 4 0 0 0 8 0V6.5a3 3 0 0 0-6 0V15a1.5 1.5 0 0 0 3 0V8.5' },
  tool: {
    label: 'Tool',
    shape:
      'M20.5 7.5a5 5 0 0 1-7 4.7L7 19.5A2.3 2.3 0 0 1 3.8 16.2l7-6.4A5 5 0 0 1 16.5 3l-2.7 3.2.7 2.7 2.8.6Z',
  },
  cog: {
    label: 'Cog',
    shape:
      'M10.2 5.2L10.3 2.2L13.7 2.2L13.8 5.2L15.5 5.9L17.7 3.8L20.2 6.3L18.1 8.5L18.8 10.2L21.8 10.3L21.8 13.7L18.8 13.8L18.1 15.5L20.2 17.7L17.7 20.2L15.5 18.1L13.8 18.8L13.7 21.8L10.3 21.8L10.2 18.8L8.5 18.1L6.3 20.2L3.8 17.7L5.9 15.5L5.2 13.8L2.2 13.7L2.2 10.3L5.2 10.2L5.9 8.5L3.8 6.3L6.3 3.8L8.5 5.9Z' +
      circle(12, 12, 3),
  },
  plug: { label: 'Plug', shape: 'M6 8h12v4a6 6 0 0 1-12 0Z', line: 'M9 3v5M15 3v5M12 18v3.5' },
  lamp: { label: 'Lamp', shape: 'M8 3h8l4 9H4Z', line: 'M12 12v8.5M8 21h8' },
  home: { label: 'Home', shape: 'M12 3l9 8h-2.5v9.5h-13V11H3Z', line: 'M10 20.5V15h4v5.5' },
  car: {
    label: 'Car',
    shape: 'M2.5 17v-5l3-1L8 6h8l2.5 5 3 1v5Z' + circle(7, 17, 2) + circle(17, 17, 2),
    line: 'M5.5 11h13',
  },
  bike: {
    label: 'Bike',
    shape: circle(6, 16, 3.5) + circle(18, 16, 3.5),
    line: 'M6 16l4-7h6l2 7M10 9l3 7H6M16 9l-1-3h-2M8.5 7h3',
  },
  camera: { label: 'Camera', shape: 'M3 7h4l2-3h6l2 3h4v13H3Z' + circle(12, 13, 3.5) },
  headphones: {
    label: 'Headphones',
    shape: 'M3 14h4v7H3ZM17 14h4v7h-4Z',
    line: 'M4 14v-2a8 8 0 0 1 16 0v2',
  },
  game: {
    label: 'Game',
    shape:
      'M7 7h10a5 5 0 0 1 5 5v3a3 3 0 0 1-5.5 1.6L15 14.5H9l-1.5 2.1A3 3 0 0 1 2 15v-3a5 5 0 0 1 5-5Z',
    line: 'M7.5 9.5v3M6 11h3M16 11h.01',
  },
  robot: {
    label: 'Robot',
    shape: 'M5 8h14v12H5Z',
    line: 'M12 8V4M9.5 12v1M14.5 12v1M9.5 16.5h5M2.5 12v3M21.5 12v3',
  },
  paw: {
    label: 'Pet',
    shape:
      'M12 12c3 0 5.5 3.5 5.5 6 0 3-3.5 2-5.5 2s-5.5 1-5.5-2c0-2.5 2.5-6 5.5-6Z' +
      circle(5, 11, 1.8) +
      circle(9.3, 6.5, 1.8) +
      circle(14.7, 6.5, 1.8) +
      circle(19, 11, 1.8),
  },
  plant: {
    label: 'Plant',
    shape:
      'M6.5 15h11L16 21.5H8ZM12 12C12 7 8.5 5 4 5c0 5 3 7 8 7ZM12 9c0-4 3-6.5 8-6.5 0 5-3.5 6.5-8 6.5Z',
    line: 'M12 9v6',
  },
  cup: {
    label: 'Cup',
    shape: 'M4 8h12v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4Z',
    line: 'M16 10h2a2.5 2.5 0 0 1 0 5h-2M8 2.5v2M12 2.5v2',
  },
  bottle: { label: 'Bottle', shape: 'M10 2.5h4v4l2.5 3.5v11.5h-9V10L10 6.5Z', line: 'M7.5 14h9' },
  book: {
    label: 'Book',
    shape: 'M12 6.5C9.5 4.5 6 4 3 4.5v14c3-.5 6.5 0 9 2 2.5-2 6-2.5 9-2v-14c-3-.5-6.5 0-9 2Z',
    line: 'M12 6.5v14',
  },
  glasses: {
    label: 'Glasses',
    shape: circle(6.5, 14, 4) + circle(17.5, 14, 4),
    line: 'M10.5 13q1.5-1.5 3 0M2.5 14 5 6M21.5 14 19 6',
  },
  key: { label: 'Key', shape: circle(8, 8, 4.8), line: 'M11.5 11.5l8.5 8.5M16 16l2.5-2.5' },
  clock: { label: 'Clock', shape: circle(12, 12, 9), line: 'M12 7v5l3.5 2' },
  moon: { label: 'Bedtime', shape: 'M20.5 14.5A9 9 0 1 1 10 3.5a7 7 0 0 0 10.5 11Z' },
  gift: {
    label: 'Gift',
    shape: 'M5 12h14v9H5ZM3.5 8h17v4h-17Z',
    line: 'M12 8v13M12 8C8 8 6.5 6.5 7.5 4.5S12 4.5 12 8c0-3.5 3.5-5.5 4.5-3.5S16 8 12 8',
  },
  heart: {
    label: 'Heart',
    shape:
      'M12 20.5C5 16 2.5 12 3.3 8.5 4.3 4.5 9.5 4 12 7.5c2.5-3.5 7.7-3 8.7 1 .8 3.5-1.7 7.5-8.7 12Z',
  },
  star: {
    label: 'Star',
    shape: 'm12 2.5 2.9 6.2 6.6.8-4.9 4.6 1.3 6.7L12 17.5l-5.9 3.3 1.3-6.7L2.5 9.5l6.6-.8Z',
  },
}

export function ProjectIcon({ look }: { look: Look }) {
  if (look.picture)
    return (
      <span className="project-icon">
        <img src={look.picture} alt="" />
      </span>
    )
  const drawing = projectIcons[look.icon] || projectIcons.cube
  return (
    <span className="project-icon" data-colour={look.colour}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {drawing.shape && <path className="filled" d={drawing.shape} />}
        {drawing.line && <path d={drawing.line} />}
      </svg>
    </span>
  )
}
