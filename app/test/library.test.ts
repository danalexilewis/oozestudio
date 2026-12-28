import test from 'node:test'
import assert from 'node:assert/strict'
import { empty } from '../storage.ts'
import { project, item, validate, addSlip, printQueue } from '../domains/workshop.domain.ts'
import { librariesTable } from '../models/libraries.model.ts'
test('offline hook survives serialisation and accepts a measurement', () => {
  const d = empty()
  const p = project('Headrest hat hook', '', 'Measure the post')
  d.projects.push(p)
  const saved = librariesTable.parse(JSON.parse(JSON.stringify(d)))
  saved.items.push(item('12 mm', 'Measurement', saved.projects[0].id))
  validate(saved)
  assert.equal(saved.items[0].links[0], p.id)
  assert.throws(() => project(' '))
})
import { matches, choose } from '../domains/workshop.domain.ts'
import { backup, importCatalogue } from '../client.ts'
test('search, compare, share and restore without losing originals', () => {
  const d = empty(),
    p = project('Hook'),
    other = project('Car')
  d.projects.push(p, other)
  const a = item('001.stl', 'stl', p.id),
    b = item('002.stl', 'stl', p.id)
  a.links.push(other.id)
  a.hash = b.hash = 'same'
  a.body = 'data:model/stl;base64,b3JpZ2luYWw='
  b.pc = 'car/002.stl'
  d.items.push(a, b)
  assert.ok(matches(d, a, 'hook', 'Duplicates'))
  choose(p, p.parts[0], b, 'Rounded')
  a.links.shift()
  const restored = importCatalogue(empty(), backup(d))
  validate(restored)
  assert.deepEqual(restored, d)
  assert.deepEqual(JSON.parse(backup(d)).excluded, [b.pc])
})
import { samples } from '../samples.ts'
import { readiness, move, summary } from '../domains/workshop.domain.ts'
test('parts, priorities and Studio notes never schedule work', () => {
  const d = empty(),
    p = project('Hook'),
    a = p.parts[0],
    i = item('hook.stl', 'stl', p.id)
  assert.equal(readiness(p, a), 'Need a model')
  d.projects.push(p)
  d.items.push(i)
  choose(p, a, i, 'Smaller')
  p.needsMeasure = true
  assert.equal(readiness(p, a), 'Need a measurement')
  d.order = [a.id, 'other']
  move(d, a.id, 1)
  assert.equal(d.order[1], a.id)
  assert.equal(d.jobs.length, 0)
  assert.match(summary(d, p), /Smaller/)
})
import { logAttempt } from '../domains/workshop.domain.ts'
test('winning revision survives switching favourites and repeating', () => {
  const d = empty(),
    p = project('Hook'),
    a = item('old.stl', 'stl', p.id),
    b = item('new.stl', 'stl', p.id)
  d.projects.push(p)
  d.items.push(a, b)
  choose(p, p.parts[0], a, 'Fit')
  const failure = logAttempt(d, p, a.id, 'Failed', '2 walls', 'Crack')
  const win = logAttempt(d, p, a.id, 'Successful', '4 walls', 'Held', '', failure.id)
  choose(p, p.parts[0], b, 'Try a shorter one')
  assert.throws(() => logAttempt(d, p, b.id, 'Failed', '', '', '', win.id))
  logAttempt(d, p, a.id, 'Successful', win.settings, 'Repeat', '', win.id)
  const restored = importCatalogue(empty(), backup(d))
  assert.equal(restored.attempts[0].revision, a.id)
  assert.equal(restored.attempts[0].settings, '4 walls')
  assert.equal(restored.attempts[2].settings, '2 walls')
})

test('restoring an old backup puts loose models in a project without replacing their IDs', () => {
  const old = empty()
  const file = item('loose.stl', 'stl')
  old.items.push(file)
  assert.throws(() => validate(old), /project/)
  const restored = importCatalogue(empty(), backup(old))
  validate(restored)
  assert.equal(restored.items[0].id, file.id)
  assert.deepEqual(restored.items[0].links, [restored.projects[0].id])
  assert.equal(restored.projects[0].title, 'Imported files')
})

test('the print queue preserves the selected revision and quantity without creating PC work', () => {
  const d = empty()
  const p = project('Hook')
  const original = item('hook.stl', 'stl', p.id)
  const next = item('hook-new.stl', 'stl', p.id)
  d.projects.push(p)
  d.items.push(original, next)
  choose(p, p.parts[0], original, 'Fits')
  p.parts[0].quantity = 3
  d.order.push(p.parts[0].id)
  addSlip(d, p, { revision: next.id, quantity: 1 })
  choose(p, p.parts[0], next, 'Shorter')
  const restored = importCatalogue(empty(), backup(d))
  validate(restored)
  const oldBackup = structuredClone(d)
  oldBackup.order = [p.parts[0].id]
  oldBackup.printQueue = undefined
  oldBackup.projects[0].parts[0].chosen = original.id
  const migrated = importCatalogue(empty(), backup(oldBackup))
  choose(migrated.projects[0], migrated.projects[0].parts[0], migrated.items[1], 'Shorter')
  assert.equal(printQueue(migrated)[0].revision, original.id)
  assert.deepEqual(
    printQueue(restored).map((entry) => [entry.revision, entry.quantity]),
    [
      [original.id, 3],
      [next.id, 1],
    ],
  )
  assert.equal(restored.jobs.length, 0)
})

import {
  addMeasurement,
  finishSlip,
  moveSlip,
  printAgain,
  projectStage,
  removeSlip,
  restoreSlip,
  setSlipState,
} from '../domains/workshop.domain.ts'

function workshop() {
  const d = empty()
  const p = project('Hook')
  const file = item('hook.stl', 'stl', p.id)
  d.projects.push(p)
  d.items.push(file)
  const slips = ['Black', 'Red', 'Blue'].map((colour) =>
    addSlip(d, p, { revision: file.id, quantity: 1, filament: { material: 'PETG', colour } }),
  )
  function order() {
    return printQueue(d).map((slip) => slip.filament?.colour)
  }
  return { d, p, file, slips, order }
}

test('a slip from 0.5 stays in the queue without the new facts', () => {
  const { d, p, file } = workshop()
  const old = JSON.parse(backup(d))
  old.library.printQueue = [{ id: d.id, project: p.id, revision: file.id, quantity: 2 }]
  delete old.library.profile.colour
  const restored = importCatalogue(empty(), JSON.stringify(old))
  validate(restored)
  assert.deepEqual(printQueue(restored), old.library.printQueue)
  setSlipState(restored, d.id, 'printing')
  finishSlip(restored, d.id, 'Successful')
  validate(restored)
  assert.equal(restored.attempts[0].settings, '×2')
})

test('one model can have a slip in each colour, and the last filament is remembered', () => {
  const { d, p, file, order } = workshop()
  validate(d)
  assert.deepEqual(order(), ['Black', 'Red', 'Blue'])
  assert.deepEqual([d.profile.material, d.profile.colour], ['PETG', 'Blue'])
  assert.throws(() => addSlip(d, p, { revision: file.id, quantity: 0 }), /one copy/)
  const other = project('Car')
  d.projects.push(other)
  assert.throws(() => addSlip(d, other, { revision: file.id, quantity: 1 }), /this project/)
})

test('any slip can go to the top, below what is printing', () => {
  const { d, slips, order } = workshop()
  moveSlip(d, slips[2].id, 0)
  assert.deepEqual(order(), ['Blue', 'Black', 'Red'])
  setSlipState(d, slips[1].id, 'printing')
  assert.deepEqual(order(), ['Red', 'Blue', 'Black'])
  moveSlip(d, slips[0].id, 0)
  assert.deepEqual(order(), ['Red', 'Black', 'Blue'])
  moveSlip(d, slips[1].id, 2)
  assert.deepEqual(order(), ['Red', 'Black', 'Blue'], 'A slip that is printing stays put')
})

test('a finished print leaves the queue, and undo or print again brings it back', () => {
  const { d, slips, order } = workshop()
  setSlipState(d, slips[0].id, 'printing')
  const printing = printQueue(d)[0]
  const attempt = finishSlip(d, slips[0].id, 'Failed', 'Came loose')
  validate(d)
  assert.equal(attempt.settings, 'PETG · Black · ×1')
  assert.deepEqual(order(), ['Red', 'Blue'])
  restoreSlip(d, printing, 0, attempt.id)
  assert.equal(d.attempts.length, 0)
  assert.equal(printQueue(d)[0].state, 'printing')
  finishSlip(d, printing.id, 'Failed')
  printAgain(d, printing)
  validate(d)
  assert.deepEqual(order(), ['Black', 'Red', 'Blue'])
  assert.equal(printQueue(d)[0].state, 'waiting')
  removeSlip(d, slips[1].id)
  assert.deepEqual(order(), ['Black', 'Blue'])
  assert.throws(() => finishSlip(d, slips[1].id, 'Failed'), /no longer/)
})

test('a project shows how far it has come, and a size clears the reminder', () => {
  const d = empty()
  const p = project('Clip')
  d.projects.push(p)
  assert.equal(projectStage(d, p).stage, 'idea')
  p.needsMeasure = true
  assert.equal(projectStage(d, p).stage, 'measure')
  addMeasurement(d, p, '6 mm')
  assert.equal(p.needsMeasure, false)
  const file = item('clip.stl', 'stl', p.id)
  d.items.push(file)
  assert.equal(projectStage(d, p).stage, 'model')
  const slip = addSlip(d, p, { revision: file.id, quantity: 1 })
  assert.deepEqual(projectStage(d, p), { stage: 'queued', place: 1 })
  setSlipState(d, slip.id, 'printing')
  assert.equal(projectStage(d, p).stage, 'printing')
})

import {
  groupByFilament,
  isLoaded,
  loadFilament,
  printName,
  savedChanges,
  unloadFilament,
} from '../domains/workshop.domain.ts'

test('grouping by filament starts with what is loaded and leaves a print alone', () => {
  const { d, p, file, slips, order } = workshop()
  for (const colour of ['Black', 'Red'])
    addSlip(d, p, { revision: file.id, quantity: 1, filament: { material: 'PETG', colour } })
  // Black, Red, Blue, Black, Red: five swaps, or three when each colour is printed together.
  assert.equal(savedChanges(d), 2)
  loadFilament(d, { material: 'PETG', colour: 'Red' })
  loadFilament(d, { material: 'PETG', colour: 'red ' })
  assert.equal(d.profile.loaded?.length, 1)
  assert.throws(() => loadFilament(d, { material: 'PLA', colour: ' ' }), /colour/)
  setSlipState(d, slips[2].id, 'printing')
  groupByFilament(d)
  assert.deepEqual(order(), ['Blue', 'Red', 'Red', 'Black', 'Black'])
  assert.equal(savedChanges(d), 0)
  assert.ok(isLoaded(d, printQueue(d)[1]))
  unloadFilament(d, { material: 'PETG', colour: 'Red' })
  assert.ok(!isLoaded(d, printQueue(d)[1]))
  validate(importCatalogue(empty(), backup(d)))
})

test('a web link can stand in for the model, but a note cannot', () => {
  const d = empty()
  const p = project('Clip')
  d.projects.push(p)
  const page = item('https://example.com/clip', 'Link', p.id)
  page.source = page.name
  const note = item('An idea', 'Note', p.id)
  d.items.push(page, note)
  const slip = addSlip(d, p, { revision: page.id, quantity: 1 })
  validate(d)
  assert.throws(() => addSlip(d, p, { revision: note.id, quantity: 1 }), /model or link/)
  assert.equal(printName(page), 'example.com')
  finishSlip(d, slip.id, 'Successful')
  validate(importCatalogue(empty(), backup(d)))
})

import {
  addPrinter,
  editPrinter,
  loadedFilament,
  printers,
  removePrinter,
} from '../domains/workshop.domain.ts'

test('each printer holds its own filament, and a slip remembers where it printed', () => {
  const { d, slips } = workshop()
  loadFilament(d, { material: 'PETG', colour: 'Black' })
  assert.throws(() => addPrinter(d, ' ', 'box'), /name/)
  const big = addPrinter(d, ' Big one ', 'two')
  assert.equal(big.name, 'Big one')
  assert.deepEqual(big.loaded, [{ material: 'PETG', colour: 'Black' }], 'The first takes it over')
  const small = addPrinter(d, 'Small one', 'arm')
  assert.deepEqual(small.loaded, [])
  loadFilament(d, { material: 'PETG', colour: 'Red' }, small.id)
  assert.equal(loadedFilament(d).length, 2)
  assert.ok(isLoaded(d, slips[1]))
  assert.ok(isLoaded(d, slips[1], small.id))
  assert.ok(!isLoaded(d, slips[1], big.id))

  setSlipState(d, slips[0].id, 'printing', big.id)
  setSlipState(d, slips[1].id, 'printing', small.id)
  assert.throws(() => setSlipState(d, slips[2].id, 'printing', slips[2].id), /no longer/)
  const restored = importCatalogue(empty(), backup(d))
  validate(restored)
  assert.deepEqual(printers(restored), printers(d))
  assert.deepEqual(printQueue(restored), printQueue(d))

  editPrinter(d, big.id, 'Shed', 'frame')
  const printing = printQueue(d)[0]
  assert.equal(finishSlip(d, slips[0].id, 'Failed').settings, 'PETG · Black · ×1 · Shed')
  printAgain(d, printing)
  assert.ok(printQueue(d).every((slip) => slip.printer !== big.id))
  removePrinter(d, small.id)
  assert.equal(printQueue(d)[0].state, 'printing')
  assert.equal(printQueue(d)[0].printer, undefined)
  validate(d)
})

import {
  freshColour,
  pin,
  pinnedProjects,
  projectLook,
  setLook,
} from '../domains/workshop.domain.ts'

test('every project has an icon, and four can be pinned', () => {
  const d = empty()
  for (const title of ['Hat hook', 'Car phone holder', 'Thing', 'Mug', 'Dog bowl'])
    d.projects.push(project(title))
  assert.deepEqual(
    d.projects.map((p) => projectLook(p).icon),
    ['hook', 'phone', 'cube', 'cup', 'paw'],
  )
  assert.deepEqual(projectLook(d.projects[0]), projectLook(d.projects[0]))
  setLook(d.projects[2], { icon: 'star', colour: freshColour(d) })
  assert.equal(projectLook(d.projects[2]).icon, 'star')
  const [hat, phone, thing, mug, bowl] = d.projects
  for (const p of [mug, phone, thing, hat]) pin(d, p)
  assert.deepEqual(
    pinnedProjects(d),
    [mug, phone, thing, hat],
    'Pins keep the order they were made',
  )
  assert.throws(() => pin(d, bowl), /Unpin one/)
  mug.archived = true
  pin(d, bowl)
  assert.deepEqual(pinnedProjects(d), [phone, thing, hat, bowl])
  validate(d)
  assert.deepEqual(importCatalogue(empty(), backup(d)).projects, d.projects)
})
