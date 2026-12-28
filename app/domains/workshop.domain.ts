import { newId } from '../id.ts'
import type {
  Filament,
  Library,
  Item,
  Job,
  Profile,
  Project,
  Part,
  PrintQueueEntry,
  Printer,
} from '../models/libraries.model.ts'
export const workshopDomain = {
  id: 'workshop',
  name: 'Workshop',
  color: '#14695a',
  x: 320,
  y: 200,
  brief: 'Organise designs and keep the history of each revision.',
  owns: ['saveLibrary'],
} as const
export function part(name = 'Design'): Part {
  return { id: newId(), name, reason: '', quantity: 1 }
}
export function project(title: string, goal = '', next = ''): Project {
  if (!title.trim()) throw Error('Give the project a name.')
  return {
    id: newId(),
    title,
    goal,
    next,
    pinned: false,
    archived: false,
    parts: [part()],
    needsMeasure: false,
    cover: '',
  }
}
// What a project is recognised by: a drawing on a colour, or the person's own picture.
export type Look = { icon: string; colour: string; picture?: string }
export const lookColours = ['Blue', 'Green', 'Purple', 'Orange', 'Yellow', 'Pink']

// The first match wins, so a "car phone holder" is a phone.
const iconWords: [string, string][] = [
  ['hook', 'hook hang hanger hat coat'],
  ['moon', 'bed bedside night sleep'],
  ['headphones', 'headphone headphones headset earbuds'],
  ['phone', 'phone iphone mobile tablet ipad'],
  ['plug', 'cable charger charging plug wire usb'],
  ['drawers', 'storage drawer drawers bin box organiser organizer tray desk shelf'],
  ['camera', 'camera lens gopro webcam tripod'],
  ['game', 'game games controller switch xbox playstation dice'],
  ['robot', 'robot toy figure model dragon'],
  ['paw', 'dog cat pet bird'],
  ['plant', 'plant planter pot garden seed hose'],
  ['bottle', 'bottle soap spray'],
  ['cup', 'cup mug coffee tea coaster kitchen'],
  ['book', 'book bookmark kindle'],
  ['glasses', 'glasses sunglasses'],
  ['key', 'key keys keyring lock'],
  ['clock', 'clock watch timer'],
  ['lamp', 'lamp light shade lantern'],
  ['bike', 'bike bicycle cycle'],
  ['car', 'car van truck headrest dashboard'],
  ['home', 'house home door window wall'],
  ['gift', 'gift present birthday christmas'],
  ['heart', 'heart love wedding'],
  ['clip', 'clip clamp peg'],
  ['cog', 'gear cog bracket mount part spare'],
  ['tool', 'tool tools drill wrench spanner screwdriver workshop'],
]

export function suggestIcon(title: string) {
  const words = title.toLowerCase().split(/[^a-z]+/)
  for (const [icon, names] of iconWords)
    if (names.split(' ').some((name) => words.includes(name))) return icon
  return 'cube'
}

export function projectLook(p: Project): Look {
  // The same project always falls back to the same colour.
  let sum = 0
  for (const letter of p.id) sum += letter.charCodeAt(0)
  return {
    icon: p.icon || suggestIcon(p.title),
    colour: p.colour || lookColours[sum % lookColours.length],
    picture: p.picture,
  }
}

export function setLook(p: Project, look: Look) {
  p.icon = look.icon
  p.colour = look.colour
  delete p.picture
  if (look.picture) p.picture = look.picture
}

// The colour the fewest projects have, so new ones look different.
export function freshColour(d: Library) {
  const used = d.projects.map((p) => projectLook(p).colour)
  const count = (colour: string) => used.filter((one) => one === colour).length
  return [...lookColours].sort((a, b) => count(a) - count(b))[0]
}

export const pinLimit = 4

// Libraries from before 0.7 can have more pins. The extra ones stay in the list below.
export function pinnedProjects(d: Library) {
  return d.projects.filter((p) => p.pinned && !p.archived).slice(0, pinLimit)
}

export function pin(d: Library, p: Project) {
  if (pinnedProjects(d).length >= pinLimit)
    throw Error('Four projects are pinned already. Unpin one first.')
  // A new pin goes after the others, so the ones already there keep their places.
  const others = d.projects.filter((one) => one.id !== p.id)
  const last = others.filter((one) => one.pinned).at(-1)
  p.pinned = true
  if (!last) return
  others.splice(others.indexOf(last) + 1, 0, p)
  d.projects = others
}

export function item(name: string, kind: string, link = ''): Item {
  const links: string[] = []
  if (link) links.push(link)
  return {
    id: newId(),
    model: newId(),
    name,
    kind,
    links,
    source: '',
    tags: '',
    body: '',
    hash: '',
    thumb: '',
    pc: '',
    settings: '',
  }
}
export function assignLooseItems(d: Library, target?: string) {
  const loose = d.items.filter((i) => i.links.length === 0)
  if (!loose.length) return
  let destination = d.projects.find((p) => p.id === target)
  if (!destination)
    destination = d.projects.find((p) => p.title === 'Imported files' && !p.archived)
  if (!destination) {
    destination = project('Imported files')
    d.projects.push(destination)
  }
  for (const i of loose) i.links.push(destination.id)
}

export function printQueue(d: Library): PrintQueueEntry[] {
  if (d.printQueue) return d.printQueue
  const entries: PrintQueueEntry[] = []
  for (const id of d.order) {
    const p = d.projects.find((p) => p.parts.some((a) => a.id === id))
    const a = p?.parts.find((a) => a.id === id)
    if (p && a?.chosen)
      entries.push({
        id,
        project: p.id,
        revision: a.chosen,
        quantity: Math.max(1, Math.trunc(a.quantity)),
      })
  }
  return entries
}

export function updatePrintQueue(d: Library, entries: PrintQueueEntry[]) {
  d.printQueue = entries
  d.order = []
}

export type SlipDetails = Omit<PrintQueueEntry, 'id' | 'project' | 'state' | 'printer'>

function checkSlip(d: Library, project: string, details: SlipDetails) {
  const file = d.items.find((i) => i.id === details.revision)
  if (!file || !isPrintable(file) || !file.links.includes(project))
    throw Error('Choose a model or link from this project.')
  if (!Number.isInteger(details.quantity) || details.quantity < 1)
    throw Error('Print at least one copy.')
}

function rememberFilament(d: Library, details: SlipDetails) {
  if (!details.filament) return
  d.profile.material = details.filament.material
  d.profile.colour = details.filament.colour
}

// The same model can have several slips, such as one in each colour.
export function addSlip(d: Library, p: Project, details: SlipDetails) {
  checkSlip(d, p.id, details)
  const slip: PrintQueueEntry = { ...details, id: newId(), project: p.id }
  updatePrintQueue(d, [...printQueue(d), slip])
  rememberFilament(d, details)
  return slip
}

function findSlip(d: Library, id: string) {
  const slip = printQueue(d).find((entry) => entry.id === id)
  if (!slip) throw Error('This slip is no longer in the queue.')
  return slip
}

export function editSlip(d: Library, id: string, details: SlipDetails) {
  const slip = findSlip(d, id)
  checkSlip(d, slip.project, details)
  updatePrintQueue(
    d,
    printQueue(d).map((entry) => {
      if (entry.id === id) return { ...entry, ...details }
      return entry
    }),
  )
  rememberFilament(d, details)
}

function countPrinting(entries: PrintQueueEntry[]) {
  return entries.filter((entry) => entry.state === 'printing').length
}

// Slips that are printing stay first, so the top of the queue is the place just below them.
export function moveSlip(d: Library, id: string, index: number) {
  const slip = findSlip(d, id)
  if (slip.state === 'printing') return
  const others = printQueue(d).filter((entry) => entry.id !== id)
  const place = Math.min(Math.max(index, countPrinting(others)), others.length)
  others.splice(place, 0, slip)
  updatePrintQueue(d, others)
}

export function setSlipState(
  d: Library,
  id: string,
  state: 'waiting' | 'printing',
  printer?: string,
) {
  const slip: PrintQueueEntry = { ...findSlip(d, id), state }
  delete slip.printer
  if (state === 'printing' && printer) slip.printer = findPrinter(d, printer).id
  const others = printQueue(d).filter((entry) => entry.id !== id)
  others.splice(countPrinting(others), 0, slip)
  updatePrintQueue(d, others)
}

export function removeSlip(d: Library, id: string) {
  updatePrintQueue(
    d,
    printQueue(d).filter((entry) => entry.id !== id),
  )
}

export function restoreSlip(d: Library, slip: PrintQueueEntry, index: number, attempt?: string) {
  d.attempts = d.attempts.filter((a) => a.id !== attempt)
  const entries = printQueue(d).filter((entry) => entry.id !== slip.id)
  entries.splice(index, 0, slip)
  updatePrintQueue(d, entries)
}

export function describeSlip(slip: SlipDetails) {
  const words: string[] = []
  if (slip.filament) words.push(slip.filament.material, slip.filament.colour)
  words.push('×' + slip.quantity)
  if (slip.nozzle) words.push(slip.nozzle + ' mm nozzle')
  if (slip.plate) words.push(slip.plate + ' plate')
  return words.join(' · ')
}

export function describeDefaults(s: Profile) {
  const words: string[] = []
  if (s.material) words.push(s.material)
  if (s.colour) words.push(s.colour)
  if (s.nozzle) words.push(s.nozzle + ' mm nozzle')
  if (s.plate) words.push(s.plate + ' plate')
  return words.join(' · ')
}

// The person says how a print went. The slip leaves the queue and its result joins the history.
export function finishSlip(
  d: Library,
  id: string,
  outcome: 'Successful' | 'Failed',
  notes = '',
  photo = '',
) {
  const slip = findSlip(d, id)
  const p = d.projects.find((project) => project.id === slip.project)
  if (!p) throw Error('Project missing')
  let settings = describeSlip(slip)
  const printer = printers(d).find((one) => one.id === slip.printer)
  if (printer) settings += ' · ' + printer.name
  const attempt = logAttempt(d, p, slip.revision, outcome, settings, notes, photo)
  removeSlip(d, id)
  return attempt
}

export function printAgain(d: Library, slip: PrintQueueEntry) {
  const again: PrintQueueEntry = { ...slip, id: newId(), state: 'waiting' }
  delete again.printer
  updatePrintQueue(d, [...printQueue(d), again])
  moveSlip(d, again.id, 0)
}

function sameFilament(a?: Filament, b?: Filament) {
  return a?.material === b?.material && a?.colour.toLowerCase() === b?.colour.toLowerCase()
}

export function printers(d: Library) {
  return d.profile.printers || []
}

function findPrinter(d: Library, id: string) {
  const printer = printers(d).find((one) => one.id === id)
  if (!printer) throw Error('This printer is no longer in the list.')
  return printer
}

export function addPrinter(d: Library, name: string, shape: string) {
  if (!name.trim()) throw Error('Give the printer a name.')
  const printer: Printer = { id: newId(), name: name.trim(), shape, loaded: [] }
  // Filament noted before there was a printer belongs to the first one.
  if (!printers(d).length) {
    printer.loaded = d.profile.loaded || []
    delete d.profile.loaded
  }
  d.profile.printers = [...printers(d), printer]
  return printer
}

export function editPrinter(d: Library, id: string, name: string, shape: string) {
  const printer = findPrinter(d, id)
  if (!name.trim()) throw Error('Give the printer a name.')
  printer.name = name.trim()
  printer.shape = shape
}

export function removePrinter(d: Library, id: string) {
  d.profile.printers = printers(d).filter((one) => one.id !== id)
  updatePrintQueue(
    d,
    printQueue(d).map((slip) => {
      if (slip.printer !== id) return slip
      const { printer, ...rest } = slip
      return rest
    }),
  )
}

// What one printer holds, or everything that is loaded anywhere.
export function loadedFilament(d: Library, printer?: string) {
  if (printer) return findPrinter(d, printer).loaded
  if (printers(d).length) return printers(d).flatMap((one) => one.loaded)
  return d.profile.loaded || []
}

function setLoaded(d: Library, loaded: Filament[], printer?: string) {
  if (printer) findPrinter(d, printer).loaded = loaded
  else d.profile.loaded = loaded
}

export function loadFilament(d: Library, choice: Filament, printer?: string) {
  const added = { material: choice.material, colour: choice.colour.trim() }
  if (!added.material) throw Error('Pick a filament.')
  if (!added.colour) throw Error('Pick a colour.')
  const loaded = loadedFilament(d, printer)
  if (loaded.some((one) => sameFilament(one, added))) return
  setLoaded(d, [...loaded, added], printer)
}

export function unloadFilament(d: Library, gone: Filament, printer?: string) {
  const left = loadedFilament(d, printer).filter((one) => !sameFilament(one, gone))
  setLoaded(d, left, printer)
}

export function isLoaded(d: Library, slip: PrintQueueEntry, printer?: string) {
  const loaded = loadedFilament(d, printer)
  return !!slip.filament && loaded.some((one) => sameFilament(one, slip.filament))
}

// Count the times somebody has to fetch a filament that isn't in any printer.
function countSwaps(d: Library, entries: PrintQueueEntry[]) {
  let swaps = 0
  let fetched: Filament | undefined
  for (const slip of entries) {
    if (!slip.filament || isLoaded(d, slip)) continue
    if (!fetched || !sameFilament(fetched, slip.filament)) swaps++
    fetched = slip.filament
  }
  return swaps
}

// Loaded filament first, then the rest by filament. Each group keeps the order it had.
function grouped(d: Library) {
  const entries = printQueue(d)
  const printing = entries.filter((slip) => slip.state === 'printing')
  const waiting = entries.filter((slip) => slip.state !== 'printing')
  const ready = waiting.filter((slip) => isLoaded(d, slip))
  const rest = waiting.filter((slip) => !isLoaded(d, slip))
  const groups: PrintQueueEntry[][] = []
  for (const slip of rest) {
    const group = groups.find((one) => sameFilament(one[0].filament, slip.filament))
    if (group) group.push(slip)
    else groups.push([slip])
  }
  return [...printing, ...ready, ...groups.flat()]
}

export function savedChanges(d: Library) {
  return countSwaps(d, printQueue(d)) - countSwaps(d, grouped(d))
}

export function groupByFilament(d: Library) {
  updatePrintQueue(d, grouped(d))
}

export type Stage = 'printing' | 'queued' | 'measure' | 'model' | 'idea'

export function projectStage(d: Library, p: Project): { stage: Stage; place: number } {
  const entries = printQueue(d)
  const place = entries.findIndex((entry) => entry.project === p.id) + 1
  if (place && entries[place - 1].state === 'printing') return { stage: 'printing', place }
  if (place) return { stage: 'queued', place }
  if (p.needsMeasure) return { stage: 'measure', place }
  if (d.items.some((i) => i.links.includes(p.id) && isModel(i))) return { stage: 'model', place }
  return { stage: 'idea', place }
}

export function addMeasurement(d: Library, p: Project, size: string) {
  if (!size.trim()) throw Error('Enter a size.')
  d.items.unshift(item(size.trim(), 'Measurement', p.id))
  p.needsMeasure = false
}

export function validate(d: Library) {
  const ids = new Set<string>()
  const parts = d.projects.flatMap((p) => p.parts)
  for (const row of [
    ...parts,
    ...d.projects,
    ...d.items,
    ...d.jobs,
    ...d.attempts,
    ...d.simulations,
  ]) {
    if (ids.has(row.id)) throw Error('Repeated ID')
    ids.add(row.id)
  }
  for (const i of d.items) {
    if (!i.links.length) throw Error('Save the item in a project.')
    for (const link of i.links)
      if (!d.projects.some((p) => p.id === link)) throw Error('Project missing')
  }
  const queueIds = new Set<string>()
  for (const entry of d.printQueue || []) {
    if (queueIds.has(entry.id)) throw Error('Repeated print queue entry.')
    queueIds.add(entry.id)
    if (
      !d.items.some(
        (i) => i.id === entry.revision && isPrintable(i) && i.links.includes(entry.project),
      )
    )
      throw Error('Remove this model from the print queue before unlinking it.')
  }
  if (new Set(printers(d).map((one) => one.id)).size !== printers(d).length)
    throw Error('Repeated printer.')
  for (const p of d.projects)
    for (const a of p.parts)
      if (
        a.chosen &&
        !d.items.some((i) => i.id === a.chosen && i.links.includes(p.id) && isModel(i))
      )
        throw Error('Change the chosen design first.')
  if (new Set(d.order).size !== d.order.length) throw Error('Repeated shortlist entry.')
  for (const attempt of d.attempts) {
    if (!d.projects.some((p) => p.id === attempt.project)) throw Error('Attempt project missing.')
    if (
      attempt.previous &&
      !d.attempts.some(
        (a) =>
          a.id === attempt.previous &&
          a.revision === attempt.revision &&
          a.project === attempt.project,
      )
    )
      throw Error('Retry does not match its original.')
  }
  for (const id of d.order)
    if (!parts.some((a) => a.id === id && a.chosen)) throw Error('Choose a design first.')
  for (const r of [...d.attempts, ...d.jobs, ...d.simulations])
    if (!d.items.some((i) => i.id === r.revision)) throw Error('Revision missing')
}
export function isViewableModel(item: Item) {
  if (item.points?.length) return true
  return !!(item.body || item.pc) && ['stl', 'obj', '3mf'].includes(item.kind)
}

// A web link, such as a MakerWorld page, can stand in for a file on an order slip.
export function isPrintable(i: Item) {
  return isModel(i) || (i.kind === 'Link' && /^https?:\/\//i.test(i.source))
}

// A web page goes by its site's name, such as makerworld.com. A file goes by its own.
export function printName(i: Item) {
  if (isModel(i) || !isPrintable(i)) return i.name
  try {
    return new URL(i.source).hostname.replace(/^www\./, '')
  } catch {
    return i.name
  }
}

export function isModel(i: Item) {
  return ['stl', 'obj', '3mf', 'step', 'stp'].includes(i.kind)
}
export function choose(p: Project, a: Part, i: Item, reason = '') {
  if (!i.links.includes(p.id) || !isModel(i)) throw Error('Choose a model from this project.')
  a.chosen = i.id
  a.reason = reason
}
export function matches(d: Library, i: Item, q: string, filter: string) {
  const related = d.projects.filter((p) => i.links.includes(p.id)).map((p) => p.title)
  if (
    ![i.name, i.kind, i.tags, i.source, i.pc, ...related]
      .join(' ')
      .toLowerCase()
      .includes(q.toLowerCase())
  )
    return false
  if (filter === 'Duplicates')
    return !!i.hash && d.items.some((other) => other.id !== i.id && other.hash === i.hash)
  if (filter === 'Models') return isModel(i)
  if (filter === 'PC only') return !!i.pc && !i.body
  if (filter === 'Images') return !!i.thumb
  return filter === 'All' || filter === i.kind
}
export function locationOf(i: Item) {
  if (i.body) return 'Local copy'
  if (i.pc) return 'PC only'
  if (i.source) return 'Link'
  return 'Local note'
}
export function readiness(p: Project, a: Part) {
  if (!a.chosen) return 'Need a model'
  if (p.needsMeasure) return 'Need a measurement'
  return 'Ready to review in Studio'
}
export function move(d: Library, id: string, index: number) {
  if (!d.order.includes(id) || index < 0 || index >= d.order.length) return
  d.order.splice(d.order.indexOf(id), 1)
  d.order.splice(index, 0, id)
}
export function summary(d: Library, p: Project) {
  const lines = [p.title, p.goal, 'Next step: ' + p.next]
  for (const a of p.parts) {
    const i = d.items.find((x) => x.id === a.chosen)
    lines.push(a.name + ' × ' + a.quantity + ' · ' + readiness(p, a))
    if (i) lines.push(i.name + ' · ' + i.id + ' · ' + i.hash, a.reason)
  }
  for (const i of d.items.filter((x) => x.links.includes(p.id)))
    lines.push([i.kind, i.name, i.source, i.tags].join(' '))
  return lines.join('\n')
}
export function queue(d: Library, i: Item, action: string, parameter = '') {
  const status = 'Waiting on this device'
  const j: Job = {
    id: newId(),
    action,
    parameter,
    hash: i.hash,
    revision: i.id,
    settings: { ...d.profile },
    status,
    history: [new Date().toISOString() + ' · ' + status],
    name: '',
    output: '',
  }
  d.jobs.unshift(j)
  return j
}
export function transition(j: Job, status: string) {
  j.status = status
  j.history.push(new Date().toISOString() + ' · ' + status)
}
export function logAttempt(
  d: Library,
  p: Project,
  revision: string,
  outcome: string,
  settings: string,
  notes: string,
  photo = '',
  previous?: string,
) {
  const prior = d.attempts.find((a) => a.id === previous)
  if (previous && (!prior || prior.revision !== revision || prior.project !== p.id))
    throw Error('Repeat the original revision.')
  if (
    !d.items.some((i) => i.id === revision && isPrintable(i) && (prior || i.links.includes(p.id)))
  )
    throw Error('Choose a project model first.')
  if (!['Failed', 'Successful', 'Stopped'].includes(outcome))
    throw Error('Select the actual outcome.')
  const record = {
    id: newId(),
    project: p.id,
    revision,
    outcome,
    settings,
    notes,
    photo,
    time: new Date().toISOString(),
    previous,
  }
  d.attempts.unshift(record)
  return record
}
export const profiles: Record<string, string> = {
  'Custom compact': '180x180x180',
  'Custom standard': '256x256x256',
}
export function preflight(s: Profile, size?: number[]) {
  const issues: string[] = []
  if (!Object.hasOwn(profiles, s.printer)) issues.push('Select a printer profile')
  else if (profiles[s.printer] !== s.volume) issues.push('Profile volume mismatch')
  if (!['0.2', '0.4', '0.6', '0.8'].includes(s.nozzle)) issues.push('Select a nozzle')
  if (!s.plate.trim()) issues.push('Enter a plate')
  if (!s.material.trim()) issues.push('Enter material')
  if (
    size &&
    size.some((v, index) => !Number.isFinite(v) || v <= 0 || v > Number(s.volume.split('x')[index]))
  )
    issues.push('Model exceeds profile or has invalid dimensions')
  return issues
}
