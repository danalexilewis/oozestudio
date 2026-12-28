import { useState } from 'react'
import { getChatValue, setChatValue } from '../client.ts'
import type { Library } from '../models/libraries.model.ts'
import {
  freshColour,
  project,
  setLook,
  suggestIcon,
  type Look,
} from '../domains/workshop.domain.ts'
import { Icon } from './internal/Icon.tsx'
import { IconPicker } from './internal/IconPicker.tsx'
import { ProjectIcon } from './internal/ProjectIcon.tsx'
import { Sheet } from './internal/Sheet.tsx'

type Draft = { name: string; description: string; look?: Look }

export function NewIdea({
  data,
  save,
  done,
  close,
}: {
  data: Library
  save: (next: Library) => Promise<void>
  done: () => void
  close: () => void
}) {
  // Half-typed words survive a reload.
  const draftKey = 'idea-' + data.id
  const [draft, setDraft] = useState<Draft>(
    () => getChatValue<Draft>(draftKey) || { name: '', description: '' },
  )
  const [error, report] = useState('')
  const [busy, wait] = useState(false)

  const [picking, pick] = useState(false)
  // The icon follows the name until the person picks their own.
  const look = draft.look || { icon: suggestIcon(draft.name), colour: freshColour(data) }

  function type(next: Draft) {
    setDraft(next)
    setChatValue(draftKey, next)
  }

  async function submit() {
    wait(true)
    try {
      const next = structuredClone(data)
      const idea = project(draft.name.trim(), draft.description.trim())
      setLook(idea, look)
      next.projects.unshift(idea)
      await save(next)
      setChatValue(draftKey, undefined)
      done()
    } catch (reason) {
      report(String(reason))
      wait(false)
    }
  }

  return (
    <Sheet title="New idea" close={close}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <div className="idea-name">
          <button
            type="button"
            className="look-button"
            aria-label="Change icon"
            aria-expanded={picking}
            onClick={() => pick(!picking)}
          >
            <ProjectIcon look={look} />
          </button>
          <label>
            Name
            <input
              autoFocus
              required
              value={draft.name}
              onChange={(event) => type({ ...draft, name: event.target.value })}
            />
          </label>
        </div>
        {picking && <IconPicker look={look} change={(next) => type({ ...draft, look: next })} />}
        <label>
          Description
          <textarea
            value={draft.description}
            placeholder="Optional"
            onChange={(event) => type({ ...draft, description: event.target.value })}
          />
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
