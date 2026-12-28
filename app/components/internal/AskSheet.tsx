import { useState } from 'react'
import { Sheet } from './Sheet.tsx'

// Asks for one line or note. The browser's own prompt() box doesn't exist in the desktop app.
export function AskSheet({
  title,
  label,
  button,
  value = '',
  range,
  optional = false,
  close,
  answer,
}: {
  title: string
  label: string
  button: string
  value?: string
  range?: { min: number; max: number }
  optional?: boolean
  close: () => void
  answer: (value: string) => void | Promise<void>
}) {
  const [error, report] = useState('')
  let type = 'text'
  if (range) type = 'number'
  let pattern: string | undefined
  if (!range && !optional) pattern = '.*\\S.*'
  async function submit(form: HTMLFormElement) {
    try {
      await answer(String(new FormData(form).get('answer')).trim())
      close()
    } catch (reason) {
      report(String(reason))
    }
  }
  return (
    <Sheet title={title} close={close}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void submit(event.currentTarget)
        }}
      >
        <label>
          {label}
          <input
            name="answer"
            type={type}
            step="any"
            {...range}
            defaultValue={value}
            required={!optional}
            pattern={pattern}
            autoFocus
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary">{button}</button>
      </form>
    </Sheet>
  )
}
