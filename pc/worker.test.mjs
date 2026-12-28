import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { workspace } from './worker.mjs'
import { catalogue, block, stl, hash } from './geometry.mjs'
import { solid, hook } from '../app/samples.ts'
import { zipSync, strToU8 } from 'fflate'
test('mixed folder, closed phone assistant, restart, unchanged originals and drift', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'print-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const root = path.join(dir, 'hooks')
  fs.mkdirSync(root)
  const file = path.join(root, '001.stl')
  fs.writeFileSync(file, solid(hook))
  fs.writeFileSync(path.join(root, 'note.txt'), 'test')
  const files = catalogue(root).files
  assert.equal(files.length, 2)
  const i = { ...files[0], id: crypto.randomUUID(), links: ['p'] }
  assert.match(i.thumb, /svg/)
  const id = crypto.randomUUID(),
    w = workspace(dir, root)
  w.sync({ id, items: [i], projects: [{ id: 'p', title: 'Hook' }] })
  assert.equal(w.read(id, 'p').project.title, 'Hook')
  const preview = w.request(id, 'p', i.id)
  assert.ok(preview.output)
  assert.ok(preview.points.length > 0 && preview.points.length <= 18000)
  const copy = w.run(
    { id: crypto.randomUUID(), revision: i.id, hash: i.hash, action: 'Copy original' },
    i,
  )
  assert.equal(Buffer.from(copy.output.split(',')[1], 'base64').toString(), solid(hook))
  const template = {
    id: crypto.randomUUID(),
    action: 'Block template',
    parameter: '55',
    hash: i.hash,
    revision: i.id,
  }
  assert.match(w.run(template, i).status, /Paused/)
  const changed = w.run({ ...template, id: crypto.randomUUID() }, { ...i, tags: 'block-template' })
  assert.ok(changed.hash && changed.hash !== i.hash)
  const job = { id: crypto.randomUUID(), action: 'Convert to STL', hash: i.hash, revision: i.id }
  const result = w.run(job, i)
  assert.ok(result.output)
  assert.equal(fs.readFileSync(file, 'utf8'), solid(hook))
  assert.deepEqual(workspace(dir, root).run(job, i), result)
  fs.writeFileSync(file, stl(block(30)))
  assert.match(w.run({ ...job, id: crypto.randomUUID() }, i).status, /changed/)
  fs.unlinkSync(file)
  assert.match(w.run({ ...job, id: crypto.randomUUID() }, i).status, /Paused/)
})
import { start } from './server.mjs'
import { chromium } from 'playwright'
import { createServer } from 'node:net'
import { once } from 'node:events'

test('serves both localhost addresses and closes both listeners', async (t) => {
  const probe = createServer()
  try {
    await once(probe.listen(0, '::1'), 'listening')
  } catch (error) {
    if (!['EAFNOSUPPORT', 'EADDRNOTAVAIL'].includes(error.code)) throw error
    t.skip('IPv6 loopback is unavailable')
    return
  }
  await new Promise((resolve) => probe.close(resolve))

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'print-loopback-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const server = await start(dir, null, 0)
  let stopped = false
  async function close() {
    if (stopped) return
    stopped = true
    const closed = once(server, 'close')
    server.close()
    server.closeAllConnections()
    await closed
  }
  t.after(close)
  const port = server.address().port
  const ipv4 = 'http://127.0.0.1:' + port
  const ipv6 = 'http://[::1]:' + port
  for (const address of [ipv4, ipv6]) {
    const response = await fetch(address)
    assert.equal(response.status, 200)
    assert.match(await response.text(), /Oozestudio/)
    const chat = await fetch(address + '/chat/home', {
      method: 'POST',
      headers: { Origin: address },
      body: '{}',
    })
    assert.equal(chat.status, 401, 'The matching loopback origin reaches device authentication')
    await chat.text()
  }
  await close()
  await assert.rejects(fetch(ipv6))
})
test('empty library phone capture, offline reopening, queue and reconnect', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phone-'))
  const server = await start(dir, null, 0)
  t.after(() => {
    server.close()
    fs.rmSync(dir, { recursive: true, force: true })
  })
  const browser = await chromium.launch({ channel: 'chrome' })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 390, height: 820 } })
  page.setDefaultTimeout(4000)
  page.on('pageerror', (e) => console.error(e))
  const button = (name) => page.getByRole('button', { name, exact: true }).first().click()
  await page.goto('http://127.0.0.1:' + server.address().port)
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await button('Settings')
  await page
    .getByPlaceholder('PC pairing key')
    .fill(fs.readFileSync(path.join(dir, 'pairing-key'), 'utf8'))
  await button('Pair & sync')
  await page.getByText('Synced with PC').waitFor()
  await page.context().setOffline(true)
  await button('New')
  await page.getByLabel('Name', { exact: true }).fill('Headrest hook')
  await page.getByLabel('Description').fill('Keep hat off seat')
  await button('Save')
  await page.locator('.card').click()
  await page
    .getByLabel('Add model')
    .setInputFiles({ name: 'hook.stl', mimeType: 'model/stl', buffer: Buffer.from(solid(hook)) })
  await page.locator('.file-card').getByText('Options', { exact: true }).click()
  await button('Preview')
  await button('Settings')
  await page.getByText('Waiting on this device', { exact: true }).waitFor()
  await page.reload()
  await page.locator('.card').first().click()
  await page.getByText('More', { exact: true }).last().click()
  await page.getByLabel('Need a measurement').click()
  await button('Add size · Measure')
  await page.getByLabel('Size', { exact: true }).fill('12 mm')
  await button('Save')
  await page.getByRole('heading', { name: '12 mm', exact: true }).waitFor()
  assert.equal(await page.getByLabel('Need a measurement').isChecked(), false)
  await button('Settings')
  await page.context().setOffline(false)
  await page.getByText('Review output', { exact: true }).waitFor()
  await button('Sync now')
  await page.getByText('Synced with PC').waitFor()
  assert.equal(await page.getByText('Download output').count(), 1)
  assert.equal(
    Object.keys(JSON.parse(fs.readFileSync(path.join(dir, 'state.json'))).jobs).length,
    1,
  )
  await button('Projects')
  await page.locator('.card').click()
  await page
    .getByLabel('Add model')
    .setInputFiles({ name: 'another.stl', mimeType: 'model/stl', buffer: stl(block(45)) })
  await page.getByText('another.stl', { exact: true }).waitFor()
  await page
    .locator('.file-card')
    .filter({ hasText: 'hook.stl' })
    .getByRole('button', { name: 'View in 3D' })
    .click()
  await page.getByRole('img', { name: '3D view of hook.stl' }).waitFor()
  await button('Spin right')
  await button('← Back')
  await button('Compare models')
  for (const check of await page.getByLabel('Compare', { exact: true }).all()) await check.click()
  await button('Compare selected')
  assert.equal(await page.locator('.file-grid article').count(), 2)
  await button('Done comparing')
  const choose = async (name) => {
    const card = page.locator('.file-card').filter({ hasText: name })
    await card.getByRole('button', { name: 'Choose', exact: true }).click()
  }
  page.on('dialog', (dialog) => dialog.accept())
  await choose('hook.stl')
  async function downloaded(label) {
    const pending = page.waitForEvent('download')
    await button(label)
    return fs.readFileSync(await (await pending).path())
  }
  await button('Settings')
  await page.getByLabel('Bed size (mm)').selectOption('Custom compact')
  await page.getByLabel('Nozzle (mm)').selectOption('0.4')
  await page.getByLabel('Plate').fill('PEI')
  await button('Save settings')
  await page.getByText('Saved', { exact: true }).waitFor()
  await button('Projects')
  await page.locator('.card').click()
  await page
    .getByRole('region', { name: 'Chosen design hook.stl' })
    .getByRole('button', { name: 'Add to queue' })
    .click()
  const sheet = page.getByRole('dialog')
  const addSlip = () => sheet.getByRole('button', { name: 'Add to queue', exact: true }).click()
  await addSlip()
  await page.getByRole('alert').getByText('Pick a filament.').waitFor()
  await page.getByLabel('Filament').selectOption('PLA')
  await addSlip()
  await page.getByRole('alert').getByText('Pick a colour.').waitFor()
  await sheet
    .locator('.swatch')
    .filter({ has: page.getByLabel('Orange') })
    .click()
  await addSlip()
  await page.getByRole('heading', { name: 'Queue', exact: true }).waitFor()
  await page.getByRole('button', { name: /hook\.stl/ }).click()
  await button('View in 3D')
  await page.getByText('Print bed · 180 × 180 mm', { exact: true }).waitFor()
  await button('← Back')
  await page.getByRole('button', { name: /hook\.stl/ }).click()
  assert.equal((await downloaded('Download file')).toString(), solid(hook))
  await button('I’ve started it')
  await page.getByRole('button', { name: /Printing · hook\.stl/ }).click()
  await page.getByLabel('Note').fill('Held the hat')
  await button('Worked')
  await page.getByText('It worked!').waitFor()
  assert.equal(await page.locator('.slip').count(), 0)
  await button('Undo')
  await page.getByRole('button', { name: /Printing · hook\.stl/ }).click()
  await button('Failed')
  await button('Print again')
  await page.locator('.slip').waitFor()
  await button('Projects')
  await page.locator('.card').click()
  await page.getByRole('heading', { name: 'Failed · hook.stl' }).waitFor()
  await button('Repeat settings')
  const form = page.locator('.print-journal form')
  await form.getByText('Print settings', { exact: true }).click()
  assert.equal(
    await form.locator('textarea[name=settings]').inputValue(),
    'PLA · Orange · ×1 · 0.4 mm nozzle · PEI plate',
  )
  await form.locator('textarea[name=settings]').fill('4 walls')
  await form.locator('select[name=outcome]').selectOption('Successful')
  await form.getByRole('button', { name: 'Save', exact: true }).click()
  await page.getByRole('heading', { name: 'Worked · hook.stl' }).waitFor()
  await choose('another.stl')
  await page.getByRole('region', { name: 'Chosen design another.stl' }).waitFor()
  await button('Queue')
  await page.getByRole('button', { name: /hook\.stl/ }).waitFor()
  assert.equal(await page.getByRole('button', { name: /another\.stl/ }).count(), 0)
  await page.reload()
  await page.locator('.card').click()
  assert.equal((await downloaded('Get exact file')).toString(), solid(hook))
  await button('Settings')
  await button('Try sample')
  await page.getByRole('button', { name: 'Headrest hat hook', exact: true }).waitFor()
  assert.equal(await page.locator('.card').count(), 3)
  for (const width of [390, 1100]) {
    await page.setViewportSize({ width, height: 780 })
    const position = () =>
      page.evaluate(() => {
        const r = document.querySelector('nav').getBoundingClientRect()
        return [r.left, r.top, r.width, document.documentElement.scrollWidth <= innerWidth]
      })
    const pos = await position()
    assert.ok(pos[3])
    await button('Queue')
    assert.deepEqual(await position(), pos)
    await button('Settings')
    assert.deepEqual(await position(), pos)
    await button('Projects')
  }
  await button('Queue')
  assert.deepEqual(await page.locator('.slip-copies').allTextContents(), ['2×', '4×'])
  await button('Projects')
  await page.locator('.card').filter({ hasText: 'Bedside' }).click()
  await page.getByLabel('Add model').waitFor({ state: 'attached' })
  await button('Projects')
  await page.locator('.card').filter({ hasText: 'Car phone holder' }).click()
  await page.getByText('Keep the case on when measuring.', { exact: true }).waitFor()
  await button('Settings')
  await button('Reset sample')
  await button('Projects')
  await page.locator('.card').first().waitFor()
  await button('My library')
  await page.getByText('These are examples.').waitFor({ state: 'hidden' })
  assert.equal(await page.locator('.card').count(), 1)
})
import { slice } from './slicer.mjs'
import { preflight } from '../app/domains/workshop.domain.ts'
import { empty } from '../app/storage.ts'
test('preflight and unavailable slicer', () => {
  const s = {
    printer: 'Custom compact',
    volume: '180x180x180',
    nozzle: '0.4',
    material: 'PLA',
    plate: 'PEI',
  }
  assert.ok(preflight(s, [200, 10, 10]).length)
  assert.ok(preflight({ ...s, volume: '256x256x256' }).length)
  assert.throws(() => slice(stl(block(30)), 'stl', [30, 20, 5], s, ''), /unavailable/)
})
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'
test('authenticated MCP read and preview with phone closed', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-test-')),
    root = path.join(dir, 'designs')
  fs.mkdirSync(root)
  fs.writeFileSync(path.join(root, 'hook.stl'), solid(hook))
  const server = await start(dir, root, 0)
  t.after(() => {
    server.close()
    fs.rmSync(dir, { recursive: true, force: true })
  })
  const port = server.address().port
  const url = 'http://127.0.0.1:' + port + '/sync'
  assert.equal((await fetch(url, { method: 'POST' })).status, 401)
  const library = empty(),
    id = crypto.randomUUID(),
    revision = crypto.randomUUID()
  library.projects.push({ id, title: 'Sample hook' })
  library.items.push({ ...catalogue(root).files[0], id: revision, links: [id] })
  const sync = () =>
    fetch(url, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + fs.readFileSync(path.join(dir, 'pairing-key'), 'utf8'),
      },
      body: JSON.stringify(library),
    }).then((r) => r.json())
  await sync()
  const script = fileURLToPath(new URL('../app/usage/hook.mjs', import.meta.url))
  await promisify(execFile)(process.execPath, [script, 'Sample hook', 'hook.stl'], {
    env: { ...process.env, PRINT_HOME: dir, PORT: String(port) },
    timeout: 10000,
  })
  assert.match((await sync())[revision], /^data:image\/svg/)
})
test('unpaired phone reopens offline with its multi-file project', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'unpaired-'))
  const server = await start(dir, null, 0)
  t.after(() => {
    server.close()
    fs.rmSync(dir, { recursive: true, force: true })
  })
  const browser = await chromium.launch({ channel: 'chrome' })
  t.after(() => browser.close())
  const context = await browser.newContext({ viewport: { width: 360, height: 800 } })
  const url = 'http://127.0.0.1:' + server.address().port
  context.setDefaultTimeout(6000)
  let page = await context.newPage()
  const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
  await page.goto(url)
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await context.setOffline(true)
  await click('New')
  await page.getByLabel('Name', { exact: true }).fill('Headrest hook')
  await click('Save')
  await page.locator('.card').click()
  await click('Pin to the top')
  await page.getByRole('button', { name: 'Unpin', exact: true }).waitFor()
  await page.getByLabel('Add model').setInputFiles(
    ['a.stl', 'b.stl'].map((name) => ({
      name,
      mimeType: 'model/stl',
      buffer: Buffer.from(solid(hook)),
    })),
  )
  await page.getByText('Exact duplicate').first().waitFor()
  await page.close()
  page = await context.newPage()
  await page.goto(url)
  await click('Headrest hook')
  await click('Add note')
  await page.getByLabel('Note', { exact: true }).fill('12.7 mm post')
  await click('Save')
  await page.getByText('12.7 mm post', { exact: true }).waitFor()
  await page.getByText('More', { exact: true }).click()
  await click('Archive project')
  await click('Reopen')
  await click('Projects')
  await click('Headrest hook')
  assert.equal(await page.locator('.file-grid article').count(), 2)
})

test('opens examples and imports files without secure-context browser APIs', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'print-http-'))
  const server = await start(dir, null, 0)
  t.after(() => {
    server.closeAllConnections()
    server.close()
    fs.rmSync(dir, { recursive: true, force: true })
  })
  const browser = await chromium.launch({ channel: 'chrome' })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 360, height: 780 } })
  page.setDefaultTimeout(5000)
  const origin = 'http://oozestudio.test'
  const backend = 'http://127.0.0.1:' + server.address().port
  await page.route(origin + '/**', async (route) => {
    const url = new URL(route.request().url())
    await route.fulfill({ response: await route.fetch({ url: backend + url.pathname }) })
  })
  await page.goto(origin)
  assert.deepEqual(
    await page.evaluate(() => ({
      secure: isSecureContext,
      uuid: typeof crypto.randomUUID,
      subtle: typeof crypto.subtle,
    })),
    { secure: false, uuid: 'undefined', subtle: 'undefined' },
  )

  const button = (name) => page.getByRole('button', { name, exact: true }).first().click()
  await button('See examples')
  await page.getByRole('button', { name: /Headrest hat hook/ }).waitFor()
  await button('My library')
  await button('New')
  await page.getByLabel('Name', { exact: true }).fill('Check duplicate imports')
  await button('Save')
  await page.locator('.card').click()
  const bytes = Buffer.from('same file contents')
  await page.getByLabel('Add model').setInputFiles([
    { name: 'first.stl', mimeType: 'model/stl', buffer: bytes },
    { name: 'second.stl', mimeType: 'model/stl', buffer: bytes },
  ])
  await page.getByText('Exact duplicate').first().waitFor()

  await button('Settings')
  const pending = page.waitForEvent('download')
  await button('Export backup')
  const file = await pending
  const backup = JSON.parse(await fs.promises.readFile(await file.path(), 'utf8'))
  const models = backup.library.items.filter((i) => i.kind === 'stl')
  assert.equal(models.length, 2)
  for (const item of models) {
    assert.equal(item.links[0], backup.library.projects[0].id)
    assert.match(item.id, /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/)
    assert.equal(item.hash, hash(bytes))
  }
})

test('views local STL, OBJ and 3MF geometry offline on a narrow screen', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'print-models-'))
  const server = await start(dir, null, 0)
  t.after(() => {
    server.closeAllConnections()
    server.close()
    fs.rmSync(dir, { recursive: true, force: true })
  })
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--enable-unsafe-swiftshader'],
  })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 360, height: 780 } })
  page.setDefaultTimeout(6000)
  const button = (name) => page.getByRole('button', { name, exact: true }).first().click()
  await page.goto('http://127.0.0.1:' + server.address().port)
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await page.context().setOffline(true)
  await button('See examples')
  await page.getByRole('button', { name: /Headrest hat hook/ }).click()
  const viewAction = page.getByRole('button', { name: 'View in 3D', exact: true }).first()
  const position = await viewAction.boundingBox()
  assert.ok(
    position && position.y + position.height <= 780,
    'The chosen model action fits in the first phone viewport',
  )
  await viewAction.click()
  const viewer = page.getByRole('region', { name: '001.stl', exact: true })
  const canvas = viewer.getByRole('img', { name: '3D view of 001.stl' })
  await canvas.waitFor()
  assert.equal(await page.getByRole('dialog').count(), 0)
  assert.equal(await page.getByRole('navigation', { name: 'Workspace' }).isVisible(), false)
  await canvas.locator('xpath=../..').getByRole('button', { name: 'Zoom in' }).waitFor()
  await page.getByText(/45 × 40 × 15 file units/).waitFor()
  const before = await canvas.screenshot()
  const bounds = await canvas.boundingBox()
  assert.ok(bounds)
  assert.equal(bounds.x, 0)
  assert.ok(bounds.width >= 345)
  await page.getByText('Example bed · 256 × 256 mm', { exact: true }).waitFor()
  async function dragCanvas(left, top) {
    const x = bounds.x + bounds.width * left
    const y = bounds.y + bounds.height * top
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x - 40, y + 42, { steps: 5 })
    await page.mouse.up()
  }
  await dragCanvas(0.5, 0.5)
  assert.notDeepEqual(await canvas.screenshot(), before, 'Dragging the model orbits the view')
  await page.getByText('Rotation 0°', { exact: true }).waitFor()
  await button('Top')
  await page.getByText(/^Top ·/).waitFor()
  const top = await canvas.screenshot()
  await dragCanvas(0.64, 0.5)
  await page.getByText(/^Rotation [1-9]\d*°$/).waitFor()
  await page.getByText(/^Top ·/).waitFor()
  assert.notDeepEqual(await canvas.screenshot(), top, 'Ring dragging rotates the model in place')
  await button('Reset view')
  await button('Top')
  await canvas.screenshot()
  await dragCanvas(0.77, 0.64)
  await page.getByText(/^Perspective ·/).waitFor()
  await page.getByText('Rotation 0°', { exact: true }).waitFor()
  await button('Zoom in')
  await button('Reset view')
  await page.getByRole('button', { name: /See drawings/ }).click()
  const elevation = viewer.getByRole('heading', { name: 'Elevations', exact: true })
  const aligned = await elevation.evaluate((heading) => {
    const header = heading.closest('.model-page').querySelector('.model-heading')
    return heading.getBoundingClientRect().top - header.getBoundingClientRect().bottom
  })
  assert.ok(aligned >= 0 && aligned < 60, 'Drawings begin directly below the sticky viewer header')
  for (const name of ['Front drawing', 'Right drawing', 'Top drawing']) {
    await viewer.getByRole('img', { name, exact: true }).scrollIntoViewIfNeeded()
  }
  const sections = viewer.getByRole('region', { name: 'Cross-sections' })
  const sideSection = sections.getByRole('img', { name: 'Side section drawing' })
  await sideSection.scrollIntoViewIfNeeded()
  await page.waitForFunction(() => {
    const canvas = document.querySelector('canvas[aria-label="Side section drawing"]')
    return canvas
      ?.getContext('2d')
      .getImageData(0, 0, canvas.width, canvas.height)
      .data.some((value, i) => i % 4 === 0 && value === 138)
  })
  const middleCut = await sideSection.screenshot()
  await sections.getByRole('slider', { name: 'Cut position · 50%' }).fill('90')
  await sections.getByRole('slider', { name: 'Cut position · 90%' }).waitFor()
  assert.notDeepEqual(
    await sideSection.screenshot(),
    middleCut,
    'Moving the plane changes the section',
  )
  assert.equal(await viewer.getByRole('button', { name: '← Back' }).isVisible(), true)
  await page.goBack()
  await viewer.waitFor({ state: 'hidden' })
  await page.waitForFunction(
    () => document.activeElement?.getAttribute('aria-label') === 'View in 3D',
  )
  await page.goForward()
  await viewer.waitFor()
  await button('← Back')
  const relationships =
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/model.model" Id="r1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'
  const model =
    '<model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><object id="1" type="model"><mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="10" y="0" z="0"/><vertex x="0" y="20" z="0"/><vertex x="0" y="0" z="3"/></vertices><triangles><triangle v1="0" v2="1" v3="2"/><triangle v1="0" v2="2" v3="3"/><triangle v1="0" v2="3" v3="1"/><triangle v1="1" v2="3" v3="2"/></triangles></mesh></object></resources><build><item objectid="1"/></build></model>'
  const package3mf = zipSync({
    '_rels/.rels': strToU8(relationships),
    '3D/model.model': strToU8(model),
  })
  await page.getByLabel('Add model').setInputFiles([
    { name: 'part.3mf', mimeType: 'model/3mf', buffer: Buffer.from(package3mf) },
    {
      name: 'part.obj',
      mimeType: 'model/obj',
      buffer: Buffer.from(
        'v 0 0 0\nv 10 0 0\nv 0 20 0\nv 0 0 3\nf 1 2 3\nf 1 3 4\nf 1 4 2\nf 2 4 3\n',
      ),
    },
  ])
  for (const name of ['part.3mf', 'part.obj']) {
    await page
      .locator('.file-card')
      .filter({ hasText: name })
      .getByRole('button', { name: 'View in 3D' })
      .click()
    await page.getByRole('img', { name: '3D view of ' + name }).waitFor()
    await page.getByText(/10 × 20 × 3 file units/).waitFor()
    await page.keyboard.press('Escape')
    await page.getByRole('region', { name }).waitFor({ state: 'hidden' })
  }
  const lowerAction = page
    .locator('.file-card')
    .filter({ hasText: 'part.3mf' })
    .getByRole('button', { name: 'View in 3D', exact: true })
  await lowerAction.scrollIntoViewIfNeeded()
  const mobileScroll = await page.evaluate(() => window.scrollY)
  assert.ok(mobileScroll > 0)
  await lowerAction.click()
  await page.getByRole('region', { name: 'part.3mf', exact: true }).waitFor()
  await button('← Back')
  await lowerAction.waitFor()
  assert.equal(
    await page.evaluate(() => window.scrollY),
    mobileScroll,
    'Back restores the mobile project scroll',
  )

  await button('Queue')
  await page.getByRole('heading', { name: 'Queue', exact: true }).waitFor()
  await button('Projects')
  await page.getByRole('button', { name: /Headrest hat hook/ }).click()
  assert.equal(
    await page.evaluate(() => window.scrollY),
    mobileScroll,
    'Switching screens preserves the project scroll',
  )
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)

  await page.setViewportSize({ width: 1100, height: 800 })
  const desktopAction = page
    .locator('.file-card')
    .filter({ hasText: '001.stl' })
    .getByRole('button', { name: 'View in 3D', exact: true })
  await desktopAction.evaluate((button) => button.scrollIntoView({ block: 'center' }))
  const desktopScroll = await page.evaluate(() => window.scrollY)
  await desktopAction.click()
  const dialog = page.getByRole('dialog', { name: '001.stl', exact: true })
  await dialog.getByRole('img', { name: '3D view of 001.stl', exact: true }).hover()
  await page.mouse.wheel(0, 420)
  await page.waitForFunction(() => document.querySelector('.model-dialog')?.scrollTop > 300)
  assert.equal(
    await page.evaluate(() => window.scrollY),
    desktopScroll,
    'The wheel scrolls the dialog over the canvas',
  )
  await dialog.evaluate((el) => {
    el.scrollTop = el.scrollHeight
  })
  const bottom = await dialog.boundingBox()
  assert.ok(bottom)
  await page.mouse.move(bottom.x + bottom.width / 2, bottom.y + bottom.height - 16)
  await page.mouse.wheel(0, 600)
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )
  assert.equal(
    await page.evaluate(() => window.scrollY),
    desktopScroll,
    'Scrolling past the dialog leaves the project in place',
  )
  await dialog.getByRole('button', { name: 'Close', exact: true }).click()
  assert.equal(
    await page.evaluate(() => window.scrollY),
    desktopScroll,
    'Closing the dialog resumes the same project position',
  )
})

test('views a PC-only catalogue model and refuses a changed revision', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'print-catalogue-view-'))
  const root = path.join(dir, 'files')
  fs.mkdirSync(root)
  const original = path.join(root, 'catalogue-hook.stl')
  fs.writeFileSync(original, solid(hook))
  const server = await start(dir, root, 0)
  t.after(() => {
    server.closeAllConnections()
    server.close()
    fs.rmSync(dir, { recursive: true, force: true })
  })
  const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-webgl'] })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 390, height: 800 } })
  page.setDefaultTimeout(6000)
  const button = (name) => page.getByRole('button', { name, exact: true }).first().click()
  await page.goto('http://127.0.0.1:' + server.address().port)
  await button('Settings')
  await page
    .getByPlaceholder('PC pairing key')
    .fill(fs.readFileSync(path.join(dir, 'pairing-key'), 'utf8'))
  await button('Pair & sync')
  await page.getByText('Synced with PC', { exact: true }).waitFor()
  await button('Import PC folder')
  await page.getByText('Synced with PC', { exact: true }).waitFor()
  await button('Projects')
  await page.locator('.card').filter({ hasText: 'Imported files' }).click()
  await button('View in 3D')
  await page.getByRole('img', { name: '3D view of catalogue-hook.stl' }).waitFor()
  await page.getByText('Simplified display · graphics acceleration unavailable').waitFor()
  await page.getByText(/45 × 40 × 15 file units/).waitFor()
  await button('Spin left')
  await button('← Back')
  await page.setViewportSize({ width: 1100, height: 800 })
  await button('View in 3D')
  const dialog = page.getByRole('dialog', { name: 'catalogue-hook.stl' })
  await dialog.getByRole('img', { name: '3D view of catalogue-hook.stl' }).waitFor()
  await dialog.getByRole('button', { name: 'Close', exact: true }).click()
  fs.writeFileSync(original, stl(block(40)))
  await button('View in 3D')
  await page.getByText(/This file changed on the PC/).waitFor()
})
