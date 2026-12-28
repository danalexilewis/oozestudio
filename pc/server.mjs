import { buildWeb } from './web.mjs'
import { createServer } from 'node:http'
import { once } from 'node:events'
import fs from 'node:fs'
import path from 'node:path'
import { randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { workspace } from './worker.mjs'
import { ChatError } from './chat-auth.mjs'
import { chatService } from './chat.mjs'
import { catalogue } from './geometry.mjs'
import { homeFolder } from './home.mjs'

export async function start(folder, root, port, options = {}) {
  const w = workspace(folder, root)
  const tokenFile = path.join(folder, 'pairing-key')
  if (!fs.existsSync(tokenFile))
    fs.writeFileSync(tokenFile, randomBytes(24).toString('hex'), { mode: 0o600 })
  const key = fs.readFileSync(tokenFile, 'utf8').trim()
  const assets = await buildWeb()
  const publicOrigin = options.publicOrigin || process.env.PRINT_PUBLIC_ORIGIN
  if (
    publicOrigin &&
    (!publicOrigin.startsWith('https://') || new URL(publicOrigin).origin !== publicOrigin)
  )
    throw Error('PRINT_PUBLIC_ORIGIN must be the exact HTTPS address, without a trailing slash.')
  const chat = chatService(folder, root, { ...options, publicOrigin })
  async function respond(req, res) {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    )
    if (req.method === 'GET' && Object.hasOwn(assets, req.url)) {
      const [type, body] = assets[req.url]
      res.setHeader('Content-Type', type)
      res.end(body)
      return
    }
    if (req.url?.startsWith('/chat/')) {
      try {
        const url = new URL(req.url, 'http://localhost')
        if (req.method === 'GET' && url.pathname === '/chat/events') {
          chat.events(req, res, url.searchParams.get('conversation'))
          return
        }
        if (req.method !== 'POST') throw new ChatError(405, 'Use POST.')
        let raw = ''
        req.setEncoding('utf8')
        for await (const chunk of req) {
          raw += chunk
          if (raw.length > 4 * 1024 * 1024)
            throw new ChatError(413, 'Share a smaller project catalogue.')
        }
        const result = chat.post(req, res, url.pathname, JSON.parse(raw))
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify(result))
      } catch (error) {
        let status = 400
        if (error instanceof ChatError) status = error.status
        res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' })
        let message = 'Check the submitted fields.'
        if (error instanceof ChatError) message = error.message
        res.end(message)
      }
      return
    }
    if (req.method !== 'POST' || req.headers.authorization !== 'Bearer ' + key) {
      res.writeHead(401)
      res.end('Check the PC pairing key.')
      return
    }
    try {
      let raw = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        raw += chunk
        if (raw.length > 128 * 1024 * 1024) throw Error('Use PC catalogue for large files')
      }
      const v = JSON.parse(raw)
      let result
      if (req.url === '/sync') result = w.sync(v)
      if (req.url === '/job') result = w.run(v.job, v.item)
      if (req.url === '/model-file') result = w.modelFile(v)
      if (req.url === '/catalogue') {
        if (!root) throw Error('Start with a catalogue folder.')
        result = catalogue(root)
      }
      if (req.url === '/projects') result = w.projects()
      if (req.url === '/read') result = w.read(v.library, v.project)
      if (req.url === '/preview') result = w.request(v.library, v.project, v.revision)
      if (!result) throw Error('Unknown request')
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify(result))
    } catch (e) {
      res.writeHead(400)
      res.end(e.message)
    }
  }

  const server = createServer(respond)
  await once(server.listen(port, '127.0.0.1'), 'listening')
  const boundPort = server.address().port
  const ipv6 = createServer(respond)
  server.on('close', () => {
    if (ipv6.listening) {
      ipv6.close()
      ipv6.closeAllConnections()
    }
    chat.close()
  })
  try {
    await once(ipv6.listen(boundPort, '::1'), 'listening')
  } catch (error) {
    // IPv4 remains available on machines without IPv6 loopback.
    if (error.code !== 'EAFNOSUPPORT' && error.code !== 'EADDRNOTAVAIL') {
      server.close()
      throw error
    }
  }
  chat.listen(boundPort)
  return server
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const folder = homeFolder()
  const server = await start(folder, process.argv[2], Number(process.env.PORT || 4178))
  console.log(
    'Oozestudio http://127.0.0.1:' +
      server.address().port +
      ' · pairing key in ' +
      path.join(folder, 'pairing-key'),
  )
  console.log('PC chat owner key file · ' + path.join(folder, 'chat-owner-key'))
}
