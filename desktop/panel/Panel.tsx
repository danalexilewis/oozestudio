import { useEffect, useState } from 'react'
import type { PanelState } from '../bridge.ts'
import { LogsPage } from './LogsPage.tsx'
import { PCPage } from './PCPage.tsx'
import { Blob } from './Blob.tsx'
import { computerName, serverWords } from './words.ts'
import '../../app/app.css'
import './panel.css'

export function Panel() {
  const [state, set] = useState<PanelState>()
  useEffect(() => {
    window.oozestudio.watch(set)
    void window.oozestudio.state().then(set)
  }, [])
  if (!state) return null
  const words = serverWords(state.server.status)
  const tabs = [
    { id: 'library', label: 'Library' },
    { id: 'pc', label: computerName(state.platform) },
    { id: 'logs', label: 'Logs' },
  ]
  return (
    <div className="panel" data-platform={state.platform}>
      <header className="strip">
        <nav aria-label="Oozestudio">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              aria-pressed={state.tab === tab.id}
              onClick={() => void window.oozestudio.run('tab', tab.id)}
            >
              {tab.label}
              {tab.id === 'pc' && state.update.status === 'available' && (
                <span className="update-dot">New version</span>
              )}
            </button>
          ))}
        </nav>
        <p className="light" data-status={state.server.status} role="status">
          {words.short}
        </p>
      </header>
      <main>
        {state.tab === 'library' && <Waiting state={state} />}
        {state.tab === 'pc' && <PCPage state={state} />}
        {state.tab === 'logs' && <LogsPage />}
      </main>
    </div>
  )
}

// The library covers this once the server has answered.
function Waiting({ state }: { state: PanelState }) {
  const { status, message } = state.server
  if (status === 'running') return null
  return (
    <section className="waiting">
      <Blob status={status} />
      <h1>{serverWords(status).title}</h1>
      {message && <p>{message}</p>}
      {(status === 'stopped' || status === 'failed') && (
        <button className="primary" onClick={() => void window.oozestudio.run('start')}>
          Start server
        </button>
      )}
    </section>
  )
}
