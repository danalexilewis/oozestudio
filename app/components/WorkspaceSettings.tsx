import { useState } from 'react'
import type { Library } from '../models/libraries.model.ts'
import { backup, download, importCatalogue } from '../client.ts'
import { samples } from '../samples.ts'
import { profiles } from '../domains/workshop.domain.ts'
import { Icon } from './internal/Icon.tsx'

export function WorkspaceSettings({
  d,
  save,
  switchWorkspace,
}: {
  d: Library
  switchWorkspace: () => void
  save: (next: Library) => Promise<void>
}) {
  const [error, report] = useState('')
  const [status, announce] = useState('')
  const [defaults, announceDefaults] = useState('')
  const [destination, choose] = useState('')
  async function restore(file: File) {
    try {
      report('')
      const raw = await file.text()
      const replacing = !!JSON.parse(raw).library
      const next = importCatalogue(d, raw, destination)
      if (replacing && !confirm('Replace this workspace with the backup?')) return
      await save(next)
      if (replacing) announce('Backup restored.')
      else announce('Files added to Projects.')
    } catch (reason) {
      report(String(reason))
    }
  }
  function savePrinter(form: FormData) {
    d.profile.printer = String(form.get('printer'))
    d.profile.volume = profiles[d.profile.printer] || ''
    d.profile.nozzle = String(form.get('nozzle'))
    d.profile.plate = String(form.get('plate')).trim()
    save(d)
      .then(() => announceDefaults('Saved'))
      .catch((reason) => report(String(reason)))
  }
  return (
    <>
      <section className="settings-panel">
        <h2>Library</h2>
        <button onClick={switchWorkspace}>
          <Icon name="library" />
          {d.sample && 'My library'}
          {!d.sample && 'Try sample'}
        </button>
      </section>
      <section className="settings-panel">
        <h2>Usual print settings</h2>
        <p>New order slips start with these.</p>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            savePrinter(new FormData(event.currentTarget))
          }}
        >
          <label>
            Bed size (mm)
            <select name="printer" defaultValue={d.profile.printer}>
              <option value="">Not set</option>
              {Object.entries(profiles).map(([name, volume]) => (
                <option key={name} value={name}>
                  {volume.replaceAll('x', ' × ')}
                </option>
              ))}
            </select>
          </label>
          <label>
            Nozzle (mm)
            <select name="nozzle" defaultValue={d.profile.nozzle}>
              <option value="">Not set</option>
              {['0.2', '0.4', '0.6', '0.8'].map((size) => (
                <option key={size}>{size}</option>
              ))}
            </select>
          </label>
          <label>
            Plate
            <input name="plate" defaultValue={d.profile.plate} />
          </label>
          <button>Save settings</button>
          <p role="status">{defaults}</p>
        </form>
      </section>
      <section className="settings-panel">
        <h2>Workspace data</h2>
        <p>Backups contain local copies and list any originals that are stored elsewhere.</p>
        <button onClick={() => download('oozestudio.json', backup(d))}>Export backup</button>
        <label>
          Import catalogue into
          <select value={destination} onChange={(e) => choose(e.target.value)}>
            <option value="">New Imported files project</option>
            {d.projects
              .filter((p) => !p.archived)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
          </select>
        </label>
        <label className="upload">
          Import PC catalogue or restore backup
          <input
            type="file"
            accept=".json"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) void restore(file)
            }}
          />
        </label>
        {status && <p role="status">{status}</p>}
        {error && <p role="alert">{error}</p>}
        {d.sample && (
          <button
            onClick={() => {
              if (confirm('Reset sample data?'))
                void samples()
                  .then(save)
                  .catch((reason) => report(String(reason)))
            }}
          >
            Reset sample
          </button>
        )}
      </section>
    </>
  )
}
