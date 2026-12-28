import type { PreviewTarget } from '../models/preview.model.ts'
import { lazy, Suspense, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'

const ModelStage = lazy(async () => ({
  default: (await import('./internal/ModelStage.tsx')).ModelStage,
}))

export function ModelViewer({
  target,
  close,
  fullPage,
  bedVolume,
}: {
  target: PreviewTarget
  close: () => void
  fullPage: boolean
  bedVolume: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const back = useRef<HTMLButtonElement>(null)
  const heading = useId()
  const [body, setBody] = useState(target.body)
  const [busy, wait] = useState(false)
  const [error, report] = useState('')
  const visible = !!body || !!target.points?.length
  const active = useRef(true)

  function dismiss() {
    dialog.current?.close()
    close()
  }

  async function load() {
    if (!target.load) return
    wait(true)
    report('')
    try {
      const file = await target.load()
      if (active.current) setBody(file)
    } catch (reason) {
      if (active.current && reason instanceof TypeError)
        report('The PC could not be reached. Check its connection and try again.')
      else if (active.current && reason instanceof Error) report(reason.message)
    } finally {
      if (active.current) wait(false)
    }
  }

  useEffect(() => {
    active.current = true
    if (!visible && target.load) void load()
    return () => {
      active.current = false
    }
  }, [])

  useLayoutEffect(() => {
    if (fullPage) {
      window.scrollTo(0, 0)
      back.current?.focus({ preventScroll: true })
      function escape(event: KeyboardEvent) {
        if (event.key === 'Escape') close()
      }
      window.addEventListener('keydown', escape)
      return () => window.removeEventListener('keydown', escape)
    }
    const box = dialog.current
    box?.showModal()
    return () => box?.close()
  }, [fullPage])

  const title = (
    <div className="model-heading">
      {fullPage && (
        <button type="button" ref={back} onClick={dismiss}>
          ← Back
        </button>
      )}
      <div>
        <small>Model viewer</small>
        {fullPage && <h1 id={heading}>{target.name}</h1>}
        {!fullPage && <h2 id={heading}>{target.name}</h2>}
      </div>
      {!fullPage && (
        <button type="button" onClick={dismiss} autoFocus>
          Close
        </button>
      )}
    </div>
  )
  const content = (
    <>
      {visible && (
        <Suspense
          fallback={
            <div className="model-stage loading-model">
              <p role="status">Opening model…</p>
            </div>
          }
        >
          <ModelStage
            name={target.name}
            kind={target.kind}
            body={body}
            points={target.points}
            bedVolume={bedVolume}
          />
        </Suspense>
      )}
      {visible && !body && target.load && (
        <div className="model-full">
          <button disabled={busy} onClick={() => void load()}>
            Load full model from PC
          </button>
          {busy && <span role="status">Loading full model…</span>}
          {error && <p role="alert">{error}</p>}
        </div>
      )}
      {!visible && (
        <div className="model-unavailable">
          {target.thumb && <img src={target.thumb} alt="Model thumbnail" />}
          {busy && <p role="status">Getting the model from the PC…</p>}
          {error && <p role="alert">{error}</p>}
          {!busy && !error && <p>This revision has no model file on this device.</p>}
          {!busy && target.load && <button onClick={() => void load()}>Load model from PC</button>}
        </div>
      )}
    </>
  )

  if (fullPage)
    return (
      <section className="model-page" aria-labelledby={heading}>
        {title}
        {content}
      </section>
    )
  return (
    <dialog
      className="model-dialog"
      ref={dialog}
      aria-labelledby={heading}
      onCancel={(event) => {
        event.preventDefault()
        dismiss()
      }}
    >
      {title}
      {content}
    </dialog>
  )
}
