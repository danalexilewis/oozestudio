// Puts the finished program in desktop/dist/app. electron-builder makes the installers from it.
import { build } from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { bundleCompanion, writeFiles } from '../pc/bundle.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const output = path.join(here, 'dist/app')
const root = JSON.parse(fs.readFileSync(path.join(here, '../package.json'), 'utf8'))

fs.rmSync(output, { recursive: true, force: true })
fs.mkdirSync(path.join(output, 'panel'), { recursive: true })
await build({
  entryPoints: [path.join(here, 'main.mjs')],
  outfile: path.join(output, 'main.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  external: ['electron'],
})
await build({
  entryPoints: { panel: path.join(here, 'panel/index.tsx') },
  outdir: path.join(output, 'panel'),
  bundle: true,
  minify: true,
  jsx: 'automatic',
  target: 'chrome140',
})
fs.copyFileSync(path.join(here, 'panel/index.html'), path.join(output, 'panel/index.html'))
for (const name of ['preload.cjs', 'icon.png', 'tray.png', 'tray@2x.png', 'tray-windows.png'])
  fs.copyFileSync(path.join(here, name), path.join(output, name))
writeFiles(path.join(output, 'companion'), await bundleCompanion())
fs.copyFileSync(
  path.join(here, '../pc/companion.mjs'),
  path.join(output, 'companion/companion.mjs'),
)
const { name, version, description, license, repository } = root
const about = { name, productName: 'Oozestudio', version, description, license, repository }
fs.writeFileSync(
  path.join(output, 'package.json'),
  JSON.stringify({ ...about, author: 'Oozestudio', type: 'module', main: 'main.mjs' }, null, 2),
)
