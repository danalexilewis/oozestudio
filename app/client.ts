import { sha256 } from '@noble/hashes/sha2.js'
import type { Conversation } from './models/chat.model.ts'
import { connect } from './services/app.service.ts'
import { empty } from './storage.ts'
import { librariesTable, type Library } from './models/libraries.model.ts'
import { assignLooseItems, item, printQueue, updatePrintQueue } from './domains/workshop.domain.ts'
function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    // The app was called Print Library at first. The old name keeps libraries saved then.
    const request = indexedDB.open('print-library', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('libraries')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}
async function savedLibrary(sample: boolean) {
  const db = await database()
  const request = db.transaction('libraries').objectStore('libraries').get(String(sample))
  await new Promise<void>((resolve, reject) => {
    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error)
  })
  db.close()
  if (request.result) return librariesTable.parse(request.result)
}

function needsMigration(d: Library) {
  return d.order.length > 0 || d.items.some((i) => !i.links.length)
}

function migrateLibrary(d: Library) {
  assignLooseItems(d)
  if (d.order.length) updatePrintQueue(d, printQueue(d))
  return d
}

export async function load(sample: boolean) {
  const saved = await savedLibrary(sample)
  if (saved) {
    if (!needsMigration(saved)) return saved
    const recovered = migrateLibrary(structuredClone(saved))
    try {
      return await persist(saved, recovered)
    } catch (e) {
      const current = await savedLibrary(sample)
      if (current && !needsMigration(current)) return current
      throw e
    }
  }
  const created = empty(sample)
  if (sample) return created
  try {
    return await persist(created, created)
  } catch (e) {
    const concurrent = await savedLibrary(sample)
    if (concurrent) return concurrent
    throw e
  }
}

// The app always opens in the person's own library. A reload in the examples stays there.
export function startsInExamples() {
  return sessionStorage.getItem('print-workspace') === 'sample'
}

export function rememberWorkspace(sample: boolean) {
  let value = 'personal'
  if (sample) value = 'sample'
  sessionStorage.setItem('print-workspace', value)
}
export async function persist(old: Library, next: Library) {
  const store = { libraries: [old] }
  const service = connect(
    () => store,
    () => {},
  )
  service.saveLibrary(next)
  const db = await database()
  const tx = db.transaction('libraries', 'readwrite')
  const bucket = tx.objectStore('libraries')
  const request = bucket.get(String(old.sample))
  let conflict = false
  request.onsuccess = () => {
    if (
      request.result &&
      (request.result.generation !== old.generation || request.result.id !== old.id)
    ) {
      conflict = true
      tx.abort()
      return
    }
    store.libraries[0].generation = old.generation + 1
    bucket.put(store.libraries[0], String(old.sample))
  }
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => {
      if (conflict) reject(Error('Library changed. Reload and try again.'))
      else reject(tx.error)
    }
  })
  db.close()
  return store.libraries[0]
}
export function read(file: File) {
  return new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(r.error)
    r.readAsDataURL(file)
  })
}
// A small square from the middle of a photo, for a project's icon.
export async function squarePicture(file: File) {
  const photo = await createImageBitmap(file)
  const side = Math.min(photo.width, photo.height)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 192
  const left = (photo.width - side) / 2
  const top = (photo.height - side) / 2
  const context = canvas.getContext('2d')
  if (!context) throw Error('This browser can’t resize the picture.')
  context.fillStyle = '#fff'
  context.fillRect(0, 0, 192, 192)
  context.drawImage(photo, left, top, side, side, 0, 0, 192, 192)
  photo.close()
  return canvas.toDataURL('image/jpeg', 0.8)
}
export async function attachment(file: File, link: string) {
  const i = item(file.name, file.name.split('.').pop()!.toLowerCase(), link)
  i.body = await read(file)
  const bytes = await file.arrayBuffer()
  const subtle = globalThis.crypto?.subtle
  let digest: Uint8Array
  if (subtle) digest = new Uint8Array(await subtle.digest('SHA-256', bytes))
  else digest = sha256(new Uint8Array(bytes))
  i.hash = Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('')
  if (file.type.startsWith('image/')) {
    try {
      const image = await createImageBitmap(file)
      const canvas = document.createElement('canvas')
      const ratio = Math.min(1, 480 / Math.max(image.width, image.height))
      canvas.width = image.width * ratio
      canvas.height = image.height * ratio
      canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
      i.thumb = canvas.toDataURL('image/jpeg', 0.75)
      image.close()
    } catch {
      i.thumb = ''
    }
  }
  return i
}
export function download(name: string, body: string) {
  const a = document.createElement('a')
  a.download = name.replace(/[/\\]/g, '_')
  if (body.startsWith('data:')) a.href = body
  else a.href = URL.createObjectURL(new Blob([body], { type: 'text/plain' }))
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
export function backup(d: Library) {
  return JSON.stringify({
    library: d,
    excluded: d.items.filter((i) => !i.body && (i.pc || i.source)).map((i) => i.pc || i.source),
  })
}
export function importCatalogue(d: Library, raw: string, destination?: string) {
  const value = JSON.parse(raw)
  if (value.library) {
    const restored = librariesTable.parse(value.library)
    if (restored.sample !== d.sample) throw Error('Open the matching workspace first.')
    return migrateLibrary(restored)
  }
  if (value.format !== 'print-pc-1') throw Error('Choose a PC catalogue or a library backup.')
  const next = structuredClone(d)
  for (const row of value.files) {
    if (!next.items.some((i) => i.pc === row.pc && i.hash === row.hash)) {
      const prior = next.items.find((i) => i.pc === row.pc)
      const file = item(row.name, row.kind)
      if (prior) {
        file.model = prior.model
        file.links = [...prior.links]
      }
      next.items.push({
        ...file,
        pc: row.pc,
        hash: row.hash,
        thumb: row.thumb,
        tags: row.tags,
        settings: row.settings || '',
      })
    }
  }
  assignLooseItems(next, destination)
  return librariesTable.parse(next)
}
import { transition } from './domains/workshop.domain.ts'
export function pair(sample: boolean, key: string) {
  localStorage.setItem('print-key-' + sample, key.trim())
}
export function paired(sample: boolean) {
  return !!localStorage.getItem('print-key-' + sample)
}
async function post(sample: boolean, route: string, value: unknown) {
  const key = localStorage.getItem('print-key-' + sample)
  if (!key) throw Error('Pair with the PC or use Studio model and Export notes.')
  const response = await fetch('/' + route, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key },
    body: JSON.stringify(value),
    signal: AbortSignal.timeout(60000),
  })
  if (!response.ok) throw Error(await response.text())
  if (!response.headers.get('content-type')?.includes('application/json'))
    throw Error('Open the companion site to pair.')
  return response.json()
}
export async function scan(d: Library, destination?: string) {
  return importCatalogue(d, JSON.stringify(await post(d.sample, 'catalogue', {})), destination)
}
export async function sync(d: Library) {
  const previews = await post(d.sample, 'sync', {
    id: d.id,
    projects: d.projects,
    items: d.items.map(({ body, points, ...rest }) => rest),
  })
  for (const i of d.items) if (previews[i.id]) i.thumb = previews[i.id]
  for (const j of d.jobs) {
    if (j.status !== 'Waiting on this device') continue
    const i = d.items.find((i) => i.id === j.revision)
    if (!i || i.hash !== j.hash) {
      transition(j, 'Paused · revision changed')
      continue
    }
    const r = await post(d.sample, 'job', { job: j, item: i })
    transition(j, r.status)
    if (!r.output) continue
    j.size = r.size
    j.output = r.output
    j.name = r.name
    if (j.action === 'Preview') {
      i.thumb = r.output
      i.points = r.points
    }
    if (j.action === 'Copy original') i.body = r.output
    if (r.hash) {
      const next = item(r.name, 'stl')
      next.model = i.model
      next.body = r.output
      next.hash = r.hash
      next.links = [...i.links]
      next.tags = i.tags
      next.source = i.source
      d.items.push(next)
    }
  }
  return d
}

export class ChatRequestError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function chatRequest<T>(route: string, body: unknown = {}): Promise<T> {
  const response = await fetch('/chat/' + route, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  })
  if (!response.ok) throw new ChatRequestError(response.status, await response.text())
  if (!response.headers.get('Content-Type')?.includes('application/json'))
    throw Error('Open the companion site to use chat.')
  return response.json()
}

export function shareableLibrary(library: Library) {
  return {
    id: library.id,
    sample: library.sample,
    projects: library.projects
      .filter((project) => !project.archived)
      .map(({ id, title, goal, next, parts }) => ({
        id,
        title,
        goal,
        next,
        parts,
      })),
    items: library.items.map(({ id, kind, name, hash, links, pc }) => ({
      id,
      kind,
      name,
      hash,
      links,
      pc,
    })),
  }
}

export function pairingCode() {
  return new URLSearchParams(location.hash.slice(1)).get('pair') || ''
}

export function clearPairingCode() {
  history.replaceState(null, '', location.pathname + location.search)
}

export function getChatValue<T>(key: string): T | undefined {
  try {
    const saved = localStorage.getItem('print-chat-' + key)
    if (saved) return JSON.parse(saved)
  } catch {
    // A corrupt cache cannot replace the live transcript.
  }
}

export function setChatValue(key: string, value: unknown) {
  if (value === undefined) localStorage.removeItem('print-chat-' + key)
  else localStorage.setItem('print-chat-' + key, JSON.stringify(value))
}

export function watchChat(
  id: string,
  receive: (data: Conversation) => void,
  lost: () => void,
  disconnected: () => void,
) {
  const stream = new EventSource('/chat/events?conversation=' + encodeURIComponent(id))
  stream.onmessage = (event) => receive(JSON.parse(event.data))
  stream.onerror = disconnected
  stream.addEventListener('revoked', () => {
    stream.close()
    lost()
  })
  return () => stream.close()
}

export async function getPCModel(
  sample: boolean,
  item: { pc: string; kind: string; hash: string },
) {
  const { pc, kind, hash } = item
  const file = await post(sample, 'model-file', { pc, kind, hash })
  return String(file.body)
}

export async function getChatModel(result: string) {
  const file = await chatRequest<{ body: string }>('result', { result })
  return file.body
}
