import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { _electron } from 'playwright'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

// Set OOZE_APP to try a built program instead of this checkout.
const program = process.env.OOZE_APP || createRequire(import.meta.url)('electron')
const built = fileURLToPath(new URL('./dist/app', import.meta.url))
if (!process.env.OOZE_APP)
  execFileSync(process.execPath, [fileURLToPath(new URL('./build.mjs', import.meta.url))])

async function freePort() {
  const probe = createServer()
  await once(probe.listen(0, '127.0.0.1'), 'listening')
  const { port } = probe.address()
  await new Promise((resolve) => probe.close(resolve))
  return port
}

async function until(check, reason) {
  for (let tries = 0; tries < 150; tries++) {
    const found = await check()
    if (found) return found
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw Error('Timed out: ' + reason)
}

async function answers(port) {
  try {
    return (await fetch('http://127.0.0.1:' + port)).ok
  } catch {
    return false
  }
}

function place(t) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'ooze-desktop-'))
  // Windows holds files for a moment after a program closes.
  t.after(() =>
    fs.rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }),
  )
  return folder
}

async function open(folder, port) {
  const args = ['--user-data-dir=' + path.join(folder, 'profile')]
  if (!process.env.OOZE_APP) args.unshift(built)
  if (process.platform === 'linux') args.push('--no-sandbox')
  const env = {
    ...process.env,
    PRINT_HOME: path.join(folder, 'home'),
    PORT: String(port),
    PRINT_NO_UPDATE_CHECK: '1',
  }
  delete env.ELECTRON_RUN_AS_NODE
  const app = await _electron.launch({ executablePath: program, args, env })
  async function page(wanted) {
    return until(
      () => app.windows().find((found) => found.url().startsWith(wanted)),
      'page ' + wanted,
    )
  }
  const panel = await page('file:')
  await panel.locator('.strip').waitFor()
  return { app, panel, library: () => page('http://127.0.0.1:' + port) }
}

function partNames(page) {
  return page.evaluate(async () => {
    const opened = indexedDB.open('print-library')
    await new Promise((resolve) => (opened.onsuccess = resolve))
    const saved = opened.result.transaction('libraries').objectStore('libraries').get('false')
    await new Promise((resolve) => (saved.onsuccess = resolve))
    opened.result.close()
    return saved.result.projects[0].parts.map((part) => part.name)
  })
}

function light(panel, words) {
  return panel.locator('.light', { hasText: words }).waitFor({ timeout: 15000 })
}

test('one window runs the server, survives a crash and keeps the library', async (t) => {
  const folder = place(t)
  const port = await freePort()
  let { app, panel, library } = await open(folder, port)
  t.after(() => app.close().catch(() => {}))
  await light(panel, 'Running')
  let page = await library()
  await page.getByRole('button', { name: 'New idea' }).first().click()
  await page.getByRole('dialog').getByRole('textbox').first().fill('Desk hook')
  await page.getByRole('dialog').locator('button.primary').click()
  await page.getByText('Desk hook').first().click()

  // The browser's prompt() box doesn't exist here, so the app has to ask by itself.
  await page.getByText('More', { exact: true }).click()
  await page.getByRole('button', { name: 'Add part' }).click()
  await page.getByRole('dialog').getByLabel('Name').fill('Screw cap')
  await page.getByRole('dialog').getByRole('button', { name: 'Add part' }).click()
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  assert.deepEqual(await partNames(page), ['Design', 'Screw cap'])

  // The library page is ordinary web content. It can't reach the controls.
  assert.equal(await page.evaluate(() => typeof window.oozestudio), 'undefined')
  assert.equal(await page.evaluate(() => typeof window.require), 'undefined')

  await panel.getByRole('button', { name: /This (PC|Mac)/ }).click()
  await panel.getByRole('heading', { name: 'Oozestudio is running' }).waitFor()
  await panel.getByRole('button', { name: 'Stop server' }).click()
  await light(panel, 'Stopped')
  assert.equal(await answers(port), false)
  await panel.getByRole('button', { name: 'Start server' }).click()
  await light(panel, 'Running')
  assert.equal(await answers(port), true)

  await panel.getByLabel('Private address').fill('pc.example')
  await panel.getByRole('button', { name: 'Save address' }).click()
  await panel.getByRole('alert').filter({ hasText: 'whole address' }).waitFor()
  await panel.getByLabel('Private address').fill('https://pc.example.ts.net/')
  await panel.getByRole('button', { name: 'Save address' }).click()
  await panel.getByAltText('QR code for https://pc.example.ts.net').waitFor()
  await light(panel, 'Running')

  const crashed = await app.evaluate(({ app }) => {
    const server = app.getAppMetrics().find((found) => found.name === 'Oozestudio server')
    process.kill(server.pid, 'SIGKILL')
    return server.pid
  })
  await until(
    () =>
      app.evaluate(
        ({ app }, old) =>
          app
            .getAppMetrics()
            .some((found) => found.name === 'Oozestudio server' && found.pid !== old),
        crashed,
      ),
    'a new server process',
  )
  await light(panel, 'Running')
  await until(() => answers(port), 'the server after a crash')

  const refused = await fetch('http://127.0.0.1:' + port + '/projects', {
    method: 'POST',
    headers: { Authorization: 'Bearer wrong' },
    body: '{}',
  })
  assert.equal(refused.status, 401)
  await panel.getByRole('button', { name: 'Logs' }).click()
  await panel.getByRole('button', { name: 'Problems' }).click()
  await panel.getByText('Server stopped by itself').waitFor()
  await panel.getByText('Wrong pairing key').waitFor()
  await panel.getByLabel('Search the logs').fill('pairing')
  await panel.getByText('Server stopped by itself').waitFor({ state: 'detached' })
  assert.equal(await panel.locator('.log-list li').count(), 1)

  // Closing the window leaves the server running. Quitting stops it.
  await app.evaluate(({ BaseWindow }) => BaseWindow.getAllWindows()[0].close())
  assert.equal(
    await app.evaluate(({ BaseWindow }) => BaseWindow.getAllWindows()[0].isVisible()),
    false,
  )
  assert.equal(await answers(port), true)
  await app.close()
  await until(async () => !(await answers(port)), 'the server to stop with the program')

  ;({ app, panel, library } = await open(folder, port))
  await light(panel, 'Running')
  page = await library()
  await page.getByText('Desk hook').first().waitFor()
})

test('a busy port is explained, and Start works once it is free', async (t) => {
  const folder = place(t)
  const port = await freePort()
  const other = createServer((request, response) => response.end('other'))
  await once(other.listen(port, '127.0.0.1'), 'listening')
  t.after(() => other.close())
  const { app, panel } = await open(folder, port)
  t.after(() => app.close().catch(() => {}))
  await light(panel, 'Needs attention')
  await panel.getByText('already using port ' + port).waitFor()
  other.close()
  other.closeAllConnections()
  await panel.getByRole('button', { name: 'Start server' }).click()
  await light(panel, 'Running')
})

// Codex and Claude start this tool from outside the app, on a PC that may not have Node.
test('the assistant tool runs with the Node inside the program', async (t) => {
  const folder = place(t)
  const port = await freePort()
  const { app, panel } = await open(folder, port)
  t.after(() => app.close().catch(() => {}))
  await light(panel, 'Running')
  const appFolder = await app.evaluate(({ app }) => app.getAppPath())
  const client = new Client({ name: 'desktop-check', version: '1.0.0' })
  await client.connect(
    new StdioClientTransport({
      command: program,
      args: [
        path.join(appFolder.replace('app.asar', 'app.asar.unpacked'), 'companion/assistant.mjs'),
      ],
      env: {
        ...process.env,
        ELECTRON_RUN_AS_NODE: '1',
        PRINT_HOME: path.join(folder, 'home'),
        PORT: String(port),
      },
    }),
  )
  t.after(() => client.close())
  const result = await client.callTool({ name: 'projects', arguments: {} })
  assert.deepEqual(JSON.parse(result.content[0].text), [])
})
