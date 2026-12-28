import type { ServerStatus } from '../bridge.ts'

function face(status: ServerStatus) {
  if (status === 'running') return 'M50 78v3M78 78v3M53 90q11 10 22 0'
  if (status === 'failed') return 'M50 78v3M78 78v3M55 94q9-8 18 0'
  if (status === 'stopped') return 'M46 80q4 4 8 0M74 80q4 4 8 0M59 92h10'
  return 'M50 78v3M78 78v3M58 91h12'
}

// The app's own icon, with a face that shows how the server is doing.
export function Blob({ status }: { status: ServerStatus }) {
  let colour = '#ffd23f'
  if (status === 'stopped') colour = '#c6d3dd'
  if (status === 'failed') colour = '#ff9a76'
  return (
    <svg className="blob" viewBox="0 0 128 128" aria-hidden="true">
      <rect x="5" y="5" width="118" height="118" rx="28" fill="#8fd0f5" />
      <path d="M44 6h40v14L72 34H56L44 20Z" fill="#fff" />
      <path
        d="M60 34h8c0 14 4 19 15 25 14 8 21 18 21 30 0 11-8 17-18 17H42c-10 0-18-6-18-17 0-12 7-22 21-30 11-6 15-11 15-25Z"
        fill={colour}
      />
      <path d={face(status)} fill="none" />
    </svg>
  )
}
