// Prebuild the offline shell and bundle its companion for a PC with only Node installed.
import { build } from 'esbuild'
import { zipSync } from 'fflate'
import { buildWeb } from './web.mjs'
import { fileURLToPath } from 'node:url'
import fs from 'node:fs'
import path from 'node:path'
const here = path.dirname(fileURLToPath(import.meta.url))
const assets = await buildWeb()
for (const asset of Object.values(assets)) asset[1] = Buffer.from(asset[1]).toString()
const contents = 'export function buildWeb(){return ' + JSON.stringify(assets) + '}'
const files = {}
for (const name of ['server', 'assistant', 'catalogue']) {
  const result = await build({
    absWorkingDir: here,
    entryPoints: [name + '.mjs'],
    write: false,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node24',
    legalComments: 'eof',
    banner: {
      js: "import {createRequire as createPortableRequire} from 'node:module';const require=createPortableRequire(import.meta.url);",
    },
    plugins: [
      {
        name: 'offline',
        setup(builder) {
          builder.onLoad({ filter: /[/\\]web\.mjs$/ }, () => ({ contents }))
        },
      },
    ],
  })
  files[name + '.mjs'] = result.outputFiles[0].contents
}
for (const name of fs.readdirSync(path.join(here, 'sample-handoff')))
  files['sample-handoff/' + name] = fs.readFileSync(path.join(here, 'sample-handoff', name))
files['README.md'] = fs.readFileSync(path.join(here, '../README.md'))
files['Start.cmd'] = Buffer.from('@echo off\r\ncd /d "%~dp0"\r\nnode server.mjs\r\npause\r\n')
for (const name of [
  'react',
  'react-dom',
  'scheduler',
  'three',
  'fflate',
  'zod',
  '@modelcontextprotocol/sdk',
  '@noble/hashes',
]) {
  const license = path.join(here, '../node_modules', name, 'LICENSE')
  if (fs.existsSync(license))
    files['licenses/' + name.replace('/', '-') + '.txt'] = fs.readFileSync(license)
}
files['LICENSE.txt'] = fs.readFileSync(path.join(here, '../LICENSE'))
fs.mkdirSync(path.join(here, 'dist'), { recursive: true })
fs.writeFileSync(path.join(here, 'dist/Oozestudio.zip'), zipSync(files))
