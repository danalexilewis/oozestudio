// Prebuild the offline shell and bundle the companion, so it runs without node_modules.
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import fs from 'node:fs'
import path from 'node:path'
import { buildWeb } from './web.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))

export async function bundleCompanion() {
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
  return files
}

export function writeFiles(folder, files) {
  for (const [name, data] of Object.entries(files)) {
    const file = path.join(folder, name)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, data)
  }
}
