import { useEffect, useState } from 'react'
import type { LogEvent } from '../bridge.ts'

const filters = ['All', 'App', 'PC jobs', 'Chat', 'Problems']

function shown(event: LogEvent, filter: string, words: string) {
  if (filter === 'Problems' && event.level !== 'problem') return false
  if (filter !== 'All' && filter !== 'Problems' && event.area !== filter) return false
  return (event.area + ' ' + event.event + ' ' + event.detail).toLowerCase().includes(words)
}

function when(time: string) {
  return new Date(time).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

function asText(events: LogEvent[]) {
  return events
    .map(({ time, area, level, event, detail }) => [time, area, level, event, detail].join('\t'))
    .join('\n')
}

export function LogsPage() {
  const [events, set] = useState<LogEvent[]>()
  const [filter, pick] = useState('All')
  const [search, find] = useState('')
  const [status, announce] = useState('')
  useEffect(() => {
    function refresh() {
      if (document.hidden) return
      void window.oozestudio.logs().then(set)
    }
    refresh()
    const timer = setInterval(refresh, 2000)
    return () => clearInterval(timer)
  }, [])
  const words = search.trim().toLowerCase()
  const visible = (events || []).filter((event) => shown(event, filter, words))
  async function run(command: string, value?: unknown) {
    try {
      await window.oozestudio.run(command, value)
      if (command === 'copyLogs') announce('Copied ' + visible.length + ' lines.')
    } catch (reason) {
      if (reason instanceof Error) announce(reason.message)
    }
  }
  return (
    <div className="logs-page">
      <h1>Logs</h1>
      <div className="log-tools">
        <div className="log-filters" role="group" aria-label="Show">
          {filters.map((name) => (
            <button key={name} aria-pressed={filter === name} onClick={() => pick(name)}>
              {name}
            </button>
          ))}
        </div>
        <input
          type="search"
          aria-label="Search the logs"
          placeholder="Search"
          value={search}
          onChange={(event) => find(event.target.value)}
        />
      </div>
      <ol className="log-list">
        {visible.map((event, index) => (
          <li key={event.time + index} data-level={event.level}>
            <time dateTime={event.time}>{when(event.time)}</time>
            <span>{event.area}</span>
            <div>
              <strong>
                {event.level === 'problem' && 'Problem: '}
                {event.event}
              </strong>
              {event.detail && <p>{event.detail}</p>}
            </div>
          </li>
        ))}
        {events && !visible.length && <li className="log-empty">Nothing here yet.</li>}
      </ol>
      <div className="board-actions">
        <button onClick={() => run('copyLogs', asText(visible))}>Copy these lines</button>
        <button onClick={() => run('openLogs')}>Open log folder</button>
        <p role="status">{status}</p>
      </div>
      <p>Logs are kept for 30 days on this computer. They leave out your keys and what you type.</p>
    </div>
  )
}
