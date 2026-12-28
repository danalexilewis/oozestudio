import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { unzipSync } from 'fflate'
import { execFileSync } from 'node:child_process'
test('portable archive runs outside the checkout without npm', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'print-portable-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  execFileSync(process.execPath, [fileURLToPath(new URL('./package.mjs', import.meta.url))])
  const files = unzipSync(fs.readFileSync(new URL('./dist/Oozestudio.zip', import.meta.url)))
  for (const [name, data] of Object.entries(files)) {
    const file = path.join(dir, name)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, data)
  }
  const { start } = await import(pathToFileURL(path.join(dir, 'server.mjs')).href)
  const server = await start(path.join(dir, 'home'), path.join(dir, 'sample-handoff'), 0)
  t.after(() => server.close())
  const address = 'http://127.0.0.1:' + server.address().port
  for (const asset of ['/', '/app.js', '/app.css', '/sw.js'])
    assert.ok((await (await fetch(address + asset)).text()).length > 100)
  const client = new Client({ name: 'portable-check', version: '1.0.0' })
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [path.join(dir, 'assistant.mjs')],
      env: {
        ...process.env,
        PRINT_HOME: path.join(dir, 'home'),
        PORT: String(server.address().port),
      },
    }),
  )
  t.after(() => client.close())
  const result = await client.callTool({ name: 'projects', arguments: {} })
  assert.deepEqual(JSON.parse(result.content[0].text), [])
  const list = JSON.parse(
    execFileSync(process.execPath, ['catalogue.mjs', 'sample-handoff'], { cwd: dir }),
  )
  assert.equal(
    list.files[0].hash,
    JSON.parse(Buffer.from(files['sample-handoff/settings.json'])).hash,
  )
})
