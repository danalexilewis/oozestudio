// The ZIP for a PC with Node installed. Most people want the desktop app instead.
import { zipSync } from 'fflate'
import { fileURLToPath } from 'node:url'
import fs from 'node:fs'
import path from 'node:path'
import { bundleCompanion } from './bundle.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const files = await bundleCompanion()
for (const name of fs.readdirSync(path.join(here, 'sample-handoff')))
  files['sample-handoff/' + name] = fs.readFileSync(path.join(here, 'sample-handoff', name))
files['README.md'] = fs.readFileSync(path.join(here, '../README.md'))
files['Start.cmd'] = Buffer.from('@echo off\r\ncd /d "%~dp0"\r\nnode server.mjs\r\npause\r\n')
fs.mkdirSync(path.join(here, 'dist'), { recursive: true })
fs.writeFileSync(path.join(here, 'dist/Oozestudio.zip'), zipSync(files))
