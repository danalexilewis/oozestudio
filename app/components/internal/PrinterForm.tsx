import { useState } from 'react'
import type { Printer } from '../../models/libraries.model.ts'
import { Icon } from './Icon.tsx'
import { PrinterShape, printerShapes } from './PrinterShape.tsx'

export function PrinterForm({
  printer,
  label,
  submit,
}: {
  printer?: Printer
  label: string
  submit: (name: string, shape: string) => void
}) {
  const [shape, choose] = useState(printer?.shape || 'box')
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        submit(String(new FormData(event.currentTarget).get('printer-name')), shape)
      }}
    >
      <label>
        Name
        <input name="printer-name" defaultValue={printer?.name} placeholder="Such as Big one" />
      </label>
      <fieldset className="shape-choices">
        <legend>Which looks like it?</legend>
        {Object.entries(printerShapes).map(([id, drawing]) => (
          <label key={id} className="shape-choice">
            <input
              type="radio"
              name="shape"
              value={id}
              checked={shape === id}
              onChange={() => choose(id)}
            />
            <PrinterShape shape={id} />
            {drawing.label}
          </label>
        ))}
      </fieldset>
      <button className="primary wide">
        <Icon name="check" />
        {label}
      </button>
    </form>
  )
}
