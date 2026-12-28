import { getChatModel } from '../client.ts'
import type { PreviewTarget } from '../models/preview.model.ts'
import { useEffect, useState } from 'react'
import {
  chatRequest,
  ChatRequestError,
  clearPairingCode,
  download,
  getChatValue,
  pairingCode,
  setChatValue,
  shareableLibrary,
} from '../client.ts'
import type { Candidate, ChatHome, ConnectedDevice, Conversation } from '../models/chat.model.ts'
import type { Library } from '../models/libraries.model.ts'
import { choose, item } from '../domains/workshop.domain.ts'
import { Transcript } from './internal/Transcript.tsx'

export function Chat({
  data,
  preferredProject,
  save,
  viewModel,
}: {
  data: Library
  preferredProject: string
  save: (value: Library) => Promise<void>
  viewModel: (target: PreviewTarget) => void
}) {
  const [home, setHome] = useState<ChatHome>()
  const [active, open] = useState<Conversation>()
  const [selected, select] = useState(preferredProject)
  const [provider, selectProvider] = useState('')
  const [code, enterCode] = useState(pairingCode)
  const [link, showLink] = useState('')
  const [devices, list] = useState<ConnectedDevice[]>([])
  const [error, report] = useState('')
  const [working, wait] = useState(false)

  async function load() {
    try {
      const value = await chatRequest<ChatHome>('home')
      setHome(value)
      select(
        (current) =>
          value.projects.find((p) => p.id === current)?.id || value.projects[0]?.id || '',
      )
      selectProvider(
        (current) =>
          current || value.providers.find((p) => p.available)?.id || value.providers[0]?.id || '',
      )
      return value
    } catch (e) {
      if (e instanceof ChatRequestError && e.status === 401) setHome(undefined)
      else throw e
    }
  }

  useEffect(() => {
    if (code) clearPairingCode()
    void load()
      .then(async (value) => {
        if (!value) return
        const last = getChatValue<string>('open-' + value.device.library)
        const match = value.conversations.find(
          (c) => c.id === last && (!preferredProject || c.project === preferredProject),
        )
        if (match) open(await chatRequest<Conversation>('history', { conversation: match.id }))
      })
      .catch((e) => report(String(e)))
  }, [])

  async function action(fn: () => Promise<void>) {
    wait(true)
    report('')
    try {
      await fn()
    } catch (e) {
      report(String(e))
    } finally {
      wait(false)
    }
  }

  async function share() {
    await chatRequest('share', shareableLibrary(data))
    await load()
  }

  function revoke() {
    setHome(undefined)
    open(undefined)
    report('This device is signed out. Pair it again on the PC.')
  }

  async function result(candidate: Candidate, use: boolean, reason?: string) {
    const available = await chatRequest<Candidate & { body: string }>('result', {
      result: candidate.id,
    })
    if (!use) {
      download(available.name, available.body)
      return
    }
    if (candidate.sample !== data.sample)
      throw Error('Switch to the matching personal or sample workspace.')
    const next = structuredClone(data)
    const exact = next.projects.find((p) => p.id === candidate.project)
    const original = next.items.find(
      (i) => i.id === candidate.source && i.hash === candidate.sourceHash,
    )
    // A paired phone can open the same example with different local IDs.
    // Only a matching fixture, chosen in that sample workspace, can map by hash.
    const sampleSource = next.items.find(
      (i) => candidate.sample && next.sample && i.hash === candidate.sourceHash,
    )
    const source = original || sampleSource
    const p = exact || next.projects.find((p) => sampleSource?.links.includes(p.id))
    let part = p?.parts.find(
      (a) => next.items.find((i) => i.id === a.chosen)?.model === source?.model,
    )
    if (!part && p?.parts.length === 1) part = p.parts[0]
    if (!source || !p || !source.links.includes(p.id) || !part || !reason)
      throw Error(
        'Open the project with the original chosen revision first. You can still download this file.',
      )
    let file = next.items.find((i) => i.id === candidate.id)
    if (!file) {
      file = item(candidate.name, 'stl', p.id)
      file.id = candidate.id
      file.model = source.model
      file.hash = available.hash
      file.body = available.body
      file.thumb = available.thumb
      next.items.push(file)
    }
    choose(p, part, file, reason)
    await save(next)
  }

  if (!home)
    return (
      <section className="chat panel">
        <h2>Connect to your PC</h2>
        <p>Open Chat on the PC to share your library and create a phone pairing link.</p>
        {code && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const name = String(new FormData(e.currentTarget).get('label'))
              void action(async () => {
                await chatRequest('pair', { code, label: name })
                enterCode('')
                clearPairingCode()
                await load()
              })
            }}
          >
            <label>
              Device name
              <input name="label" required defaultValue="My phone" maxLength={80} />
            </label>
            <button className="primary" disabled={working}>
              Pair this device
            </button>
          </form>
        )}
        {!code && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const form = new FormData(e.currentTarget)
              void action(async () => {
                await chatRequest('owner', {
                  key: form.get('key'),
                  label: 'Workshop PC',
                  library: data.id,
                })
                await share()
              })
            }}
          >
            <label>
              PC owner key
              <input name="key" type="password" autoComplete="off" required />
            </label>
            <button className="primary" disabled={working}>
              Connect this workspace
            </button>
          </form>
        )}
        {error && <p role="alert">{error}</p>}
      </section>
    )

  const alternative = home.providers.find((p) => p.id !== active?.provider && p.available)
  const ready = home.providers.some((p) => p.id === provider && p.available)
  const current = home.providers.find((p) => p.id === active?.provider)
  function display(conversation: Conversation) {
    setChatValue('open-' + conversation.library, conversation.id)
    open(conversation)
  }

  async function newChat(project: string, vendor: string, previous?: string) {
    display(await chatRequest<Conversation>('new', { project, provider: vendor, previous }))
    await load()
  }

  return (
    <section className="chat">
      <div className="chat-header">
        <div>
          <small>
            {home.sample && 'Example workspace · '}
            {home.device.label}
          </small>
          {active && <h2>{active.title}</h2>}
        </div>
        <button
          onClick={() =>
            void action(async () => {
              await chatRequest('revoke', { device: home.device.id })
              revoke()
            })
          }
        >
          Disconnect
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {active && (
        <>
          <div className="chat-actions">
            <button
              onClick={() => {
                open(undefined)
                setChatValue('open-' + home.device.library, undefined)
                void action(async () => {
                  await load()
                })
              }}
            >
              All chats
            </button>
            <small>{current?.label}</small>
            {alternative && (
              <button
                onClick={() =>
                  void action(() => newChat(active.project, alternative.id, active.id))
                }
              >
                New chat with {alternative.label}
              </button>
            )}
          </div>
          <Transcript
            key={active.id}
            initial={active}
            result={result}
            revoked={revoke}
            preview={(candidate) =>
              viewModel({
                name: candidate.name,
                kind: 'stl',
                thumb: candidate.thumb,
                load: () => getChatModel(candidate.id),
              })
            }
          />
        </>
      )}
      {!active && (
        <>
          <form
            className="chat-start"
            onSubmit={(e) => {
              e.preventDefault()
              void action(() => newChat(selected, provider))
            }}
          >
            <label htmlFor="chat-project">Project</label>
            <select id="chat-project" value={selected} onChange={(e) => select(e.target.value)}>
              {!home.projects.length && <option value="">Share a project from the PC</option>}
              {home.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
            <label htmlFor="chat-provider">Assistant</label>
            <select
              id="chat-provider"
              value={provider}
              onChange={(e) => selectProvider(e.target.value)}
            >
              {home.providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                  {!p.available && ' · PC install needed'}
                </option>
              ))}
            </select>
            <button className="primary" disabled={working || !selected || !ready}>
              Open chat
            </button>
          </form>
          {!!home.conversations.length && (
            <div className="chat-recent">
              <h2>Recent chats</h2>
              {home.conversations.map((c) => (
                <button
                  key={c.id}
                  onClick={() =>
                    void action(async () => {
                      display(await chatRequest<Conversation>('history', { conversation: c.id }))
                    })
                  }
                >
                  {c.title} · {home.providers.find((p) => p.id === c.provider)?.label}
                </button>
              ))}
            </div>
          )}
          {home.device.owner && (
            <details className="chat-pairing">
              <summary>Connected devices</summary>
              <button
                disabled={working || home.device.library !== data.id}
                onClick={() => void action(share)}
              >
                Share current workspace
              </button>
              <button
                disabled={working}
                onClick={() =>
                  void action(async () => {
                    const grant = await chatRequest<{ url: string }>('link')
                    showLink(grant.url)
                  })
                }
              >
                Create phone pairing link
              </button>
              {link && (
                <div>
                  <label>
                    One-time pairing link
                    <input readOnly value={link} />
                  </label>
                  <button
                    onClick={() => void action(async () => navigator.clipboard.writeText(link))}
                  >
                    Copy pairing link
                  </button>
                  <small>Opens on a phone on the same tailnet. Expires after five minutes.</small>
                </div>
              )}
              <button onClick={() => void action(async () => list(await chatRequest('devices')))}>
                Paired devices
              </button>
              {devices
                .filter((d) => d.id !== home.device.id)
                .map((d) => (
                  <div key={d.id} className="chat-actions">
                    <span>{d.label}</span>
                    <button
                      onClick={() =>
                        void action(async () => {
                          await chatRequest('revoke', { device: d.id })
                          list(await chatRequest('devices'))
                        })
                      }
                    >
                      Revoke {d.label}
                    </button>
                  </div>
                ))}
            </details>
          )}
        </>
      )}
    </section>
  )
}
