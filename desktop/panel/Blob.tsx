import type { ServerStatus } from '../bridge.ts'

function face(status: ServerStatus) {
  if (status === 'running') return 'M50 77v3m28-3v3m-22 8q8 8 16 0'
  if (status === 'failed') return 'M50 77v3m28-3v3m-22 12q8-8 16 0'
  if (status === 'stopped') return 'M46 79q4 4 8 0m20 0q4 4 8 0m-23 12h10'
  return 'M50 77v3m28-3v3m-20 9h12'
}

// OOZE's expression shows how the server is doing.
export function Blob({ status }: { status: ServerStatus }) {
  let colour = '#ffd23f'
  if (status === 'stopped') colour = '#c6d3dd'
  if (status === 'failed') colour = '#ff9a76'
  return (
    <svg className="blob" viewBox="0 0 128 128" aria-hidden="true">
      <rect x="5" y="5" width="118" height="118" rx="28" fill="#8fd0f5" />
      {status === 'running' && (
        <path
          d="M54 34c-8-5 5-9 0-15m19 11c-5-4 5-8 1-13"
          fill="none"
          stroke="#fff"
          strokeWidth="4"
        />
      )}
      <path
        d="M30 63c7-9 18-8 22-17 2-5 6-7 12-7 7 0 10 5 13 9 4 6 13 6 20 15 8 9 11 18 10 25-1 9-7 16-16 17-5 1-9-1-14 0-6 2-12 3-19 0-5-2-11 0-16 0-11 0-21-7-21-19 0-9 4-16 9-23Z"
        fill={colour}
      />
      <path d="M46 65q5-7 10-10m8 7v-9m18 12q-5-7-10-10" fill="none" strokeWidth="3.5" />
      <path d={face(status)} fill="none" strokeWidth="5" />
    </svg>
  )
}
