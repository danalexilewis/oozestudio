import { slice } from './slicer.mjs'
import { preflight } from '../app/domains/workshop.domain.ts'
import fs from 'node:fs'
import path from 'node:path'
import { mesh, preview, reduced, hash, uri, stl, block } from './geometry.mjs'
export function workspace(folder, root) {
  fs.mkdirSync(folder, { recursive: true, mode: 0o700 })
  const file = path.join(folder, 'state.json')
  let state = { jobs: {}, libraries: {} }
  if (fs.existsSync(file)) state = JSON.parse(fs.readFileSync(file))
  function save() {
    fs.writeFileSync(file + '.tmp', JSON.stringify(state), { mode: 0o600 })
    fs.renameSync(file + '.tmp', file)
  }
  function lookup(id) {
    if (!/^[a-f0-9-]{36}$/.test(id)) throw Error('Invalid ID')
    return id
  }
  function bytes(i, limit = Infinity) {
    if (i.pc) {
      if (!root) throw Error('Catalogue folder unavailable')
      const file = fs.realpathSync(path.resolve(root, i.pc))
      if (!file.startsWith(fs.realpathSync(root) + path.sep)) throw Error('Outside catalogue')
      if (fs.statSync(file).size > limit)
        throw Error('This model is too large for the browser. Open the original on the PC.')
      return fs.readFileSync(file)
    }
    if (!i.body) throw Error('Missing file')
    return Buffer.from(i.body.split(',')[1], 'base64')
  }
  function run(j, i) {
    lookup(j.id)
    const signature = JSON.stringify([j.revision, j.hash, j.action, j.parameter, j.settings])
    const prior = state.jobs[j.id]
    if (prior) {
      if (prior.signature !== signature) throw Error('Job changed. Review and request again.')
      return prior.result
    }
    let result = { status: 'Review', output: '', name: '' }
    try {
      if (!i || i.id !== j.revision || i.hash !== j.hash) throw Error('Changed revision')
      const source = bytes(i)
      if (hash(source) !== j.hash) throw Error('File changed on PC')
      if (j.action === 'Copy original') {
        result = {
          name: i.name,
          output: uri(source, 'application/octet-stream'),
          status: 'Review output',
        }
      } else {
        const { object, size } = mesh(source, i.kind)
        if (j.action === 'Preview') {
          result.points = reduced(object)
          result.output = preview(object)
          result.name = 'preview.svg'
        } else if (j.action === 'Convert to STL' || j.action === 'Block template') {
          let model = object
          if (j.action === 'Block template') {
            if (!i.tags.split(/[, ]+/).includes('block-template'))
              throw Error('Select a block-template design')
            model = block(Number(j.parameter))
          }
          const out = stl(model)
          result.output = uri(out, 'model/stl')
          result.name = 'revision-' + j.id + '.stl'
          result.hash = hash(out)
        } else if (j.action === 'Slice') {
          result.output = slice(source, i.kind, size, j.settings)
          result.name = 'review.gcode'
        } else if (j.action === 'Prepare') {
          const errors = preflight(j.settings, size)
          if (errors.length) throw Error(errors.join(' · '))
          result.output = uri(source, 'application/octet-stream')
          result.name = i.name
        } else throw Error('Unsupported request')
        result.size = size
        result.status = 'Review output'
      }
    } catch (e) {
      result.status = 'Paused · ' + e.message
    }
    state.jobs[j.id] = { signature, result }
    save()
    return result
  }
  function sync(library) {
    const id = lookup(library.id)
    const old = state.libraries[id]
    const previews = old?.previews || {}
    state.libraries[id] = {
      projects: library.projects,
      items: library.items.map(({ body, ...i }) => i),
      previews,
    }
    save()
    return previews
  }
  function projects() {
    return Object.entries(state.libraries).flatMap(([library, d]) =>
      d.projects.map(({ id, title }) => ({ library, id, title })),
    )
  }
  function read(library, id) {
    const d = state.libraries[lookup(library)]
    const project = d?.projects.find((p) => p.id === id)
    if (!project) throw Error('Sync the project first.')
    return {
      project,
      items: d.items.filter((i) => i.links.includes(id)).map(({ thumb, ...i }) => i),
    }
  }
  function request(library, id, revision) {
    const i = read(library, id).items.find((i) => i.id === revision)
    if (!i?.pc) throw Error('Select a PC catalogue model.')
    const result = run({ id: crypto.randomUUID(), revision, hash: i.hash, action: 'Preview' }, i)
    if (result.output) {
      state.libraries[library].previews[revision] = result.output
      save()
    }
    return result
  }
  function modelFile(input) {
    if (
      typeof input.pc !== 'string' ||
      !['stl', 'obj', '3mf'].includes(input.kind) ||
      path.extname(input.pc).slice(1).toLowerCase() !== input.kind
    )
      throw Error('Choose a supported model in the PC catalogue.')
    const source = bytes(input, 48 * 1024 * 1024)
    if (hash(source) !== input.hash)
      throw Error('This file changed on the PC. Re-import the folder to view its new revision.')
    return { body: uri(source, 'application/octet-stream') }
  }

  return { run, sync, projects, read, request, modelFile }
}
