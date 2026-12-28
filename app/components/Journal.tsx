import { useState } from 'react'
import type { Library, Project, Attempt } from '../models/libraries.model.ts'
import { describeDefaults, isPrintable, logAttempt, printName } from '../domains/workshop.domain.ts'
import { read, download } from '../client.ts'
import { AskSheet } from './internal/AskSheet.tsx'
import { Icon } from './internal/Icon.tsx'

function outcomeLabel(outcome: string) {
  if (outcome === 'Successful') return 'Worked'
  return outcome
}

export function Journal({
  d,
  p,
  save,
}: {
  d: Library
  p: Project
  save: (next: Library) => Promise<void>
}) {
  const models = d.items.filter((i) => i.links.includes(p.id) && isPrintable(i))
  const [revision, select] = useState('')
  const [prior, repeat] = useState<Attempt>()
  const [error, report] = useState('')
  const [correcting, correct] = useState('')
  const corrected = d.attempts.find((a) => a.id === correcting)
  const original = d.items.find((i) => i.id === revision)
  const records = d.attempts.filter((a) => a.project === p.id)
  if (!models.length && !records.length) return null
  async function record(form: HTMLFormElement) {
    try {
      const f = new FormData(form)
      const file = f.get('photo')
      let photo = ''
      if (file instanceof File && file.size) photo = await read(file)
      logAttempt(
        d,
        p,
        revision,
        String(f.get('outcome')),
        String(f.get('settings')),
        String(f.get('notes')),
        photo,
        prior?.id,
      )
      await save(d)
      select('')
      repeat(undefined)
      report('')
    } catch (e) {
      report(String(e))
    }
  }
  return (
    <section className="project-section print-journal">
      <div className="section-heading">
        <h2>Print history</h2>
        {!original && models.length > 0 && (
          <button onClick={() => select(p.parts[0].chosen || models[0].id)}>
            <Icon name="add" />
            Add print
          </button>
        )}
      </div>
      {d.sample && records.length > 0 && <mark>Examples only · no physical prints</mark>}
      {original && (
        <form
          key={revision + prior?.id}
          onSubmit={(e) => {
            e.preventDefault()
            void record(e.currentTarget)
          }}
        >
          {!prior && (
            <select
              aria-label="Printed revision"
              value={revision}
              onChange={(e) => select(e.target.value)}
            >
              {models.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} · {i.id.slice(0, 8)}
                </option>
              ))}
            </select>
          )}
          {prior && (
            <strong>
              Repeat {original.name} · {original.id.slice(0, 8)}
            </strong>
          )}
          <label>
            Result
            <select name="outcome" required defaultValue="">
              <option value="">Pick one</option>
              <option value="Successful">Worked</option>
              <option>Failed</option>
              <option>Stopped</option>
            </select>
          </label>
          <label>
            Note
            <textarea placeholder="Optional" name="notes" />
          </label>
          <label>
            Photo
            <input type="file" name="photo" accept="image/*" />
          </label>
          <details>
            <summary>Print settings</summary>
            <label>
              Settings
              <textarea
                name="settings"
                defaultValue={prior?.settings || original.settings || describeDefaults(d.profile)}
              />
            </label>
            <label>
              Import Studio settings or notes
              <input
                type="file"
                accept=".json,.txt,.config"
                onChange={async (e) => {
                  const form = e.target.form
                  const file = e.target.files?.[0]
                  if (file && form)
                    (form.elements.namedItem('settings') as HTMLTextAreaElement).value =
                      await file.text()
                }}
              />
            </label>
          </details>
          <button className="primary">Save</button>
          <button
            type="button"
            onClick={() => {
              select('')
              repeat(undefined)
            }}
          >
            Cancel
          </button>
          {error && <p role="alert">{error}</p>}
        </form>
      )}
      {records.map((a) => {
        const i = d.items.find((i) => i.id === a.revision)!
        const before = records.find((r) => r.id === a.previous)
        return (
          <article key={a.id}>
            <small>{new Date(a.time).toLocaleString()}</small>
            <h3>
              {a.outcome === 'Successful' && <Icon name="check" />}
              {a.outcome !== 'Successful' && <Icon name="failed" />}
              {outcomeLabel(a.outcome)} · {printName(i)}
            </h3>
            <small>Revision {a.revision.slice(0, 8)}</small>
            <details>
              <summary>Print settings</summary>
              {before && <p>Previous · {before.settings}</p>}
              <p>Used · {a.settings}</p>
            </details>
            <p>{a.notes}</p>
            {a.photo && <img src={a.photo} alt="Attempt" />}
            {i.body && <button onClick={() => download(i.name, i.body)}>Get exact file</button>}
            {i.pc && (
              <small>
                {i.pc} · verify SHA-256 {i.hash}
              </small>
            )}
            <button
              onClick={() => {
                repeat(a)
                select(a.revision)
              }}
            >
              Repeat settings
            </button>
            <button onClick={() => correct(a.id)}>Correct settings</button>
          </article>
        )
      })}
      {corrected && (
        <AskSheet
          title="Correct settings"
          label="Settings"
          button="Save settings"
          value={corrected.settings}
          optional
          close={() => correct('')}
          answer={(settings) => {
            corrected.settings = settings
            return save(d)
          }}
        />
      )}
    </section>
  )
}
