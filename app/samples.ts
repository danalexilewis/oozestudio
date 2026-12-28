import { empty } from './storage.ts'
import { project, part, item, choose, logAttempt, addSlip } from './domains/workshop.domain.ts'
import { attachment } from './client.ts'

// Each filled square is a 5 mm cube. Only exterior faces go into the STL.
export function solid(rows: string[], depth = 3, scaleX = (x: number) => x) {
  let text = 'solid example\n'
  const cells = new Set<string>()
  for (const [y, row] of rows.entries())
    for (const [x, char] of [...row].entries()) {
      if (char === '#')
        for (let z = 0; z < depth; z++) cells.add([x, rows.length - y - 1, z].join())
    }
  for (const cell of cells) {
    const origin = cell.split(',').map(Number)
    for (let axis = 0; axis < 3; axis++)
      for (const sign of [-1, 1]) {
        const normal = [0, 0, 0]
        normal[axis] = sign
        const neighbour = [...origin]
        neighbour[axis] += sign
        if (cells.has(neighbour.join())) continue
        let corners = [0, 1, 3, 0, 3, 2]
        if (sign < 0) corners = corners.reverse()
        for (const [index, c] of corners.entries()) {
          if (index % 3 === 0) text += 'facet normal ' + normal.join(' ') + '\nouter loop\n'
          const point = [...origin]
          if (sign > 0) point[axis]++
          point[(axis + 1) % 3] += c & 1
          point[(axis + 2) % 3] += c >> 1
          const coordinates = point.map((value) => value * 5)
          coordinates[0] = scaleX(coordinates[0])
          text += 'vertex ' + coordinates.join(' ') + '\n'
          if (index % 3 === 2) text += 'endloop\nendfacet\n'
        }
      }
  }
  return text + 'endsolid example\n'
}
export const hook = [
  '#####',
  '#   #',
  '#   #',
  '    #',
  '    #',
  '    #   #',
  '    #   #',
  '    #####',
]
export const deepHook = [...hook.slice(0, 4), '    #', ...hook.slice(4)]
export function hookVariant(opening: number, deep: boolean) {
  let shape = hook
  if (deep) shape = deepHook
  return solid(shape, 3, (x) => {
    if (x <= 5) return x
    if (x >= 20) return x + opening - 15
    return 5 + ((x - 5) * opening) / 15
  })
}
const drawings = [
  'M49 73V46Q49 27 70 27T91 46V103Q91 124 114 124T137 103V91',
  'M53 112H145L126 130H48L76 43H125L105 111M72 87H111',
  'M40 60L94 34L155 55L101 83Z M40 60V107L101 135L155 107V55M101 83V135M59 83L80 93',
  'M50 119H145V101H90L115 33H84Z M131 52L103 105',
  'M49 119V89Q49 69 66 69H129Q148 69 148 89V119M78 69V49M119 69V49M66 48V27H132V48Z',
]
const filament = ['#ff7a4d', '#2f8fd6', '#2fa86b', '#8a63d8', '#f2b632']

// A flat drawing with a thick outline, like a step in an instruction leaflet.
export function illustration(index: number) {
  const art = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">
      <g transform="translate(79 22) scale(.86)" fill="none" stroke-linejoin="round" stroke-linecap="round">
        <path d="${drawings[index]}" stroke="#17212e" stroke-width="21"/>
        <path d="${drawings[index]}" stroke="${filament[index]}" stroke-width="13"/>
        <path d="${drawings[index]}" transform="translate(-2 -2)" stroke="white" stroke-opacity=".55" stroke-width="3"/>
      </g>
    </svg>`
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(art)
}

export function refreshIllustration(cover: string) {
  if (!cover.startsWith('data:image/svg+xml')) return cover
  const index = drawings.findIndex((drawing) => cover.includes(encodeURIComponent(drawing)))
  if (index < 0) return cover
  return illustration(index)
}
export async function samples() {
  const d = empty(true)
  const h = project(
    'Headrest hat hook',
    'Hang my hat behind the seat without crushing it.',
    'Measure the headrest post',
  )
  h.pinned = true
  h.needsMeasure = true
  const phone = project(
    'Car phone holder',
    'Hold the phone with its case on.',
    'Check the width with the case on',
  )
  const desk = project(
    'Studio and desk storage',
    'Keep small tools together.',
    'Choose a bin size and quantity',
  )
  const cradle = project(
    'Bedside phone cradle',
    'Charge overnight on the nightstand.',
    'Find a design with charging clearance',
  )
  d.projects = [h, phone, desk, cradle]
  d.projects.forEach((p, index) => {
    p.cover = illustration(index)
    p.icon = ['hook', 'phone', 'drawers', 'moon'][index]
    p.colour = ['Blue', 'Green', 'Purple', 'Orange'][index]
  })
  async function model(index: number, name: string, shape: string[]) {
    const p = d.projects[index]
    const i = await attachment(new File([solid(shape)], name, { type: 'model/stl' }), p.id)
    i.tags = 'Sample · ' + p.title
    const squares = shape
      .flatMap((row, y) =>
        [...row].map((cell, x) => {
          if (cell !== '#') return ''
          return '<rect x="' + x + '" y="' + y + '" width="1.04" height="1.04" fill="#235448"/>'
        }),
      )
      .join('')
    i.thumb =
      'data:image/svg+xml;charset=utf-8,' +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 ' +
          (Math.max(...shape.map((row) => row.length)) + 2) +
          ' ' +
          (shape.length + 2) +
          '">' +
          squares +
          '</svg>',
      )
    d.items.push(i)
    return i
  }
  const first = await model(0, '001.stl', hook)
  await model(0, 'deep-hook.stl', deepHook)
  choose(h, h.parts[0], first, 'The shorter drop keeps the hat off the seat.')
  await model(1, 'stand.stl', ['   #', '  ##', ' ## #', '#####'])
  desk.parts = [part('Bin'), part('Label clip')]
  choose(
    desk,
    desk.parts[0],
    await model(2, 'bin.stl', ['#    #', '#    #', '######']),
    'Wide opening',
  )
  choose(
    desk,
    desk.parts[1],
    await model(2, 'clip.stl', ['####', '#  #', '#']),
    'Slides over the rim',
  )
  desk.parts[0].quantity = 2
  desk.parts[1].quantity = 4
  for (const a of desk.parts) {
    const model = d.items.find((i) => i.id === a.chosen)
    if (model)
      addSlip(d, desk, {
        revision: model.id,
        quantity: a.quantity,
        filament: { material: 'PLA', colour: 'Green' },
      })
  }
  const seat = item('Seat reference · sample illustration', 'Sketch', h.id)
  seat.thumb = illustration(4)
  const sketch = item('Bin sketch', 'Sketch', desk.id)
  sketch.thumb = desk.cover
  d.items.push(
    seat,
    sketch,
    item('Keep the case on when measuring.', 'Note', phone.id),
    item('Leave a cable channel below the phone.', 'ChatGPT excerpt', cradle.id),
  )
  const failed = logAttempt(
    d,
    h,
    first.id,
    'Failed',
    'Sample · PLA, 2 walls',
    'Example · cracked at the bend.',
  )
  logAttempt(
    d,
    h,
    first.id,
    'Successful',
    'Sample · PLA, 4 walls',
    'Example · increased the walls. Held the hat.',
    '',
    failed.id,
  )
  return d
}
