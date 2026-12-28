import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { readFileSync } from 'node:fs'
const here = path.dirname(fileURLToPath(import.meta.url))
export async function buildWeb() {
  const buildResult = await build({
    stdin: {
      contents: `import {createRoot} from 'react-dom/client'
import {App} from './App.tsx'
createRoot(document.querySelector('#app')).render(<App/>)
navigator.serviceWorker?.register('/sw.js')`,
      resolveDir: path.resolve(here, '../app'),
      loader: 'tsx',
    },
    jsx: 'automatic',
    outdir: 'out',
    write: false,
    bundle: true,
    minify: true,
  })
  const assets = {
    '/icon.svg': ['image/svg+xml', readFileSync(path.join(here, 'icon.svg'))],
    '/': [
      'text/html',
      '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Oozestudio</title><link rel="icon" href="/icon.svg"><link rel="stylesheet" href="/app.css"><link rel="manifest" href="/manifest.json"><div id="app"></div><script src="/app.js"></script></html>',
    ],
    '/manifest.json': [
      'application/json',
      JSON.stringify({
        name: 'Oozestudio',
        start_url: '/',
        display: 'standalone',
        theme_color: '#e3f1f9',
        background_color: '#e3f1f9',
        icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
      }),
    ],
  }
  const digest = createHash('sha256')
  for (const f of buildResult.outputFiles) {
    digest.update(f.contents)
    if (f.path.endsWith('.js')) assets['/app.js'] = ['text/javascript', f.contents]
    else assets['/app.css'] = ['text/css', f.contents]
  }
  assets['/sw.js'] = [
    'text/javascript',
    `
const name='print-'+ '${digest.digest('hex')}'
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(['/', '/app.js','/app.css','/manifest.json','/icon.svg'])).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil((async()=>{
for(const key of await caches.keys())if(key.startsWith('print-')&&key!==name)await caches.delete(key)
await self.clients.claim()
})())
self.onfetch=e=>{if(e.request.method==='GET')e.respondWith(caches.open(name).then(async c=>await c.match(e.request)||fetch(e.request)))}`,
  ]
  return assets
}
