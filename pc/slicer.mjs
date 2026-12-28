import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { uri } from './geometry.mjs'
import { preflight } from '../app/domains/workshop.domain.ts'

// The configured adapter must be a local, slice-only executable.
// It receives three paths and writes plain G-code. Nothing here sends it.
export function slice(bytes, kind, size, settings, executable = process.env.PRINT_SLICER) {
  const errors = preflight(settings, size)
  if (errors.length) throw Error(errors.join(' · '))
  if (!executable || !path.isAbsolute(executable) || !fs.existsSync(executable))
    throw Error('Slicer unavailable. Download the unsliced model and settings for Bambu Studio.')
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'slice-'))
  try {
    const model = path.join(folder, 'input.' + kind),
      profile = path.join(folder, 'profile.json'),
      output = path.join(folder, 'output.gcode')
    fs.writeFileSync(model, bytes)
    fs.writeFileSync(profile, JSON.stringify(settings))
    const result = spawnSync(executable, [model, profile, output], {
      timeout: 120000,
      stdio: 'ignore',
    })
    if (result.status !== 0) throw Error('Slicing failed. Review in Studio.')
    const data = fs.readFileSync(output)
    if (!/^G[01] .*E[0-9]/m.test(data.toString()))
      throw Error('No extrusion moves. Review in Studio.')
    return uri(data, 'text/plain')
  } finally {
    fs.rmSync(folder, { recursive: true, force: true })
  }
}
