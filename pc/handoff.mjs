// Make a local sample through the same preparation path as a phone request.
import { solid, hook } from '../app/samples.ts'
import { workspace } from './worker.mjs'
import { hash, uri, mesh } from './geometry.mjs'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
const destination = process.argv[2]
if (!destination) throw Error('Give a new output folder for the sample handoff.')
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sample-print-'))
try {
  const source = Buffer.from(solid(hook))
  const file = {
    id: crypto.randomUUID(),
    name: 'sample-hook.stl',
    kind: 'stl',
    hash: hash(source),
    body: uri(source, 'model/stl'),
  }
  const settings = {
    printer: 'Custom compact',
    volume: '180x180x180',
    nozzle: '0.4',
    plate: 'PEI',
    material: 'PLA',
  }
  const job = {
    id: crypto.randomUUID(),
    revision: file.id,
    hash: file.hash,
    action: 'Prepare',
    settings,
  }
  const result = workspace(dir).run(job, file)
  assert.equal(result.status, 'Review output')
  const output = Buffer.from(result.output.split(',')[1], 'base64')
  assert.deepEqual(output, source)
  assert.deepEqual(mesh(output, 'stl').size, [45, 40, 15])
  fs.mkdirSync(destination)
  fs.writeFileSync(path.join(destination, file.name), output)
  fs.writeFileSync(
    path.join(destination, 'settings.json'),
    JSON.stringify({ sample: true, revision: file.id, hash: file.hash, ...settings }, null, 2) +
      '\n',
  )
  fs.writeFileSync(
    path.join(destination, 'README.md'),
    '# Sample hook · unsliced test data\n\nOpen sample-hook.stl in Bambu Studio in millimetres. Check for 45 × 40 × 15 mm. The short drop is intended to keep the hat off the seat. Measure the post before redesigning. The settings file is a manual reference only. Select the actual machine and validated presets in Studio. This fixture has no verified fit or load rating.\n',
  )
} finally {
  fs.rmSync(dir, { recursive: true, force: true })
}
