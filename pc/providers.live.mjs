// Explicit live verification using already configured provider accounts and only sample data.
import os from 'node:os'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { start } from './server.mjs'
import { exampleProject, testClient } from './chat-fixture.mjs'

for (const provider of ['codex', 'claude']) {
  test(
    provider + ' reads a fixture and prepares a measured hook through MCP',
    { timeout: 180000 },
    async (t) => {
      const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'print-native-'))
      const server = await start(folder, null, 0)
      t.after(() => {
        server.close()
        fs.rmSync(folder, { recursive: true, force: true })
      })
      const fixture = exampleProject()
      const client = testClient(server)
      await client.owner(folder, fixture)
      const phone = testClient(server)
      const grant = await client.post('link')
      const code = new URLSearchParams(new URL(grant.url).hash.slice(1)).get('pair')
      await phone.post('pair', { code, label: 'Fixture phone' })
      const first = await phone.post('new', { project: fixture.project, provider })
      const message = crypto.randomUUID()
      await phone.post('send', {
        conversation: first.id,
        message,
        text: 'Read this sample project with read_project. Then use prepare_hook_variant on its shown original hook to create a draft opening of exactly 16 mm. Report the measured opening.',
      })
      const turn = await client.finished(first.id, 85000)
      assert.equal(turn.status, 'done', turn.error)
      assert.ok(
        turn.results.some((r) => r.opening === 16),
        turn.reply,
      )
      const native = (await client.post('history', { conversation: first.id })).nativeSession
      assert.ok(native)
      assert.equal(
        (await phone.post('history', { conversation: first.id })).nativeSession,
        undefined,
      )
      await client.post('send', {
        conversation: first.id,
        message: crypto.randomUUID(),
        text: 'Make another candidate from the same original hook opening, now 17 mm. Use the prepare_hook_variant tool again.',
      })
      const followup = await phone.finished(first.id, 85000)
      assert.equal((await client.post('history', { conversation: first.id })).nativeSession, native)
      assert.equal(followup.status, 'done', followup.error)
      assert.ok(
        followup.results.some((r) => r.opening === 17),
        followup.reply,
      )
    },
  )
}
