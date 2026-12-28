import { useRef, useState } from 'react'
import type { Library, PrintQueueEntry, Project } from '../../models/libraries.model.ts'
import {
  isModel,
  isPrintable,
  item,
  printName,
  type SlipDetails,
} from '../../domains/workshop.domain.ts'
import { attachment } from '../../client.ts'
import { FilamentPicker } from './FilamentPicker.tsx'
import { Icon } from './Icon.tsx'

function firstModel(d: Library, p: Project, asked?: string) {
  if (asked) return asked
  const chosen = p.parts.find((part) => part.chosen)
  if (chosen?.chosen) return chosen.chosen
  const models = d.items.filter((i) => i.links.includes(p.id) && isPrintable(i))
  if (models.length === 1) return models[0].id
  return ''
}

export function SlipForm({
  data,
  project,
  slip,
  model,
  label,
  submit,
}: {
  data: Library
  project: Project
  slip?: PrintQueueEntry
  model?: string
  label: string
  submit: (next: Library, details: SlipDetails) => Promise<void>
}) {
  const models = data.items.filter((i) => i.links.includes(project.id) && isPrintable(i))
  const [revision, pickModel] = useState(() => firstModel(data, project, slip?.revision || model))
  const part = project.parts.find((a) => a.chosen === revision)
  const [copies, setCopies] = useState(() => String(slip?.quantity || part?.quantity || 1))
  const [filament, pickFilament] = useState(
    () =>
      slip?.filament || {
        material: data.profile.material || '',
        colour: data.profile.colour || '',
      },
  )
  const [error, report] = useState('')
  const [busy, wait] = useState(false)
  const form = useRef<HTMLFormElement>(null)

  function step(change: number) {
    setCopies(String(Math.max(1, (Number(copies) || 1) + change)))
  }

  function refuse(field: string, message: string) {
    report(message)
    form.current?.querySelector<HTMLElement>('[name="' + field + '"]')?.focus()
  }

  async function send(values: FormData) {
    const file = values.get('model-file')
    const added = file instanceof File && !!file.name
    const link = String(values.get('model-link') || '').trim()
    if (link && !/^https?:\/\/\S+$/i.test(link))
      return refuse('model-link', 'Paste the whole link, starting with https://')
    if (!revision && !added && !link) return refuse(modelField, 'Pick a model to print.')
    const quantity = Number(copies)
    if (!Number.isInteger(quantity) || quantity < 1)
      return refuse('copies', 'Print at least one copy.')
    if (!filament.material) return refuse('material', 'Pick a filament.')
    if (!filament.colour.trim()) return refuse('colour', 'Pick a colour.')
    wait(true)
    try {
      report('')
      const next = structuredClone(data)
      let chosen = revision
      if (!chosen && added) {
        const model = await attachment(file, project.id)
        if (!isModel(model)) throw Error('Pick a model file, such as STL, 3MF or OBJ.')
        next.items.push(model)
        chosen = model.id
      }
      if (!chosen && link) {
        const page = item(link, 'Link', project.id)
        page.source = link
        next.items.push(page)
        chosen = page.id
      }
      await submit(next, {
        revision: chosen,
        quantity,
        filament: { material: filament.material, colour: filament.colour.trim() },
        note: String(values.get('note')).trim(),
        nozzle: String(values.get('nozzle')),
        plate: String(values.get('plate')).trim(),
      })
    } catch (reason) {
      report(String(reason))
      wait(false)
    }
  }

  let modelField = 'model-file'
  if (models.length) modelField = 'model'
  return (
    <form
      ref={form}
      className="slip-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void send(new FormData(event.currentTarget))
      }}
    >
      {models.length > 0 && (
        <label className="slip-field">
          <span>
            <Icon name="projects" />
            Model
          </span>
          <select name="model" value={revision} onChange={(e) => pickModel(e.target.value)}>
            {!revision && <option value="">Pick a model</option>}
            {models.map((i) => (
              <option key={i.id} value={i.id}>
                {printName(i)}
              </option>
            ))}
          </select>
        </label>
      )}
      {!models.length && (
        <div className="slip-needed">
          <label>
            <Icon name="projects" />
            Pick a model
            <input type="file" name="model-file" />
          </label>
          <label>
            <Icon name="link" />
            Or paste a link
            <input type="url" name="model-link" placeholder="https://" />
          </label>
        </div>
      )}
      {project.needsMeasure && (
        <p className="slip-warning">
          <Icon name="measure" />
          Not measured yet
        </p>
      )}
      <div className="slip-field">
        <label htmlFor="slip-copies">
          <Icon name="queue" />
          Copies
        </label>
        <div className="stepper">
          <button type="button" aria-label="One fewer" onClick={() => step(-1)}>
            <Icon name="minus" />
          </button>
          <input
            id="slip-copies"
            name="copies"
            type="number"
            inputMode="numeric"
            min="1"
            value={copies}
            onChange={(event) => setCopies(event.target.value)}
          />
          <button type="button" aria-label="One more" onClick={() => step(1)}>
            <Icon name="add" />
          </button>
        </div>
      </div>
      <FilamentPicker value={filament} change={pickFilament} />
      <details>
        <summary>More</summary>
        <label>
          Note
          <textarea name="note" defaultValue={slip?.note} placeholder="Optional" />
        </label>
        <label>
          Nozzle (mm)
          <select name="nozzle" defaultValue={slip?.nozzle ?? data.profile.nozzle}>
            <option value="">Any</option>
            {['0.2', '0.4', '0.6', '0.8'].map((size) => (
              <option key={size}>{size}</option>
            ))}
          </select>
        </label>
        <label>
          Plate
          <input
            name="plate"
            defaultValue={slip?.plate ?? data.profile.plate}
            placeholder="Optional"
          />
        </label>
      </details>
      {error && <p role="alert">{error}</p>}
      <button className="primary wide" disabled={busy}>
        <Icon name="check" />
        {label}
      </button>
    </form>
  )
}
