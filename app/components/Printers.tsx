import { useState } from 'react'
import type { Filament, Library, Printer } from '../models/libraries.model.ts'
import {
  addPrinter,
  editPrinter,
  groupByFilament,
  loadFilament,
  loadedFilament,
  printers,
  printQueue,
  removePrinter,
  savedChanges,
  unloadFilament,
  updatePrintQueue,
} from '../domains/workshop.domain.ts'
import { FilamentName } from './internal/FilamentName.tsx'
import { FilamentPicker } from './internal/FilamentPicker.tsx'
import { Icon } from './internal/Icon.tsx'
import { PrinterForm } from './internal/PrinterForm.tsx'
import { PrinterShape } from './internal/PrinterShape.tsx'
import { Sheet } from './internal/Sheet.tsx'

function queueOrder(d: Library) {
  return printQueue(d)
    .map((slip) => slip.id)
    .join()
}

// The printers, and what is in them now, as the person tells it.
export function Printers({ d, save }: { d: Library; save: (next: Library) => Promise<void> }) {
  // Which sheet is open: 'new', 'filament' when there is no printer yet, or a printer's ID.
  const [open, setOpen] = useState('')
  const [choice, choose] = useState<Filament>({ material: 'PLA', colour: '' })
  const [error, report] = useState('')
  const [grouping, remember] = useState<{ before: string[]; after: string }>()
  const all = printers(d)
  const current = all.find((printer) => printer.id === open)
  const saving = savedChanges(d)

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

  function show(sheet: string) {
    report('')
    setOpen(sheet)
  }

  function undoGrouping(ids: string[]) {
    remember(undefined)
    void change(() => {
      const entries = [...printQueue(d)]
      entries.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
      updatePrintQueue(d, entries)
    })
  }

  function printerButton(printer: Printer) {
    const busy = printQueue(d).some((slip) => slip.printer === printer.id)
    return (
      <button
        key={printer.id}
        className="printer"
        data-printing={busy}
        onClick={() => show(printer.id)}
      >
        <PrinterShape shape={printer.shape} />
        <span>
          <strong>{printer.name}</strong>
          <small>
            {!printer.loaded.length && 'What’s loaded?'}
            {printer.loaded.map((filament) => (
              <FilamentName key={filament.material + filament.colour} filament={filament} />
            ))}
          </small>
        </span>
      </button>
    )
  }

  function filamentList(printer?: string) {
    return (
      <>
        <ul className="loaded-list">
          {loadedFilament(d, printer).map((filament) => (
            <li key={filament.material + filament.colour}>
              <FilamentName filament={filament} />
              <button
                className="icon-button"
                aria-label={'Remove ' + filament.colour + ' ' + filament.material}
                onClick={() => void change(() => unloadFilament(d, filament, printer))}
              >
                <Icon name="remove" />
              </button>
            </li>
          ))}
        </ul>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            void change(() => loadFilament(d, choice, printer))
          }}
        >
          <FilamentPicker value={choice} change={choose} />
          {error && <p role="alert">{error}</p>}
          <button className="primary wide">
            <Icon name="add" />
            Load
          </button>
        </form>
      </>
    )
  }

  return (
    <section className="loaded" aria-label="Printers">
      {!all.length && (
        <button className="loaded-open" onClick={() => show('filament')}>
          <Icon name="filament" />
          {!loadedFilament(d).length && 'What’s loaded?'}
          {loadedFilament(d).map((filament) => (
            <FilamentName key={filament.material + filament.colour} filament={filament} />
          ))}
        </button>
      )}
      {all.map(printerButton)}
      <button className="printer-add" aria-label="Add a printer" onClick={() => show('new')}>
        <Icon name="add" />
        {!all.length && 'Printer'}
      </button>
      {saving > 0 && (
        <button
          className="primary"
          onClick={() => {
            const before = printQueue(d).map((slip) => slip.id)
            void change(() => {
              groupByFilament(d)
              remember({ before, after: queueOrder(d) })
            })
          }}
        >
          <Icon name="queue" />
          {saving === 1 && 'Save 1 swap'}
          {saving > 1 && 'Save ' + saving + ' swaps'}
        </button>
      )}
      {/* Undo only makes sense until the queue changes again. */}
      {grouping?.after === queueOrder(d) && (
        <button onClick={() => undoGrouping(grouping.before)}>
          <Icon name="undo" />
          Undo grouping
        </button>
      )}
      {error && !open && <p role="alert">{error}</p>}
      {open === 'filament' && (
        <Sheet title="Loaded filament" close={() => setOpen('')}>
          {filamentList()}
        </Sheet>
      )}
      {open === 'new' && (
        <Sheet title="New printer" close={() => setOpen('')}>
          {error && <p role="alert">{error}</p>}
          <PrinterForm
            label="Add printer"
            submit={(name, shape) =>
              void change(() => addPrinter(d, name, shape)).then((saved) => {
                if (saved) setOpen('')
              })
            }
          />
        </Sheet>
      )}
      {current && (
        <Sheet title={current.name} close={() => setOpen('')}>
          {filamentList(current.id)}
          <details>
            <summary>Change printer</summary>
            <PrinterForm
              printer={current}
              label="Save printer"
              submit={(name, shape) =>
                void change(() => editPrinter(d, current.id, name, shape)).then((saved) => {
                  if (saved) setOpen('')
                })
              }
            />
            <button
              onClick={() => {
                if (!confirm('Remove ' + current.name + '? Your slips and history stay.')) return
                void change(() => removePrinter(d, current.id)).then((saved) => {
                  if (saved) setOpen('')
                })
              }}
            >
              <Icon name="remove" />
              Remove printer
            </button>
          </details>
        </Sheet>
      )}
    </section>
  )
}
