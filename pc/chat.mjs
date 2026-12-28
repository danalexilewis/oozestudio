import fs from 'node:fs'
import path from 'node:path'
import { z } from 'zod'
import { chatAuth, ChatError, openRecords, token } from './chat-auth.mjs'
import { nativeProviders } from './providers.mjs'
import { makeHook, supportedHook } from './hook-tool.mjs'
import { hookVariant } from '../app/samples.ts'
import { mesh, preview, hash } from './geometry.mjs'

const id = z.string().uuid()
const label = z.string().trim().min(1).max(80)
const checksum = z.string().regex(/^[a-f0-9]{64}$/)
const selector = z.object({ conversation: id })
const unavailable =
  'The companion restarted during this reply. Check any prepared files before sending again.'

const projectSchema = z.object({
  id,
  title: label,
  goal: z.string().max(5000),
  next: z.string().max(500),
  parts: z
    .array(z.object({ id, name: label, chosen: id.optional(), reason: z.string().max(2000) }))
    .max(50),
})
const snapshotSchema = z.object({
  id,
  sample: z.boolean(),
  projects: z.array(projectSchema).max(200),
  items: z
    .array(
      z.object({
        id,
        name: z.string().max(5000),
        kind: label,
        hash: z.string().max(64),
        links: z.array(id).max(200),
        pc: z.string().max(1000),
      }),
    )
    .max(5000),
})

export function chatService(folder, root, options = {}) {
  const providers = options.providers || nativeProviders()
  const log = options.log || (() => {})
  const auth = chatAuth(folder, options.publicOrigin)
  const { state, save } = openRecords(folder, 'chat.json', {
    libraries: {},
    conversations: [],
    candidates: [],
  })
  const runtimeFolder = path.join(folder, 'print-library-codex')
  fs.mkdirSync(runtimeFolder, { recursive: true, mode: 0o700 })
  const active = new Map()
  const toolSessions = new Map()
  let address = ''
  let closed = false
  for (const conversation of state.conversations) {
    for (const turn of conversation.turns) {
      if (turn.status !== 'working' && turn.status !== 'queued') continue
      turn.status = 'uncertain'
      turn.error = unavailable
      conversation.version++
    }
  }
  save()

  function find(device, conversationId) {
    const found = state.conversations.find(
      (c) => c.id === conversationId && c.library === device.library,
    )
    if (!found) throw new ChatError(404, 'Conversation unavailable in this workspace.')
    return found
  }

  function project(library, projectId) {
    const data = state.libraries[library]
    const found = data?.projects.find((p) => p.id === projectId)
    if (!found) throw new ChatError(404, 'Share this project with the PC again.')
    return {
      project: found,
      items: data.items.filter((i) => i.links.includes(projectId)),
      sample: data.sample,
    }
  }

  function candidateView(c) {
    const { body, ...summary } = c
    return summary
  }

  function show(c, device) {
    const { providerSession, turns, ...summary } = c
    return {
      ...summary,
      nativeSession: (device.owner && providerSession) || undefined,
      turns: turns.map((turn) => ({
        id: turn.id,
        text: turn.text,
        status: turn.status,
        reply: turn.reply,
        error: turn.error,
        results: turn.results
          .map((result) => state.candidates.find((candidate) => candidate.id === result))
          .filter(Boolean)
          .map(candidateView),
      })),
    }
  }

  function change(c) {
    c.version++
    c.updated = Date.now()
    save()
  }

  function launch(c, turn) {
    if (closed) return
    const controller = new AbortController()
    const scope = token()
    const provider = providers[c.provider]
    active.set(c.id, controller)
    toolSessions.set(scope, { c, turn })
    turn.status = 'working'
    turn.error = ''
    change(c)
    const timeout = setTimeout(
      () =>
        controller.abort(Error('The provider timed out. Review any saved result before retrying.')),
      300000,
    )
    let completedText = ''
    let lastMessage = ''
    let partial = ''
    let flushed = 0

    async function run() {
      try {
        await provider.run({
          cwd: runtimeFolder,
          sessionId: c.providerSession,
          text: turn.prompt,
          signal: controller.signal,
          env: { ...process.env, PRINT_TOOL_URL: address + '/chat/tool', PRINT_TOOL_TOKEN: scope },
          session(value) {
            if (typeof value !== 'string' || !/^[0-9a-f-]{36}$/i.test(value))
              throw Error('The provider did not return a resumable session ID.')
            if (c.providerSession && c.providerSession !== value) {
              controller.abort(
                Error('The provider opened a different session. Review before continuing.'),
              )
              return
            }
            c.providerSession = value
            change(c)
          },
          delta(text) {
            partial = (partial + text).slice(0, 24000)
            turn.reply = [completedText, partial].filter(Boolean).join('\n\n').slice(0, 24000)
            if (Date.now() - flushed > 300) {
              flushed = Date.now()
              change(c)
            }
          },
          reply(text, key) {
            if (key && lastMessage === key) return
            lastMessage = key
            completedText = [completedText, text].filter(Boolean).join('\n\n').slice(0, 24000)
            partial = ''
            turn.reply = completedText
            change(c)
          },
        })
        if (controller.signal.aborted) throw controller.signal.reason
        turn.status = 'done'
      } catch (error) {
        turn.status = 'failed'
        turn.error = 'The PC could not complete the reply. Check provider setup before retrying.'
        if (closed) {
          turn.status = 'uncertain'
          turn.error = unavailable
        } else if (controller.signal.aborted) {
          turn.status = 'stopped'
          turn.error = String(controller.signal.reason.message)
        } else if (error instanceof Error && error.message.startsWith('The provider')) {
          turn.error = error.message
        } else if (
          error instanceof Error &&
          /^(Codex|Claude)( Code)? (could not finish|is unavailable)/.test(error.message)
        ) {
          turn.error = error.message
        }
      } finally {
        clearTimeout(timeout)
        const detail = [provider.label, c.title, turn.error].filter(Boolean).join(' · ')
        if (turn.status === 'done') log('Chat', 'info', 'Reply finished', detail)
        else if (turn.status === 'stopped') log('Chat', 'info', 'Reply stopped', detail)
        else log('Chat', 'problem', 'Reply failed', detail)
        toolSessions.delete(scope)
        active.delete(c.id)
        change(c)
      }
    }
    void run()
  }

  function create(device, input) {
    const selected = project(device.library, input.project)
    if (!Object.hasOwn(providers, input.provider)) throw new ChatError(400, 'Select a provider.')
    if (input.previous) {
      const prior = find(device, input.previous)
      if (prior.project !== input.project)
        throw new ChatError(409, 'Choose a conversation for this project.')
    }
    // A stable key covers retrying the creation request or opening from two clients.
    const existing = state.conversations.find(
      (c) =>
        c.library === device.library &&
        c.project === input.project &&
        c.provider === input.provider &&
        c.previous === input.previous,
    )
    if (existing) return show(existing, device)
    const c = {
      id: crypto.randomUUID(),
      library: device.library,
      project: input.project,
      title: selected.project.title,
      sample: selected.sample,
      provider: input.provider,
      previous: input.previous,
      turns: [],
      version: 0,
      updated: Date.now(),
    }
    state.conversations.push(c)
    save()
    return show(c, device)
  }

  function submit(device, input) {
    const c = find(device, input.conversation)
    const existing = c.turns.find((t) => t.id === input.message)
    if (existing) {
      if (existing.text !== input.text)
        throw new ChatError(409, 'That message ID already has different content.')
      return show(c, device)
    }
    if (active.has(c.id))
      throw new ChatError(409, 'This reply is still running. Your message is saved on the phone.')
    project(c.library, c.project)
    if (!providers[c.provider].available())
      throw new ChatError(
        503,
        providers[c.provider].label + ' is unavailable on the PC. Your draft is saved.',
      )
    let prompt = input.text
    if (!c.turns.length && c.previous) {
      const previous = find(device, c.previous)
      // A new provider receives no old transcript or credentials. The user
      // supplies any prior details they want to pass through the composer.
      prompt =
        'This is a linked conversation for ' +
        previous.title +
        '. Read the current project with the MCP tool before making changes.\n\n' +
        input.text
    }
    const turn = {
      id: input.message,
      text: input.text,
      prompt,
      status: 'queued',
      reply: '',
      error: '',
      results: [],
    }
    c.turns.push(turn)
    change(c)
    queueMicrotask(() => launch(c, turn))
    return show(c, device)
  }

  function sourceBytes(item) {
    if (item.pc && root) {
      const base = fs.realpathSync(root)
      const file = fs.realpathSync(path.resolve(base, item.pc))
      if (!file.startsWith(base + path.sep))
        throw new ChatError(403, 'File is outside the PC library.')
      if (fs.statSync(file).size > 32 * 1024 * 1024)
        throw new ChatError(413, 'File is too large for a chat preview.')
      const bytes = fs.readFileSync(file)
      if (hash(bytes) !== item.hash)
        throw new ChatError(409, 'The source revision changed on disk. Share the current version.')
      return bytes
    }
    for (const deep of [false, true]) {
      const bytes = Buffer.from(hookVariant(15, deep))
      if (hash(bytes) === item.hash) return bytes
    }
    throw new ChatError(404, 'This revision is not on the PC. Import it into the PC library first.')
  }

  function tool(req, name, payload) {
    const scope = req.headers.authorization?.replace(/^Bearer /, '')
    const session = toolSessions.get(scope)
    if (!session) throw new ChatError(401, 'This tool session expired.')
    const { c, turn } = session
    if (active.get(c.id)?.signal.aborted) throw new ChatError(409, 'The conversation was stopped.')
    const current = project(c.library, c.project)
    if (name === 'read_project') {
      return {
        project: current.project,
        sample: current.sample,
        items: current.items.map(({ pc, links, ...i }) => ({
          ...i,
          editableHook: supportedHook(i.hash),
        })),
      }
    }
    const { revision } = z.object({ revision: id }).parse(payload)
    const item = current.items.find((i) => i.id === revision)
    if (!item) throw new ChatError(404, 'That revision does not belong to this project.')
    if (name === 'preview_revision') {
      const { object, size } = mesh(sourceBytes(item), item.kind)
      return { name: item.name, dimensions: size, preview: preview(object) }
    }
    if (name !== 'prepare_hook_variant') throw new ChatError(404, 'Unknown tool.')
    const request = z.object({ revision: id, hash: checksum, opening: z.number() }).parse(payload)
    if (item.hash !== request.hash)
      throw new ChatError(409, 'The source checksum changed. Read the current project.')
    sourceBytes(item)
    let result = state.candidates.find(
      (r) =>
        r.library === c.library &&
        r.project === c.project &&
        r.source === item.id &&
        r.sourceHash === item.hash &&
        r.opening === request.opening,
    )
    if (!result) {
      result = {
        ...makeHook(item.hash, request.opening),
        id: crypto.randomUUID(),
        library: c.library,
        project: c.project,
        sample: current.sample,
        source: item.id,
        sourceHash: item.hash,
        sourceName: item.name,
        provider: c.provider,
      }
      state.candidates.push(result)
    }
    if (!turn.results.includes(result.id)) {
      turn.results.push(result.id)
      change(c)
    }
    const { thumb, ...summary } = candidateView(result)
    return { ...summary, note: 'Unsliced candidate. Review in Oozestudio.' }
  }

  function providerChoices() {
    return Object.entries(providers).map(([id, p]) => ({
      id,
      label: p.label,
      available: p.available(),
    }))
  }

  function post(req, res, route, value) {
    if (route.startsWith('/chat/tool/')) return tool(req, route.slice('/chat/tool/'.length), value)
    const origin = auth.origin(req)
    if (route === '/chat/owner') {
      const input = z.object({ key: z.string().max(256), label, library: id }).parse(value)
      const signedIn = auth.ownerSignIn(res, input)
      log('Chat', 'info', 'Workspace connected', input.label)
      return signedIn
    }
    if (route === '/chat/pair') {
      const input = z.object({ code: checksum, label }).parse(value)
      const paired = auth.pair(res, input)
      log('Chat', 'info', 'Device paired', input.label)
      return paired
    }
    const device = auth.device(req)
    if (route === '/chat/home') {
      const data = state.libraries[device.library]
      return {
        device: auth.view(device),
        projects: data?.projects.map(({ id, title }) => ({ id, title })) || [],
        sample: data?.sample || false,
        providers: providerChoices(),
        conversations: state.conversations
          .filter((c) => c.library === device.library)
          .map(({ id, project, title, provider, updated }) => ({
            id,
            project,
            title,
            provider,
            updated,
          }))
          .sort((a, b) => b.updated - a.updated),
      }
    }
    if (route === '/chat/share') {
      auth.owner(device)
      const library = snapshotSchema.parse(value)
      if (library.id !== device.library)
        throw new ChatError(403, 'Owner session belongs to a different workspace.')
      state.libraries[library.id] = library
      save()
      return { ok: true }
    }
    if (route === '/chat/link') return auth.link(device, options.publicOrigin || origin)
    if (route === '/chat/devices') return auth.list(device)
    if (route === '/chat/revoke') {
      auth.revoke(device, z.object({ device: id }).parse(value).device)
      log('Chat', 'info', 'Device signed out')
      return { ok: true }
    }
    if (route === '/chat/new')
      return create(
        device,
        z.object({ project: id, provider: label, previous: id.optional() }).parse(value),
      )
    if (route === '/chat/history')
      return show(find(device, selector.parse(value).conversation), device)
    if (route === '/chat/send')
      return submit(
        device,
        selector.extend({ message: id, text: z.string().trim().min(1).max(8000) }).parse(value),
      )
    if (route === '/chat/stop') {
      const c = find(device, selector.extend({ message: id }).parse(value).conversation)
      if (c.turns.at(-1)?.id !== value.message)
        throw new ChatError(409, 'The active reply changed.')
      active.get(c.id)?.abort(Error('Stopped. Any prepared files are kept.'))
      return { ok: true }
    }
    if (route === '/chat/result') {
      const key = z.object({ result: id }).parse(value).result
      const found = state.candidates.find((r) => r.library === device.library && r.id === key)
      if (!found) throw new ChatError(404, 'Result unavailable in this workspace.')
      return found
    }
    throw new ChatError(404, 'Unknown request.')
  }

  function events(req, res, conversation) {
    const device = auth.device(req)
    const c = find(device, id.parse(conversation))
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' })
    let version = -1
    let keepAlive = Date.now()
    function send() {
      try {
        auth.device(req)
      } catch {
        res.write('event: revoked\ndata: {}\n\n')
        res.end()
        return
      }
      if (version !== c.version) {
        version = c.version
        res.write('id: ' + version + '\ndata: ' + JSON.stringify(show(c, device)) + '\n\n')
        keepAlive = Date.now()
      } else if (Date.now() - keepAlive > 15000) {
        res.write(': keep-alive\n\n')
        keepAlive = Date.now()
      }
    }
    send()
    const timer = setInterval(send, 400)
    res.on('close', () => clearInterval(timer))
  }

  return {
    post,
    events,
    listen(port) {
      address = 'http://127.0.0.1:' + port
    },
    close() {
      closed = true
      for (const controller of active.values()) controller.abort(Error(unavailable))
    },
  }
}
