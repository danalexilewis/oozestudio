import { useState } from 'react'
import type { Library, Project } from '../models/libraries.model.ts'
import { addMeasurement, item } from '../domains/workshop.domain.ts'
import { Icon } from './internal/Icon.tsx'
import { Sheet } from './internal/Sheet.tsx'

export type Addition = 'Size' | 'Link' | 'Note'

export function AddToProject({
  data,
  project,
  kind,
  save,
  close,
}: {
  data: Library
  project: Project
  kind: Addition
  save: (next: Library) => Promise<void>
  close: () => void
}) {
  const [error, report] = useState('')
  const [busy, wait] = useState(false)

  async function submit(value: string) {
    wait(true)
    try {
      const next = structuredClone(data)
      const target = next.projects.find((p) => p.id === project.id)
      if (!target) throw Error('Project missing')
      if (kind === 'Size') addMeasurement(next, target, value)
      if (kind === 'Note') next.items.unshift(item(value, 'Note', project.id))
      if (kind === 'Link') {
        const link = item(value, 'Link', project.id)
        link.source = value
        next.items.unshift(link)
      }
      await save(next)
      close()
    } catch (reason) {
      report(String(reason))
      wait(false)
    }
  }

  return (
    <Sheet title={'Add ' + kind.toLowerCase()} close={close}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          const value = String(new FormData(event.currentTarget).get('value')).trim()
          if (value) void submit(value)
        }}
      >
        <label>
          {kind}
          {kind === 'Size' && (
            <input name="value" required autoFocus placeholder="Headrest post, 14 mm" />
          )}
          {kind === 'Link' && (
            <input
              name="value"
              type="url"
              pattern="https?://.+"
              required
              autoFocus
              placeholder="https://"
            />
          )}
          {kind === 'Note' && <textarea name="value" required autoFocus />}
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary wide" disabled={busy}>
          <Icon name="check" />
          Save
        </button>
      </form>
    </Sheet>
  )
}
