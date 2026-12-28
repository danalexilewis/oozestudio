import { useState } from 'react'
import type { Item, Library, Project } from '../models/libraries.model.ts'
import {
  isModel,
  isViewableModel,
  pin,
  projectLook,
  projectStage,
  setLook,
  type Look,
} from '../domains/workshop.domain.ts'
import { attachment } from '../client.ts'
import { Icon, type IconName } from './internal/Icon.tsx'
import { IconPicker } from './internal/IconPicker.tsx'
import { ProjectIcon } from './internal/ProjectIcon.tsx'
import { Sheet } from './internal/Sheet.tsx'

function countLabel(count: number, one: string) {
  if (count === 0) return one
  if (count === 1) return '1 ' + one.toLowerCase()
  return count + ' ' + one.toLowerCase() + 's'
}

export function ProjectWorkspace({
  d,
  p,
  save,
  viewModel,
  queuePage,
  order,
  add,
}: {
  d: Library
  p: Project
  save: (next: Library) => Promise<void>
  viewModel: (item: Item) => void
  queuePage: () => void
  order: (model?: string) => void
  add: (kind: 'Size' | 'Link') => void
}) {
  const [error, report] = useState('')
  // The icon being tried out, while its sheet is open.
  const [look, tryLook] = useState<Look>()
  const linked = d.items.filter((i) => i.links.includes(p.id))
  const models = linked.filter(isModel)
  const photos = linked.filter((i) => !isModel(i) && i.thumb)
  const links = linked.filter((i) => i.kind === 'Link')
  const size = linked.find((i) => i.kind === 'Measurement')
  const chosen = p.parts.filter((a) => d.items.some((i) => i.id === a.chosen))
  const { stage, place } = projectStage(d, p)

  async function change(action: () => void) {
    try {
      report('')
      action()
      await save(d)
      return true
    } catch (reason) {
      report(String(reason))
      return false
    }
  }

  function togglePin() {
    if (p.pinned) p.pinned = false
    else pin(d, p)
  }

  let pinLabel = 'Pin to the top'
  if (p.pinned) pinLabel = 'Unpin'

  async function addFiles(files: File[]) {
    if (!files.length) return
    try {
      report('')
      for (const file of files) d.items.unshift(await attachment(file, p.id))
      await save(d)
    } catch (reason) {
      report(String(reason))
    }
  }

  function tileState(filled: boolean, needed = false) {
    if (needed) return 'needed'
    if (filled) return 'filled'
    return 'empty'
  }

  function fileTile(
    name: IconName,
    label: string,
    filled: boolean,
    title: string,
    accept?: string,
  ) {
    return (
      <label className="tile" data-state={tileState(filled)}>
        <Icon name={name} />
        {label}
        <input
          type="file"
          multiple
          accept={accept}
          aria-label={title}
          onChange={(event) => {
            // Copy the list first. Clearing the picker empties it.
            void addFiles([...(event.target.files || [])])
            event.target.value = ''
          }}
        />
      </label>
    )
  }

  let sizeLabel = 'Size'
  if (size) sizeLabel = size.name
  if (p.needsMeasure) sizeLabel = 'Measure'

  return (
    <>
      {p.archived && <span className="status-pill">Archived</span>}
      <div className="project-identity">
        <button
          className="look-button"
          aria-label="Change icon"
          onClick={() => tryLook(projectLook(p))}
        >
          <ProjectIcon look={projectLook(p)} />
        </button>
        <p className="project-description">{p.goal}</p>
        {!p.archived && (
          <button
            className="icon-button pin-button"
            aria-label={pinLabel}
            title={pinLabel}
            data-pinned={p.pinned}
            onClick={() => void change(togglePin)}
          >
            <Icon name="pin" />
          </button>
        )}
      </div>
      {look && (
        <Sheet title="Icon" close={() => tryLook(undefined)}>
          <IconPicker look={look} change={tryLook} />
          {error && <p role="alert">{error}</p>}
          <button
            className="primary wide"
            onClick={() =>
              void change(() => setLook(p, look)).then((saved) => {
                if (saved) tryLook(undefined)
              })
            }
          >
            <Icon name="check" />
            Save
          </button>
        </Sheet>
      )}
      {p.next && (
        <p className="project-next">
          <Icon name="start" />
          {p.next}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="chosen-stack">
        {chosen.map((a) => {
          const model = d.items.find((i) => i.id === a.chosen)
          if (!model) return null
          return (
            <section className="chosen-card" key={a.id} aria-label={'Chosen design ' + model.name}>
              <div className="chosen-preview">
                {model.thumb && <img src={model.thumb} alt="" />}
                {!model.thumb && <Icon name="projects" />}
              </div>
              <div className="chosen-copy">
                <h2>
                  {p.parts.length > 1 && a.name + ' · '}
                  {model.name}
                </h2>
                {a.reason && <p>{a.reason}</p>}
                <div className="inline-actions">
                  {isViewableModel(model) && (
                    <button aria-label="View in 3D" onClick={() => viewModel(model)}>
                      <Icon name="projects" />
                      3D
                    </button>
                  )}
                  <button className="primary" onClick={() => order(model.id)}>
                    <Icon name="queue" />
                    Add to queue
                  </button>
                </div>
              </div>
            </section>
          )
        })}
      </div>
      <div className="tiles" role="group" aria-label="Add to this project">
        {fileTile('projects', countLabel(models.length, 'Model'), models.length > 0, 'Add model')}
        <button
          className="tile"
          data-state={tileState(!!size, p.needsMeasure)}
          aria-label={'Add size · ' + sizeLabel}
          onClick={() => add('Size')}
        >
          <Icon name="measure" />
          <span>{sizeLabel}</span>
        </button>
        {fileTile(
          'photo',
          countLabel(photos.length, 'Photo'),
          photos.length > 0,
          'Add photo',
          'image/*',
        )}
        <button
          className="tile"
          data-state={tileState(links.length > 0)}
          aria-label={'Add link · ' + countLabel(links.length, 'Link')}
          onClick={() => add('Link')}
        >
          <Icon name="link" />
          {countLabel(links.length, 'Link')}
        </button>
      </div>
      {!chosen.length && (
        <button className="primary wide" onClick={() => order()}>
          <Icon name="queue" />
          Add to queue
        </button>
      )}
      {place > 0 && (
        <button className="quiet" onClick={queuePage}>
          {stage === 'printing' && <Icon name="start" />}
          {stage !== 'printing' && <Icon name="check" />}
          {stage === 'printing' && 'Printing'}
          {stage !== 'printing' && 'In the queue · number ' + place}
        </button>
      )}
    </>
  )
}
