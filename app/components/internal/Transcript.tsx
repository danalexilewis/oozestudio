import { newId } from '../../id.ts'
import { useEffect, useRef, useState } from 'react'
import {
  chatRequest,
  ChatRequestError,
  getChatValue,
  setChatValue,
  watchChat,
} from '../../client.ts'
import type { Candidate, Conversation, PendingMessage } from '../../models/chat.model.ts'

export function Transcript({
  initial,
  result,
  revoked,
  preview,
}: {
  initial: Conversation
  result: (value: Candidate, use: boolean, reason?: string) => Promise<void>
  revoked: () => void
  preview: (candidate: Candidate) => void
}) {
  const [conversation, set] = useState(initial)
  const [draft, type] = useState(() => getChatValue<string>('draft-' + initial.id) || '')
  const [pending, queue] = useState(() => getChatValue<PendingMessage>('pending-' + initial.id))
  const [status, report] = useState('')
  const [connected, setConnected] = useState(true)
  const [busy, wait] = useState(false)
  const [dismissed, dismiss] = useState<string[]>([])
  const [reason, setReason] = useState('')
  const [review, select] = useState<Candidate>()
  const sending = useRef(false)
  const history = useRef<HTMLOListElement>(null)
  const followLatest = useRef(true)
  useEffect(() => {
    const list = history.current
    if (list && followLatest.current) list.scrollTop = list.scrollHeight
  }, [conversation.version])
  const last = conversation.turns.at(-1)
  const running = last?.status === 'working' || last?.status === 'queued'
  const showResult = result

  function receive(value: Conversation) {
    setConnected(true)
    set((current) => {
      if (value.version >= current.version) return value
      return current
    })
    const outbox = getChatValue<PendingMessage>('pending-' + initial.id)
    if (outbox && value.turns.some((turn) => turn.id === outbox.id)) clear(outbox)
  }

  function clear(message: PendingMessage) {
    const stored = getChatValue<PendingMessage>('pending-' + initial.id)
    if (stored?.id !== message.id) return
    setChatValue('pending-' + initial.id, undefined)
    queue(undefined)
    report('')
  }

  async function send(message: PendingMessage) {
    if (sending.current) return
    sending.current = true
    wait(true)
    try {
      const reply = await chatRequest<Conversation>('send', {
        conversation: initial.id,
        message: message.id,
        text: message.text,
      })
      receive(reply)
      clear(message)
    } catch (error) {
      if (error instanceof ChatRequestError && error.status === 401) {
        revoked()
        return
      }
      if (error instanceof ChatRequestError) report(error.message)
      else report('Checking whether it arrived. Your message is saved on this device.')
    } finally {
      sending.current = false
      wait(false)
    }
  }

  useEffect(() => watchChat(initial.id, receive, revoked, () => setConnected(false)), [initial.id])
  useEffect(() => {
    if (!pending) return
    const message = pending
    function retry() {
      if (
        navigator.onLine &&
        getChatValue<PendingMessage>('pending-' + initial.id)?.id === message.id
      )
        void send(message)
    }
    const timer = setInterval(retry, 12000)
    window.addEventListener('online', retry)
    retry()
    return () => {
      clearInterval(timer)
      window.removeEventListener('online', retry)
    }
  }, [pending?.id])

  function saveDraft(text: string) {
    type(text)
    setChatValue('draft-' + initial.id, text)
  }

  const [notice, announce] = useState('')
  useEffect(() => {
    if (running) announce('Working on the PC')
    else if (last?.status === 'done') announce('Reply ready')
    else if (last?.error) announce(last.error)
  }, [running, last?.status])

  async function downloadResult(candidate: Candidate) {
    try {
      await showResult(candidate, false)
    } catch (error) {
      report(String(error))
    }
  }

  return (
    <div className="chat-thread">
      {conversation.nativeSession && !running && (
        <details>
          <summary>PC session details</summary>
          <p>
            To open this session in the provider terminal on the PC, use its resume command.
            Continue on one surface at a time.
          </p>
          <code>
            {conversation.provider === 'codex' && 'codex resume '}
            {conversation.provider === 'claude' && 'claude --resume '}
            {conversation.nativeSession}
          </code>
        </details>
      )}
      <ol
        className="chat-history"
        aria-label="Conversation history"
        ref={history}
        tabIndex={0}
        onScroll={(event) => {
          const list = event.currentTarget
          followLatest.current = list.scrollHeight - list.clientHeight - list.scrollTop < 72
        }}
      >
        {conversation.turns.map((turn) => (
          <li key={turn.id}>
            <article className="chat-message from-user">
              <small>You</small>
              <p>{turn.text}</p>
            </article>
            {(turn.reply || turn.error) && (
              <article className="chat-message">
                <small>
                  {conversation.provider === 'claude' && 'Claude'}
                  {conversation.provider === 'codex' && 'Codex'}
                </small>
                {turn.reply && <p>{turn.reply}</p>}
                {turn.error && <p>{turn.error}</p>}
              </article>
            )}
            {turn.results.map((candidate) => (
              <article className="chat-candidate" key={candidate.id}>
                <img src={candidate.thumb} alt={candidate.name + ' model preview'} />
                <div>
                  <small>
                    {candidate.provider === 'claude' && 'Claude'}
                    {candidate.provider === 'codex' && 'Codex'} · Unsliced candidate
                  </small>
                  <h3>{candidate.name}</h3>
                  <p>
                    {candidate.fromOpening} mm → {candidate.opening} mm opening
                  </p>
                  <small>Source · {candidate.sourceName}</small>
                  <button className="model-action" onClick={() => preview(candidate)}>
                    View in 3D
                  </button>
                  <button onClick={() => void downloadResult(candidate)}>Download model</button>
                  {!dismissed.includes(candidate.id) && review?.id !== candidate.id && (
                    <button
                      onClick={() => {
                        select(candidate)
                        setReason('')
                      }}
                    >
                      Review candidate
                    </button>
                  )}
                  {review?.id === candidate.id && (
                    <>
                      <label>
                        Why choose this version?
                        <input value={reason} onChange={(e) => setReason(e.target.value)} />
                      </label>
                      <button
                        className="primary"
                        disabled={!reason.trim()}
                        onClick={async () => {
                          try {
                            await result(candidate, true, reason.trim())
                            dismiss([...dismissed, candidate.id])
                            select(undefined)
                            announce('Candidate saved')
                          } catch (error) {
                            report(String(error))
                          }
                        }}
                      >
                        Use this version
                      </button>
                      <button onClick={() => select(undefined)}>Keep current</button>
                    </>
                  )}
                </div>
              </article>
            ))}
          </li>
        ))}
      </ol>
      <div className="chat-composer">
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (!draft.trim() || pending) return
            const message = { id: newId(), text: draft.trim() }
            setChatValue('pending-' + initial.id, message)
            queue(message)
            saveDraft('')
            if (!navigator.onLine) report('Saved on this device · Waiting for PC')
          }}
        >
          <label htmlFor="chat-message">Message</label>
          <textarea
            id="chat-message"
            value={draft}
            onChange={(e) => saveDraft(e.target.value)}
            maxLength={8000}
            rows={3}
            placeholder="Make the hook opening 16 mm…"
          />
          <div className="chat-actions">
            <button className="primary" disabled={!!pending || !draft.trim()}>
              Send
            </button>
            {running && last && (
              <button
                type="button"
                onClick={() => {
                  chatRequest('stop', { conversation: initial.id, message: last.id }).catch((e) =>
                    report(String(e)),
                  )
                }}
              >
                Stop reply
              </button>
            )}
          </div>
        </form>
        {!connected && <small>Waiting for PC · Drafts are saved on this device</small>}
        <small role="status">{status || notice}</small>
        {pending && (
          <div className="pending-message">
            <p>{pending.text}</p>
            <button disabled={busy} onClick={() => void send(pending)}>
              Check delivery
            </button>
            <button
              disabled={busy}
              onClick={() => {
                setChatValue('pending-' + initial.id, undefined)
                queue(undefined)
                report(
                  'Automatic retry stopped. Check the chat for any message the PC already received.',
                )
              }}
            >
              Stop retrying
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
