import { useState } from 'react'
import type { Library, Project } from '../models/libraries.model.ts'
import { item, part, summary } from '../domains/workshop.domain.ts'
import { AskSheet } from './internal/AskSheet.tsx'

export function ProjectOptions({
  d,
  p,
  save,
}: {
  d: Library
  p: Project
  save: (next: Library) => Promise<void>
}) {
  const [error, report] = useState('')
  const [addingPart, addPart] = useState(false)
  function commit() {
    save(d).catch((reason) => report(String(reason)))
  }
  return (
    <details className="project-settings">
      <summary>More</summary>
      {error && <p role="alert">{error}</p>}
      <label>
        Name
        <input
          defaultValue={p.title}
          onBlur={(e) => {
            const title = e.target.value.trim()
            if (!title) e.target.value = p.title
            if (title && title !== p.title) {
              p.title = title
              commit()
            }
          }}
        />
      </label>
      <label>
        Description
        <textarea
          defaultValue={p.goal}
          onBlur={(e) => {
            const goal = e.target.value.trim()
            if (goal !== p.goal) {
              p.goal = goal
              commit()
            }
          }}
        />
      </label>
      <label>
        Next step
        <input
          defaultValue={p.next}
          onBlur={(e) => {
            const next = e.target.value.trim()
            if (next !== p.next) {
              p.next = next
              commit()
            }
          }}
        />
      </label>
      <label className="choice-control">
        <input
          type="checkbox"
          checked={p.needsMeasure}
          onChange={(e) => {
            p.needsMeasure = e.target.checked
            commit()
          }}
        />
        Need a measurement
      </label>
      <div className="inline-actions">
        <button
          onClick={() => {
            p.archived = !p.archived
            commit()
          }}
        >
          {p.archived && 'Reopen'}
          {!p.archived && 'Archive project'}
        </button>
        <button onClick={() => addPart(true)}>Add part</button>
        <button
          onClick={() =>
            navigator.clipboard.writeText(summary(d, p)).catch((reason) => report(String(reason)))
          }
        >
          Copy project summary
        </button>
      </div>
      {addingPart && (
        <AskSheet
          title="Add a part"
          label="Name"
          button="Add part"
          close={() => addPart(false)}
          answer={(name) => {
            p.parts.push(part(name))
            return save(d)
          }}
        />
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const form = e.currentTarget
          const note = String(new FormData(form).get('note')).trim()
          if (note && confirm('Save this as a hypothesis?\n' + note)) {
            d.items.unshift(item(note, 'AI hypothesis', p.id))
            commit()
            form.reset()
          }
        }}
      >
        <label>
          Assistant reply
          <textarea name="note" placeholder="Paste a reply to review" />
        </label>
        <button>Review import</button>
      </form>
    </details>
  )
}
