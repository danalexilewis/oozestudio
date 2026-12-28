// Silhouettes of the common kinds of 3D printer, on a 48 × 48 grid. Holes show what is behind.
// They are our own drawings of a kind of machine, and not of any maker's model.
export const printerShapes: Record<string, { label: string; path: string }> = {
  box: {
    label: 'Box',
    path: 'M10 5h28a4 4 0 0 1 4 4v32H6V9a4 4 0 0 1 4-4ZM12 13v22h24V13H27v5l-3 4-3-4v-5ZM8 41h8v3H8ZM32 41h8v3h-8Z',
  },
  spools: {
    label: 'Box with spools',
    path: 'M11 2h26a4 4 0 0 1 4 4v9H7V6a4 4 0 0 1 4-4ZM17 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM31 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM6 17h36v25H6ZM12 22v14h24V22h-9v3l-3 4-3-4v-3ZM8 42h8v3H8ZM32 42h8v3h-8Z',
  },
  two: {
    label: 'Two nozzles',
    path: 'M7 7h34a4 4 0 0 1 4 4v30H3V11a4 4 0 0 1 4-4ZM9 14v21h30V14h-6v5l-3 4-3-4v-5h-6v5l-3 4-3-4v-5ZM6 41h9v3H6ZM33 41h9v3h-9Z',
  },
  tall: {
    label: 'Tall box',
    path: 'M14 2h20a4 4 0 0 1 4 4v37H10V6a4 4 0 0 1 4-4ZM15 9v23h18V9h-6v5l-3 4-3-4V9ZM17 36v3h14v-3ZM12 43h7v3h-7ZM29 43h7v3h-7Z',
  },
  frame: {
    label: 'Open frame',
    path: 'M7 5h34v30h-5V19h-7v4l-4 5-4-5v-4h-9v16H7ZM12 10v4h24v-4ZM4 37h40v6H4Z',
  },
  arm: {
    label: 'One arm',
    path: 'M8 4h8v8h26v7h-7v4l-4 5-4-5v-4H16v16H8ZM4 37h38v6H4Z',
  },
  delta: {
    label: 'Three towers',
    path: 'M9 3h30v5h-1v29h4v7H6v-7h4V8H9ZM14 8v29h7.5V8ZM26.5 8v29H34V8ZM18 19h12l-6 9Z',
  },
  resin: {
    label: 'Resin',
    path: 'M15 3h18l4 24H11ZM21 8v9h-4v5h14v-5h-4V8ZM7 29h34v15H7ZM18 33v7h12v-7Z',
  },
}

export function PrinterShape({ shape }: { shape: string }) {
  const drawing = printerShapes[shape] || printerShapes.box
  return (
    <svg className="printer-shape" viewBox="0 0 48 48" aria-hidden="true">
      <path d={drawing.path} fillRule="evenodd" />
    </svg>
  )
}
