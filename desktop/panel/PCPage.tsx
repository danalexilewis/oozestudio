import { useState } from 'react'
import qrcode from 'qrcode-generator'
import type { PanelState } from '../bridge.ts'
import { Blob } from './Blob.tsx'
import { computerName, serverWords } from './words.ts'

function phoneCode(address: string) {
  const code = qrcode(0, 'M')
  code.addData(address)
  code.make()
  return code.createDataURL(4, 8)
}

function updateWords({ update, version }: PanelState) {
  if (update.status === 'available') return 'Version ' + update.version + ' is ready to download.'
  if (update.status === 'current') return 'This is the newest version.'
  if (update.status === 'checking') return 'Checking…'
  if (update.status === 'failed') return 'Couldn’t check. Look at your connection and try again.'
  return 'You have version ' + version + '.'
}

export function PCPage({ state }: { state: PanelState }) {
  const [error, report] = useState('')
  const [copied, announce] = useState('')
  async function run(command: string, value?: unknown) {
    report('')
    announce('')
    try {
      await window.oozestudio.run(command, value)
      if (command === 'pairingKey') announce('Pairing key copied.')
      if (command === 'chatKey') announce('Chat key copied.')
      if (command === 'phone') announce('Phone address saved.')
    } catch (reason) {
      if (reason instanceof Error) report(reason.message)
    }
  }
  const { status, message } = state.server
  const words = serverWords(status)
  const waiting = status === 'starting' || status === 'stopping'
  const running = status === 'running'
  return (
    <div className="pc-page">
      <section className="board" data-status={status}>
        <Blob status={status} />
        <div>
          <h1>{words.title}</h1>
          <p>{message || words.note}</p>
          <div className="board-actions">
            {!running && (
              <button className="primary" disabled={waiting} onClick={() => run('start')}>
                Start server
              </button>
            )}
            {running && <button onClick={() => run('stop')}>Stop server</button>}
            {running && <button onClick={() => run('restart')}>Restart</button>}
            {running && <button onClick={() => run('browser')}>Open in browser</button>}
          </div>
        </div>
      </section>
      {error && <p role="alert">{error}</p>}
      <section className="settings-panel phone-panel">
        <div>
          <h2>Your phone</h2>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              void run('phone', new FormData(event.currentTarget).get('phone'))
            }}
          >
            <label>
              Private address, from Tailscale Serve
              <input
                key={state.phone}
                name="phone"
                defaultValue={state.phone}
                placeholder="https://your-pc.your-tailnet.ts.net"
                spellCheck={false}
              />
            </label>
            <button>Save address</button>
          </form>
          <p>Paste these keys when Oozestudio asks. Keep them to yourself.</p>
          <div className="board-actions">
            <button onClick={() => run('pairingKey')}>Copy pairing key</button>
            <button onClick={() => run('chatKey')}>Copy chat key</button>
          </div>
          <p role="status">{copied}</p>
        </div>
        {state.phone && (
          <figure>
            <img src={phoneCode(state.phone)} alt={'QR code for ' + state.phone} />
            <figcaption>Scan with your phone</figcaption>
          </figure>
        )}
      </section>
      <section className="settings-panel">
        <h2>Models folder</h2>
        <p className="path">{state.models || 'No folder chosen.'}</p>
        <div className="board-actions">
          <button onClick={() => run('chooseModels')}>Choose folder</button>
          {state.models && <button onClick={() => run('clearModels')}>Stop using it</button>}
        </div>
      </section>
      <section className="settings-panel">
        <h2>Starting and updates</h2>
        {state.canStartAtSignIn && (
          <label className="choice-control">
            <input
              type="checkbox"
              checked={state.startAtSignIn}
              onChange={(event) => run('startAtSignIn', event.target.checked)}
            />
            Start when I sign in to {computerName(state.platform).replace('This', 'this')}
          </label>
        )}
        <p role="status">{updateWords(state)}</p>
        <div className="board-actions">
          {state.update.status === 'available' && (
            <button className="primary" onClick={() => run('getUpdate')}>
              Get version {state.update.version}
            </button>
          )}
          <button
            disabled={state.update.status === 'checking'}
            onClick={() => run('checkForUpdate')}
          >
            Check for updates
          </button>
        </div>
      </section>
    </div>
  )
}
