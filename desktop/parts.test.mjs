import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { logFolder, openLog, readLog } from '../pc/log.mjs'
import { openSettings, phoneAddress } from './settings.mjs'
import { isNewer } from './updates.mjs'

function temporary(t) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'ooze-parts-'))
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }))
  return folder
}

test('the log hides keys, skips broken lines and drops files after 30 days', (t) => {
  const folder = temporary(t)
  fs.mkdirSync(logFolder(folder))
  fs.writeFileSync(path.join(logFolder(folder), '2020-01-01.jsonl'), '{"event":"old"}\n')
  const log = openLog(folder)
  log('App', 'info', 'First')
  log('PC jobs', 'problem', 'Second', 'key ' + 'ab12'.repeat(12))
  const [file] = fs.readdirSync(logFolder(folder))
  assert.notEqual(file, '2020-01-01.jsonl')
  fs.appendFileSync(path.join(logFolder(folder), file), '{"event":"cut of')
  const events = readLog(folder)
  assert.deepEqual(
    events.map((event) => event.event),
    ['Second', 'First'],
  )
  assert.equal(events[0].detail, 'key [hidden]')
})

test('only a later version counts as new', () => {
  assert.equal(isNewer('0.10.0', '0.9.9'), true)
  assert.equal(isNewer('v1.0.0', '0.9.0'), true)
  assert.equal(isNewer('0.9.0', '0.9.0'), false)
  assert.equal(isNewer('0.8.9', '0.9.0'), false)
  assert.equal(isNewer('nightly', '0.9.0'), false)
})

test('phone addresses are tidied, and choices survive a damaged file', (t) => {
  assert.equal(phoneAddress(' https://pc.example.ts.net/library/ '), 'https://pc.example.ts.net')
  assert.equal(phoneAddress(''), '')
  assert.throws(() => phoneAddress('http://pc.example'), /https/)
  assert.throws(() => phoneAddress('my pc'), /whole address/)
  const folder = temporary(t)
  openSettings(folder).save({ models: 'C:\\Models' })
  assert.equal(openSettings(folder).values.models, 'C:\\Models')
  fs.writeFileSync(path.join(folder, 'desktop.json'), '{')
  assert.equal(openSettings(folder).values.models, '')
})
