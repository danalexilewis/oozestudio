import { useState } from 'react'
import type { Item, Library, PrintQueueEntry, Project } from '../models/libraries.model.ts'
import {
  editSlip,
  finishSlip,
  isLoaded,
  isModel,
  loadedFilament,
  isViewableModel,
  moveSlip,
  printAgain,
  printName,
  printers,
  printQueue,
  removeSlip,
  restoreSlip,
  setSlipState,
} from '../domains/workshop.domain.ts'
import { download, read } from '../client.ts'
import { FilamentName } from './internal/FilamentName.tsx'
import { Icon } from './internal/Icon.tsx'
import { PrinterShape } from './internal/PrinterShape.tsx'
import { Sheet } from './internal/Sheet.tsx'
import { SlipForm } from './internal/SlipForm.tsx'
import { useRowDrag } from './internal/useRowDrag.ts'

const rowGap = 12

type Notice = { text: string; slip: PrintQueueEntry; index: number; attempt?: string }

export function PrintQueue({
  d,
  save,
  go,
  viewModel,
}: {
  d: Library
  save: (next: Library) => Promise<void>
  go: (view: string) => void
  viewModel: (item: Item) => void
}) {
  const entries = printQueue(d)
  const printing = entries.filter((entry) => entry.state === 'printing').length
  const [error, report] = useState('')
  const [open, setOpen] = useState('')
  const [notice, tell] = useState<Notice>()
  const [photoName, setPhotoName] = useState('')

  async function change(action: () => void | Promise<void>) {
    try {
      report('')
      await action()
      await save(d)
      return true
    } catch (reason) {
      report(String(reason))
      return false
    }
  }

  function move(id: string, index: number) {
    tell(undefined)
    void change(() => moveSlip(d, id, index))
  }

  const { dragging, begin, shift } = useRowDrag(move, printing)

  function show(id: string) {
    report('')
    tell(undefined)
    setPhotoName('')
    setOpen(id)
  }

  // Only say so when we know what is loaded.
  function needsSwap(slip: PrintQueueEntry) {
    return !!slip.filament && loadedFilament(d).length > 0 && !isLoaded(d, slip)
  }

  function start(slip: PrintQueueEntry, printer?: string) {
    void change(() => setSlipState(d, slip.id, 'printing', printer)).then((saved) => {
      if (saved) setOpen('')
    })
  }

  // With one printer there is nothing to ask. With more, starting a slip means picking one.
  function startButtons(slip: PrintQueueEntry) {
    const all = printers(d)
    if (all.length < 2)
      return (
        <button className="primary wide" onClick={() => start(slip, all[0]?.id)}>
          <Icon name="start" />
          I’ve started it
        </button>
      )
    return (
      <>
        <h3>I’ve started it on</h3>
        <div className="action-tiles start-on">
          {all.map((printer) => (
            <button key={printer.id} onClick={() => start(slip, printer.id)}>
              <PrinterShape shape={printer.shape} />
              {printer.name}
              {isLoaded(d, slip, printer.id) && (
                <span className="start-ready">
                  <Icon name="check" />
                  Loaded
                </span>
              )}
            </button>
          ))}
        </div>
      </>
    )
  }

  async function finish(slip: PrintQueueEntry, outcome: 'Successful' | 'Failed', form: FormData) {
    const index = entries.findIndex((entry) => entry.id === slip.id)
    let attempt = ''
    const saved = await change(async () => {
      let photo = ''
      const file = form.get('photo')
      if (file instanceof File && file.size) photo = await read(file)
      attempt = finishSlip(d, slip.id, outcome, String(form.get('notes')).trim(), photo).id
    })
    if (!saved) return
    setOpen('')
    let text = 'Worked'
    if (outcome === 'Failed') text = 'Failed'
    tell({ text, slip, index, attempt })
  }

  function details(slip: PrintQueueEntry, project: Project, file: Item) {
    const index = entries.findIndex((entry) => entry.id === slip.id)
    const isPrinting = slip.state === 'printing'
    return (
      <Sheet title={project.title} close={() => setOpen('')}>
        <p className="sheet-subject">
          {printName(file)} · <FilamentName filament={slip.filament} /> · {slip.quantity}×
        </p>
        {slip.note && <p className="slip-note">{slip.note}</p>}
        {project.needsMeasure && (
          <p className="slip-warning">
            <Icon name="measure" />
            Not measured yet
          </p>
        )}
        {!file.body && file.pc && <p>On the PC · {file.pc}</p>}
        <div className="action-tiles">
          {file.body && (
            <button aria-label="Download file" onClick={() => download(file.name, file.body)}>
              <Icon name="download" />
              File
            </button>
          )}
          {!isModel(file) && (
            <a className="tile" href={file.source} target="_blank" rel="noreferrer">
              <Icon name="link" />
              Open link
            </a>
          )}
          {isViewableModel(file) && (
            <button
              aria-label="View in 3D"
              onClick={() => {
                // The viewer opens over the page, so the slip steps out of its way.
                setOpen('')
                viewModel(file)
              }}
            >
              <Icon name="projects" />
              3D
            </button>
          )}
          <button aria-label="Open project" onClick={() => go(project.id)}>
            <Icon name="back" />
            Project
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        {!isPrinting && (
          <>
            {startButtons(slip)}
            <div className="action-tiles">
              <button disabled={index <= printing} onClick={() => move(slip.id, index - 1)}>
                <Icon name="up" />
                Up
              </button>
              <button
                disabled={index === entries.length - 1}
                onClick={() => move(slip.id, index + 1)}
              >
                <Icon name="down" />
                Down
              </button>
              <button
                onClick={() =>
                  void change(() => removeSlip(d, slip.id)).then((saved) => {
                    if (!saved) return
                    setOpen('')
                    tell({ text: 'Removed', slip, index })
                  })
                }
              >
                <Icon name="remove" />
                Remove
              </button>
            </div>
            <details>
              <summary>Change slip</summary>
              <SlipForm
                data={d}
                project={project}
                slip={slip}
                label="Save slip"
                submit={async (next, values) => {
                  editSlip(next, slip.id, values)
                  await save(next)
                  setOpen('')
                }}
              />
            </details>
          </>
        )}
        {isPrinting && (
          <form
            onSubmit={(event) => {
              event.preventDefault()
              const button = (event.nativeEvent as SubmitEvent).submitter
              let outcome: 'Successful' | 'Failed' = 'Failed'
              if (button?.getAttribute('value') === 'Successful') outcome = 'Successful'
              void finish(slip, outcome, new FormData(event.currentTarget))
            }}
          >
            <h3>How did it turn out?</h3>
            <div className="outcomes">
              <button className="worked" value="Successful">
                <Icon name="star" />
                Worked
              </button>
              <button className="failed" value="Failed">
                <Icon name="failed" />
                Failed
              </button>
            </div>
            <label className="tile photo-tile" data-state="empty">
              <Icon name="photo" />
              {photoName || 'Photo'}
              <input
                type="file"
                name="photo"
                accept="image/*"
                aria-label="Photo"
                onChange={(event) => setPhotoName(event.target.files?.[0]?.name || '')}
              />
            </label>
            <label>
              Note
              <textarea name="notes" placeholder="Optional" />
            </label>
            <button
              type="button"
              className="quiet"
              onClick={() =>
                void change(() => setSlipState(d, slip.id, 'waiting')).then((saved) => {
                  if (saved) setOpen('')
                })
              }
            >
              <Icon name="undo" />
              Not printing yet
            </button>
          </form>
        )}
      </Sheet>
    )
  }

  function row(slip: PrintQueueEntry, index: number) {
    const project = d.projects.find((p) => p.id === slip.project)
    const file = d.items.find((i) => i.id === slip.revision)
    if (!project || !file) return null
    const isPrinting = slip.state === 'printing'
    const printer = printers(d).find((one) => one.id === slip.printer)
    const lifted = dragging === slip.id
    return (
      <li
        key={slip.id}
        className="slip"
        data-printing={isPrinting}
        data-lifted={lifted}
        data-moving={!!dragging && !lifted}
        style={{ transform: 'translateY(' + shift(index, rowGap) + 'px)' }}
      >
        {!isPrinting && (
          <button
            className="slip-handle"
            aria-label={'Move ' + project.title + '. Drag, or use the arrow keys.'}
            onPointerDown={(event) => begin(event, slip.id, index)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowUp' && index > printing) {
                event.preventDefault()
                move(slip.id, index - 1)
              }
              if (event.key === 'ArrowDown' && index < entries.length - 1) {
                event.preventDefault()
                move(slip.id, index + 1)
              }
            }}
          >
            <span className="slip-number">{index + 1}</span>
            <Icon name="drag" />
          </button>
        )}
        {isPrinting && (
          <span className="slip-handle">
            {printer && <PrinterShape shape={printer.shape} />}
            {!printer && <Icon name="start" />}
          </span>
        )}
        <button className="slip-open" onClick={() => show(slip.id)}>
          <span className="slip-art">
            {file.thumb && <img src={file.thumb} alt="" draggable={false} />}
            {!file.thumb && isModel(file) && <Icon name="projects" />}
            {!file.thumb && !isModel(file) && <Icon name="link" />}
            <b className="slip-copies">{slip.quantity}×</b>
          </span>
          <span className="slip-copy">
            <strong>{project.title}</strong>
            <small>
              {isPrinting && !printer && 'Printing · '}
              {isPrinting && printer && printer.name + ' · '}
              {printName(file)}
            </small>
            <small>
              <FilamentName filament={slip.filament} />
              {needsSwap(slip) && (
                <span className="slip-flag">
                  <Icon name="filament" />
                  Load
                </span>
              )}
              {project.needsMeasure && (
                <span className="slip-flag">
                  <Icon name="measure" />
                  Measure
                </span>
              )}
            </small>
          </span>
        </button>
        {!isPrinting && index > printing && (
          <button
            className="icon-button"
            aria-label={'Move ' + project.title + ' to the top'}
            title="To the top"
            onClick={() => move(slip.id, 0)}
          >
            <Icon name="top" />
          </button>
        )}
      </li>
    )
  }

  const current = entries.find((entry) => entry.id === open)
  const currentProject = d.projects.find((p) => p.id === current?.project)
  const currentFile = d.items.find((i) => i.id === current?.revision)

  return (
    <>
      {error && !open && <p role="alert">{error}</p>}
      {!entries.length && (
        <section className="empty-workbench">
          <Icon name="queue" />
          <h2>Nothing to print</h2>
          <button className="primary" onClick={() => go('Projects')}>
            <Icon name="projects" />
            Pick a project
          </button>
        </section>
      )}
      <ol className="print-list">{entries.map(row)}</ol>
      {current && currentProject && currentFile && details(current, currentProject, currentFile)}
      <div role="status">
        {notice && (
          <div className="notice" data-outcome={notice.text}>
            <span>
              {notice.text === 'Worked' && <Icon name="star" />}
              {notice.text === 'Failed' && <Icon name="failed" />}
              {notice.text === 'Removed' && <Icon name="remove" />}
              {notice.text === 'Worked' && 'It worked!'}
              {notice.text === 'Failed' && 'No luck'}
              {notice.text === 'Removed' && 'Removed'}
            </span>
            {notice.text === 'Failed' && (
              <button
                onClick={() => {
                  tell(undefined)
                  void change(() => printAgain(d, notice.slip))
                }}
              >
                Print again
              </button>
            )}
            <button
              onClick={() => {
                tell(undefined)
                void change(() => restoreSlip(d, notice.slip, notice.index, notice.attempt))
              }}
            >
              <Icon name="undo" />
              Undo
            </button>
            <button className="icon-button" aria-label="Dismiss" onClick={() => tell(undefined)}>
              <Icon name="failed" />
            </button>
          </div>
        )}
      </div>
    </>
  )
}
