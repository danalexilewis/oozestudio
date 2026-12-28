// One icon set for the whole app. Each is drawn on a 24 × 24 grid with the same line width.
const shapes = {
  projects: 'm12 3 8 4.5v9L12 21l-8-4.5v-9L12 3ZM4 7.5l8 4.5 8-4.5M12 12v9',
  queue: 'M10 6h10M10 12h10M10 18h10M3 6l1.5 1.5L7 5M4 12h2M4 18h2',
  add: 'M12 5v14M5 12h14',
  chat: 'M4 5h16v11H10l-5 4v-4H4V5Z',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  back: 'm15 5-7 7 7 7',
  idea: 'M9 18h6M10 21h4M8.5 15a6 6 0 1 1 7 0H8.5Z',
  measure: 'M3 15 15 3l6 6L9 21l-6-6ZM7 11l2 2M10 8l3 3M13 5l2 2',
  photo: 'M3 7h4l2-3h6l2 3h4v13H3V7ZM15.5 13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z',
  link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1',
  note: 'M5 3h14v18H5V3ZM9 8h6M9 12h6M9 16h3',
  filament: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  drag: 'M5 8h14M5 12h14M5 16h14',
  top: 'M5 4h14M12 20V9M7 13l5-5 5 5',
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  check: 'm5 13 4 4L19 7',
  failed: 'M6 6l12 12M18 6 6 18',
  start: 'M7 4v16l13-8L7 4Z',
  download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  undo: 'M9 5 4 10l5 5M4 10h10a5 5 0 0 1 0 10h-3',
  remove: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6',
  minus: 'M5 12h14',
  pin: 'M8 3h8l-1 7 3 4H6l3-4-1-7ZM12 14v7',
  star: 'm12 2.5 2.9 6.2 6.6.8-4.9 4.6 1.3 6.7L12 17.5l-5.9 3.3 1.3-6.7L2.5 9.5l6.6-.8L12 2.5Z',
  library: 'M4 4h5v16H4V4ZM9 4h5v16H9M15 5l4-1 3 15-4 1L15 5Z',
}

// These are closed shapes, so they can be coloured in.
const solid = [
  'projects',
  'chat',
  'idea',
  'measure',
  'photo',
  'note',
  'filament',
  'start',
  'star',
  'pin',
]

export type IconName = keyof typeof shapes

export function Icon({ name }: { name: IconName }) {
  let className = 'icon'
  if (solid.includes(name)) className = 'icon icon-solid'
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path d={shapes[name]} />
    </svg>
  )
}
