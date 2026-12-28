import fs from 'node:fs'
import path from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { hash } from './geometry.mjs'
import { hookVariant } from '../app/samples.ts'

export function exampleProject() {
  const id = crypto.randomUUID()
  const project = crypto.randomUUID()
  const revision = crypto.randomUUID()
  const snapshot = {
    id,
    sample: true,
    projects: [
      {
        id: project,
        title: 'Headrest hat hook',
        goal: 'Keep the hat off the seat.',
        next: 'Measure the post',
        parts: [
          { id: crypto.randomUUID(), name: 'Hook', chosen: revision, reason: 'Shorter drop' },
        ],
      },
    ],
    items: [
      {
        id: revision,
        name: '001.stl',
        kind: 'stl',
        hash: hash(hookVariant(15, false)),
        links: [project],
        pc: '',
      },
    ],
  }
  return { id, project, revision, snapshot }
}

export function testClient(server, origin) {
  const address = 'http://127.0.0.1:' + server.address().port
  let cookie = ''
  async function post(route, value = {}) {
    const response = await fetch(address + '/chat/' + route, {
      method: 'POST',
      headers: { Origin: origin || address, Cookie: cookie },
      body: JSON.stringify(value),
    })
    const issued = response.headers.get('set-cookie')
    if (issued) cookie = issued.split(';')[0]
    if (response.ok) return response.json()
    const error = Error(await response.text())
    error.status = response.status
    throw error
  }

  async function owner(folder, fixture) {
    await post('owner', {
      key: fs.readFileSync(path.join(folder, 'chat-owner-key'), 'utf8'),
      label: 'Test PC',
      library: fixture.id,
    })
    await post('share', fixture.snapshot)
  }

  async function finished(conversation, maxMs = 4500) {
    const limit = Date.now() + maxMs
    while (Date.now() < limit) {
      const data = await post('history', { conversation })
      const turn = data.turns.at(-1)
      if (turn && turn.status !== 'queued' && turn.status !== 'working') return turn
      await delay(80)
    }
    assert.fail('Provider did not finish within the test window')
  }

  return { post, owner, finished, address, cookie: () => cookie }
}
