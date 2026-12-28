import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { chromium } from 'playwright'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { start } from './server.mjs'
import { measureOpening } from './hook-tool.mjs'
import { exampleProject, testClient } from './chat-fixture.mjs'

function fixtureProviders(calls) {
  function make(label) {
    return {
      label,
      available: () => true,
      async run(context) {
        const id = context.sessionId || crypto.randomUUID()
        context.session(id)
        calls.push({ label, id, text: context.text })
        const client = new Client({ name: 'fixture-agent', version: '1' })
        await client.connect(
          new StdioClientTransport({
            command: process.execPath,
            args: [fileURLToPath(new URL('./assistant.mjs', import.meta.url))],
            env: context.env,
          }),
        )
        try {
          const result = await client.callTool({ name: 'read_project', arguments: {} })
          assert.equal(result.isError, false)
          const project = JSON.parse(result.content[0].text)
          const source = project.items.find((i) => i.editableHook)
          const opening = Number(context.text.match(/(\d+) mm/)?.[1])
          const args = { revision: source.id, hash: source.hash, opening }
          const invalid = await client.callTool({
            name: 'prepare_hook_variant',
            arguments: { ...args, revision: crypto.randomUUID() },
          })
          assert.equal(invalid.isError, true)
          const output = await client.callTool({ name: 'prepare_hook_variant', arguments: args })
          assert.equal(output.isError, false)
          const duplicate = await client.callTool({ name: 'prepare_hook_variant', arguments: args })
          assert.equal(
            JSON.parse(duplicate.content[0].text).id,
            JSON.parse(output.content[0].text).id,
          )
          context.reply('Fixture response · measured ' + opening + ' mm.', id)
        } finally {
          await client.close()
        }
      },
    }
  }
  return { codex: make('Codex'), claude: make('Claude') }
}

test('device pairing, two provider sessions, deduplication, scoped MCP and restart', async (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'print-chat-'))
  const calls = []
  const providers = fixtureProviders(calls)
  let server = await start(folder, null, 0, { providers })
  t.after(() => {
    server.close()
    fs.rmSync(folder, { recursive: true, force: true })
  })
  const desk = testClient(server)
  const phone = testClient(server)
  const fixture = exampleProject()
  await desk.owner(folder, fixture)
  await assert.rejects(phone.post('home'), { status: 401 })
  await assert.rejects(testClient(server, 'https://outside.example').post('home'), { status: 403 })
  const { url } = await desk.post('link')
  const code = new URLSearchParams(new URL(url).hash.slice(1)).get('pair')
  await phone.post('pair', { code, label: 'Test phone' })
  await assert.rejects(testClient(server).post('pair', { code, label: 'Replay' }), { status: 410 })
  await assert.rejects(phone.post('link'), { status: 403 })
  await assert.rejects(phone.post('share', fixture.snapshot), { status: 403 })

  const codex = await phone.post('new', { project: fixture.project, provider: 'codex' })
  const message = { conversation: codex.id, message: crypto.randomUUID(), text: 'Make it 16 mm' }
  await phone.post('send', message)
  await desk.post('send', message)
  await assert.rejects(desk.post('send', { ...message, text: 'Different payload' }), {
    status: 409,
  })
  const first = await desk.finished(codex.id)
  assert.equal(first.status, 'done', first.error)
  assert.equal(first.results.length, 1)
  assert.equal(calls.length, 1)
  assert.equal(first.results[0].sourceHash, fixture.snapshot.items[0].hash)
  const artifact = await phone.post('result', { result: first.results[0].id })
  assert.equal(measureOpening(Buffer.from(artifact.body.split(',')[1], 'base64')), 16)

  // A second library cannot read conversations, results or tool sessions.
  const other = testClient(server)
  await other.owner(folder, exampleProject())
  await assert.rejects(other.post('history', { conversation: codex.id }), { status: 404 })
  await assert.rejects(other.post('result', { result: artifact.id }), { status: 404 })

  const claude = await desk.post('new', {
    project: fixture.project,
    provider: 'claude',
    previous: codex.id,
  })
  await desk.post('send', {
    conversation: claude.id,
    message: crypto.randomUUID(),
    text: 'Make it 17 mm',
  })
  assert.equal((await phone.finished(claude.id)).results[0].opening, 17)
  const second = await desk.post('send', {
    conversation: codex.id,
    message: crypto.randomUUID(),
    text: 'Make it 18 mm too',
  })
  assert.equal(second.turns.length, 2)
  await phone.finished(codex.id)
  assert.equal(calls[0].id, calls[2].id)

  const stream = await fetch(phone.address + '/chat/events?conversation=' + codex.id, {
    headers: { Cookie: phone.cookie() },
  })
  const read = stream.body.getReader()
  assert.match(new TextDecoder().decode((await read.read()).value), /Fixture response/)
  const devices = await desk.post('devices')
  await desk.post('revoke', { device: devices.find((d) => d.label === 'Test phone').id })
  let observed = false
  for (;;) {
    const next = await read.read()
    if (next.done) break
    if (new TextDecoder().decode(next.value).includes('event: revoked')) observed = true
  }
  assert.ok(observed)
  await assert.rejects(phone.post('home'), { status: 401 })

  await new Promise((resolve) => server.close(resolve))
  server = await start(folder, null, 0, { providers })
  const resumed = testClient(server)
  await resumed.owner(folder, fixture)
  assert.equal(
    (await resumed.post('history', { conversation: claude.id })).turns[0].results[0].opening,
    17,
  )
  await resumed.post('send', message)
  assert.equal(calls.length, 3)
  await resumed.post('send', {
    conversation: codex.id,
    message: crypto.randomUUID(),
    text: 'Make it 19 mm next',
  })
  await resumed.finished(codex.id)
  assert.equal(calls[0].id, calls[3].id)
})

test('phone chat retains a draft offline and shows the PC-built candidate', async (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'print-browser-chat-'))
  const calls = []
  const server = await start(folder, null, 0, { providers: fixtureProviders(calls) })
  t.after(() => {
    server.closeAllConnections()
    server.close()
    fs.rmSync(folder, { recursive: true, force: true })
  })
  const browser = await chromium.launch({ channel: 'chrome' })
  t.after(() => browser.close())
  const desk = await browser.newPage()
  const phone = await browser.newPage({ viewport: { width: 360, height: 780 } })
  await phone.addInitScript(() => Object.defineProperty(crypto, 'randomUUID', { value: undefined }))
  desk.setDefaultTimeout(6000)
  phone.setDefaultTimeout(6000)
  const address = 'http://127.0.0.1:' + server.address().port
  const button = (page, name) => page.getByRole('button', { name, exact: true })
  await desk.goto(address)
  await button(desk, 'See examples').click()
  await button(desk, 'Chat').click()
  await desk
    .getByLabel('PC owner key')
    .fill(fs.readFileSync(path.join(folder, 'chat-owner-key'), 'utf8'))
  await button(desk, 'Connect this workspace').click()
  await desk.getByText('Connected devices', { exact: true }).click()
  await button(desk, 'Create phone pairing link').click()
  await desk.getByLabel('One-time pairing link').waitFor()
  // The desk shares the examples, so the phone needs them open to save a draft.
  await phone.goto(address)
  await button(phone, 'See examples').click()
  await button(phone, 'My library').waitFor()
  await phone.goto(await desk.getByLabel('One-time pairing link').inputValue())
  await phone.reload()
  await button(phone, 'Pair this device').click()
  await phone.getByLabel('Project', { exact: true }).selectOption({ label: 'Headrest hat hook' })
  await button(phone, 'Open chat').click()
  const input = phone.getByRole('textbox', { name: 'Message', exact: true })
  await input.fill('Make the opening 16 mm')
  await phone.context().setOffline(true)
  await button(phone, 'Send').click()
  await phone.getByText('Saved on this device · Waiting for PC').waitFor()
  assert.equal(calls.length, 0)
  await phone.context().setOffline(false)
  await phone.getByText('Fixture response · measured 16 mm.', { exact: true }).waitFor()
  assert.equal(calls.length, 1)
  await button(phone, 'View in 3D').click()
  await phone.getByRole('img', { name: '3D view of headrest-hook-16mm.stl' }).waitFor()
  await button(phone, '← Back').click()
  await button(phone, 'Review candidate').click()
  await phone.getByLabel('Why choose this version?').fill('More room at the measured post')
  await button(phone, 'Use this version').click()
  await phone.getByText('Candidate saved', { exact: true }).waitFor()
  await button(phone, 'Projects').click()
  await phone.getByRole('button', { name: /Headrest hat hook/ }).click()
  await phone.getByRole('region', { name: 'Chosen design headrest-hook-16mm.stl' }).waitFor()
  await desk.reload()
  await button(desk, 'Chat').click()
  await button(desk, 'Headrest hat hook · Codex').click()
  await desk.getByText('Fixture response · measured 16 mm.', { exact: true }).waitFor()
})
