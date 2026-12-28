import { queue, transition, isViewableModel } from '../domains/workshop.domain.ts'
import { useState, useEffect } from 'react'
import type { Item, Library } from '../models/libraries.model.ts'
import { pair, paired, sync, scan, download } from '../client.ts'
export function Computer({
  data,
  save,
  visible,
  viewModel,
}: {
  data: Library
  save: (next: Library) => Promise<void>
  visible: boolean
  viewModel: (item: Item) => void
}) {
  const [state, set] = useState('')
  const [busy, wait] = useState(false)
  const [destination, selectDestination] = useState('')
  async function run(scanFiles = false) {
    if (busy) return
    wait(true)
    set('Contacting PC…')
    try {
      let d = structuredClone(data)
      if (scanFiles) d = await scan(d, destination)
      await save(await sync(d))
      set('Synced with PC')
    } catch (e) {
      set('PC unavailable · ' + String(e) + ' · Try again.')
    } finally {
      wait(false)
    }
  }
  useEffect(() => {
    function reconnect() {
      if (paired(data.sample) && data.jobs.some((j) => j.status === 'Waiting on this device'))
        void run()
    }
    window.addEventListener('online', reconnect)
    const timer = setInterval(reconnect, 30000)
    return () => {
      window.removeEventListener('online', reconnect)
      clearInterval(timer)
    }
  }, [data, busy])
  if (!visible) return null
  return (
    <section className="settings-panel">
      <h2>PC companion</h2>
      {!paired(data.sample) && <p>Connect to your PC to bring in files and previews.</p>}
      {!paired(data.sample) && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            pair(data.sample, String(new FormData(e.currentTarget).get('key')))
            e.currentTarget.reset()
            void run()
          }}
        >
          <label>
            PC pairing key
            <input type="password" name="key" required placeholder="PC pairing key" />
          </label>
          <button className="primary">Pair &amp; sync</button>
        </form>
      )}
      {paired(data.sample) && (
        <>
          <button disabled={busy} onClick={() => run()}>
            Sync now
          </button>
          <div className="pc-import">
            <label>
              Import folder into
              <select value={destination} onChange={(e) => selectDestination(e.target.value)}>
                <option value="">New Imported files project</option>
                {data.projects
                  .filter((p) => !p.archived)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
              </select>
            </label>
            <button disabled={busy} onClick={() => run(true)}>
              Import PC folder
            </button>
          </div>
          <button
            onClick={() => {
              pair(data.sample, '')
              set('Disconnected')
            }}
          >
            Disconnect
          </button>
        </>
      )}
      <p role="status">{state}</p>
      {data.jobs.length > 0 && <h2>PC jobs</h2>}
      {data.jobs.map((j) => {
        const item = data.items.find((i) => i.id === j.revision)
        return (
          <article key={j.id} className="job-card">
            <h3>
              {j.action} · {item?.name}
            </h3>
            <strong>{j.status}</strong>
            {j.output && <small>{j.name}</small>}
            {j.action === 'Preview' && j.output && <img src={j.output} alt="PC preview" />}
            {j.output && (
              <button onClick={() => download(j.name, j.output)}>Download output</button>
            )}
            {item && isViewableModel(item) && (
              <button className="model-action" onClick={() => viewModel(item)}>
                View in 3D
              </button>
            )}
            {j.size && <p>{j.size.map((v) => v.toFixed(1)).join(' × ')} mm</p>}
            {['Prepare', 'Slice'].includes(j.action) && (
              <details open>
                <summary>Review · {j.action}</summary>
                <p>{Object.values(j.settings).join(' · ')}</p>
                <button
                  onClick={() =>
                    download(
                      'settings.json',
                      JSON.stringify(
                        { revision: j.revision, hash: j.hash, ...j.settings },
                        null,
                        2,
                      ),
                    )
                  }
                >
                  Download settings
                </button>
                {j.action === 'Prepare' && (
                  <p>
                    Unsliced · open the model in Bambu Studio and check units, orientation, support
                    and settings before slicing.
                  </p>
                )}
                {j.action === 'Slice' && <p>Inspect the toolpath manually. Transfer disabled.</p>}
                {j.action === 'Prepare' && j.status === 'Review output' && (
                  <button
                    onClick={() => {
                      const d = structuredClone(data)
                      const next = queue(
                        d,
                        d.items.find((i) => i.id === j.revision)!,
                        'Slice',
                      )
                      next.settings = j.settings
                      transition(
                        d.jobs.find((a) => a.id === j.id)!,
                        'Reviewed · slicing requested',
                      )
                      save(d).catch((e) => set(String(e)))
                    }}
                  >
                    Request slicing
                  </button>
                )}
              </details>
            )}
            <details>
              <summary>Status history</summary>
              <small>Revision {j.revision}</small>
              {j.history.map((line) => (
                <small key={line}>{line}</small>
              ))}
            </details>
          </article>
        )
      })}
    </section>
  )
}
