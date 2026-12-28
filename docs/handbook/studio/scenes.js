// Each film is one function that draws a single moment as SVG. `on(line)` goes from 0 to 1 as
// that line of the script begins, so the pictures follow the words however long they take.
const ink = '#17212e'
const paper = '#e3f1f9'
const yellow = '#ffd23f'
const sky = '#8fd0f5'
const mint = '#93dcb4'
const coral = '#ff9a76'
const lilac = '#cdb5f5'
const white = '#ffffff'
const grey = '#c6d3dd'

function clamp(value) {
  return Math.min(1, Math.max(0, value))
}
function ease(value) {
  const p = clamp(value)
  return 1 - Math.pow(1 - p, 3)
}
function between(a, b, p) {
  return a + (b - a) * p
}
// Seen only on the way.
function moving(p) {
  return Number(p > 0 && p < 1)
}
function group(x, y, content, { scale = 1, opacity = 1, turn = 0 } = {}) {
  if (opacity <= 0.001 || scale <= 0.001) return ''
  return `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${scale})" opacity="${opacity}">${content}</g>`
}
// Arrives with a small bounce in size.
function pop(x, y, p, content, options = {}) {
  return group(x, y, content, { ...options, opacity: clamp(p * 2), scale: between(0.7, 1, p) })
}
function box(w, h, fill, radius = 18, extra = '') {
  return `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${radius}" fill="${fill}" stroke="${ink}" stroke-width="5" ${extra}/>`
}
function words(text, y = 9, size = 26, extra = '') {
  return `<text text-anchor="middle" y="${y}" font-size="${size}" fill="${ink}" ${extra}>${text}</text>`
}
function line(d, extra = '') {
  return `<path d="${d}" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`
}
function tag(text, fill, w = 200) {
  return box(w, 58, fill, 14) + words(text)
}
function blob(mood = 'happy', fill = yellow) {
  const faces = {
    happy: 'M50 78v3M78 78v3M53 90q11 10 22 0',
    asleep: 'M46 80q4 4 8 0M74 80q4 4 8 0M59 92h10',
    worried: 'M50 78v3M78 78v3M55 94q9-8 18 0',
  }
  return `<g transform="translate(-64 -72)" stroke="${ink}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"><path d="M60 34h8c0 14 4 19 15 25 14 8 21 18 21 30 0 11-8 17-18 17H42c-10 0-18-6-18-17 0-12 7-22 21-30 11-6 15-11 15-25Z" fill="${fill}"/><path d="${faces[mood]}" fill="none"/></g>`
}
function hook() {
  return (
    line('M0 -26v34a16 16 0 1 1 -32 0v-8', 'stroke-width="9"') +
    `<circle cy="-34" r="9" fill="${white}" stroke="${ink}" stroke-width="5"/>`
  )
}
function cube(fill = yellow) {
  return (
    `<path d="m0-34 32 18v34L0 36l-32-18v-34Z" fill="${fill}" stroke="${ink}" stroke-width="5" stroke-linejoin="round"/>` +
    line('M-32-16 0 2l32-18M0 2v34')
  )
}
function photo() {
  return box(76, 58, sky, 10) + line('M-32 20l20-22 16 16 10-10 18 16')
}
function ruler() {
  return box(96, 34, lilac, 6) + line('M-32-15v12M-16-15v18M0-15v12M16-15v18M32-15v12')
}
function spool(fill) {
  return `<circle r="24" fill="${fill}" stroke="${ink}" stroke-width="5"/><circle r="8" fill="${white}" stroke="${ink}" stroke-width="5"/>`
}
function tick(fill = mint) {
  return (
    `<circle r="30" fill="${fill}" stroke="${ink}" stroke-width="5"/>` + line('M-12 1l9 9 16-18')
  )
}
function cross(fill = coral) {
  return (
    `<circle r="30" fill="${fill}" stroke="${ink}" stroke-width="5"/>` +
    line('M-10-10 10 10M10-10-10 10')
  )
}
function printer(progress) {
  const height = 64 * progress
  let outline = 0
  if (height > 3) outline = 5
  let sway = Math.sin(progress * 40) * 28
  if (progress >= 1) sway = 0
  return (
    box(230, 230, white, 22) +
    `<rect x="-82" y="-78" width="164" height="152" rx="10" fill="${paper}" stroke="${ink}" stroke-width="5"/>` +
    `<rect x="-34" y="${58 - height}" width="68" height="${height}" rx="6" fill="${yellow}" stroke="${ink}" stroke-width="${outline}"/>` +
    line('M-60 60H60') +
    group(
      sway,
      30 - height,
      `<path d="M-14-22h28v14L6 4H-6l-8-12Z" fill="${coral}" stroke="${ink}" stroke-width="5" stroke-linejoin="round"/>`,
    )
  )
}
function computer(screen, w = 380) {
  return (
    box(w, 250, white, 20) +
    `<rect x="${-w / 2 + 18}" y="-107" width="${w - 36}" height="214" rx="8" fill="${paper}" stroke="${ink}" stroke-width="4"/>` +
    line('M-50 160H50M0 125v35') +
    screen
  )
}
function phone(screen) {
  return (
    box(170, 310, white, 30) +
    `<rect x="-68" y="-128" width="136" height="246" rx="10" fill="${paper}" stroke="${ink}" stroke-width="4"/>` +
    line('M-14 137h28') +
    screen
  )
}
function tile(fill, mark, p = 1) {
  return group(0, 0, box(58, 58, fill, 14) + group(0, 0, mark, { scale: 0.62 }), {
    scale: p,
    opacity: clamp(p * 2),
  })
}

const films = {
  print({ on }) {
    const away = on(2)
    const card = pop(
      between(640, 330, away),
      270,
      on(0),
      box(330, 330, white, 24) +
        `<path d="M-162-138a24 24 0 0 1 24-24h276a24 24 0 0 1 24 24V-20h-324Z" fill="${sky}" stroke="${ink}" stroke-width="5"/>` +
        group(6, -84, hook()) +
        words('Hat hook', 32, 32) +
        group(-96, 100, cube(), { scale: 0.9 * on(1, 0.3) }) +
        group(4, 100, ruler(), { scale: 0.9 * on(1, 1.1) }) +
        group(104, 100, photo(), { scale: 0.9 * on(1, 1.9) }),
    )
    const slipX = between(330, 700, on(2, 0.4))
    const slip = group(
      slipX,
      270,
      box(250, 300, white, 16) +
        `<path d="M-122-86v-46a14 14 0 0 1 14-14h216a14 14 0 0 1 14 14v46Z" fill="${yellow}" stroke="${ink}" stroke-width="5"/>` +
        words('Order slip', -107) +
        words('Hat hook', -42, 28) +
        group(-66, 26, spool(coral), { scale: on(3, 0.2) }) +
        group(34, 26, words('PETG', 9, 28), { opacity: on(3, 0.2) }) +
        group(0, 100, words('2 copies', 9, 28), { opacity: on(3, 1.2) }),
      {
        opacity: clamp(on(2, 0.4) * 3),
        turn: between(-6, 0, on(2, 0.4)),
        scale: between(0.6, 1, on(2, 0.4)),
      },
    )
    const machine = pop(1050, 270, on(4), printer(on(4, 0.8, 3)))
    const result = pop(1050, 440, on(5), tick())
    const note = pop(330, 480, on(5, 0.9), tag('Worked: PETG, 0.2 mm', mint, 330))
    return slip + card + machine + result + note
  },

  places({ on }) {
    const off = on(4) - on(5)
    let serverMood = 'happy'
    let serverColour = yellow
    if (off > 0.5) {
      serverMood = 'asleep'
      serverColour = grey
    }
    const desktop = pop(
      400,
      250,
      on(0),
      computer(
        group(-70, -8, tile(sky, hook())) +
          group(0, -8, tile(mint, cube(white))) +
          words('Library', 74, 24) +
          `<rect x="-172" y="-107" width="344" height="214" rx="8" fill="${ink}" opacity="${off * 0.86}"/>`,
      ),
    )
    const server = pop(
      180,
      440,
      on(1, 1.4),
      group(0, 0, blob(serverMood, serverColour)) +
        group(0, 70, tag('Server', white, 130), { scale: 0.85 }),
    )
    const mobile = pop(
      1010,
      260,
      on(0, 0.5),
      phone(
        group(0, 0, group(-32, -50, tile(sky, hook())) + words('Library', 74, 24), {
          opacity: on(3, 1.2),
        }) + group(32, -50, tile(coral, cube(white), on(5, 1.2))),
      ),
    )
    const reach = on(2)
    const tunnel = group(
      0,
      0,
      `<path d="M610 250H905" stroke="${ink}" stroke-width="58" stroke-linecap="round" stroke-dasharray="${295 * reach} 600"/>` +
        `<path d="M610 250H905" stroke="${lilac}" stroke-width="46" stroke-linecap="round" stroke-dasharray="${295 * reach} 600"/>` +
        group(757, 259, words('Tailscale', 0, 26), { opacity: on(2, 0.5) }),
      { opacity: clamp(reach * 3) * (1 - off * 0.65) },
    )
    const parcel = on(3, 0.2, 1.2)
    const travelling = group(between(600, 930, parcel), 190, tile(yellow, cube(white)), {
      opacity: moving(parcel),
    })
    const summary = on(6, 0.4, 1.6)
    const back = group(
      between(930, 600, summary),
      190,
      box(66, 46, white, 8) + line('M-18-8h36M-18 6h22'),
      { opacity: moving(summary) },
    )
    const labels =
      pop(1010, 470, on(5), tag('Phone’s library', coral, 250)) +
      pop(470, 470, on(5, 0.3), tag('PC’s library', sky, 220))
    const apart = pop(740, 470, on(6, 1.8), words('≠', 18, 60))
    return tunnel + desktop + server + mobile + travelling + back + labels + apart
  },

  layers({ on }) {
    const slabs = [
      { name: 'Records', note: 'what you saved', fill: lilac, line: 1 },
      { name: 'Rules', note: 'what makes sense', fill: mint, line: 2 },
      { name: 'Requests', note: 'what can be asked', fill: sky, line: 3 },
      { name: 'Screens', note: 'what you see', fill: yellow, line: 4 },
    ]
    const height = 84
    const floor = 500
    const hidden = on(1, -0.4, 0.4)
    let drawn = line('M190 547H1090', 'stroke-width="8"')
    // A plain print first, then the same shape with names on its layers.
    for (let i = 0; i < 8; i++) {
      const p = on(0, 0.4 + i * 0.28, 0.25)
      drawn += group(
        640,
        524 - i * 42,
        `<rect x="${-380 * p}" y="-20" width="${760 * p}" height="40" rx="20" fill="${yellow}" stroke="${ink}" stroke-width="5"/>`,
        { opacity: clamp(p * 4) * (1 - hidden) },
      )
    }
    slabs.forEach((slab, i) => {
      const p = on(slab.line, 0, 0.8)
      drawn += group(
        640,
        floor - i * height,
        `<rect x="${-380 * p}" y="-42" width="${760 * p}" height="84" rx="42" fill="${slab.fill}" stroke="${ink}" stroke-width="5"/>` +
          group(
            0,
            0,
            `<text x="-330" y="11" font-size="34" fill="${ink}">${slab.name}</text><text x="330" y="9" font-size="25" font-weight="600" text-anchor="end" fill="${ink}">${slab.note}</text>`,
            { opacity: on(slab.line, 0.4) },
          ),
        { opacity: clamp(p * 4) },
      )
    })
    let nozzleX = 1130
    let nozzleY = 130
    for (const slab of slabs) {
      const p = on(slab.line, 0, 0.8)
      if (p > 0 && p < 1) {
        nozzleX = between(640, 1020, p)
        nozzleY = floor - slabs.indexOf(slab) * height - 60
      }
    }
    drawn += group(
      nozzleX,
      nozzleY,
      `<path d="M-24-44h48v26L9 0H-9l-15-18Z" fill="${coral}" stroke="${ink}" stroke-width="5" stroke-linejoin="round"/>`,
      { opacity: 1 - on(5) },
    )
    const fall = on(5, 0.5, 2.4)
    const refused = on(6, 0.3, 1.2)
    let y = between(150, floor, fall)
    let mood = 'happy'
    let show = clamp(on(5) * 2)
    if (on(6) > 0) {
      y = between(150, floor - height * 1.6, refused)
      if (refused > 0.95) mood = 'worried'
      show = 1
    }
    drawn += group(640, y, group(0, 0, blob(mood)), { scale: 0.95, opacity: show })
    drawn += pop(640, floor + 0, on(5, 2.9) * (1 - on(6, -0.2, 0.2)), group(100, 0, tick()))
    drawn += pop(750, floor - height * 1.6, on(6, 1.4), cross())
    return drawn
  },

  helper({ on }) {
    const project = pop(
      250,
      280,
      on(0),
      box(300, 340, white, 24) +
        words('Hat hook', -124, 30) +
        group(0, -18, group(6, 6, hook(), { scale: 1.7 })) +
        pop(0, 118, on(3, 1.6), tag('Still chosen', mint, 210)),
    )
    const helper = pop(660, 290, on(0, 0.6), group(0, 0, blob('happy', lilac), { scale: 1.9 }))
    const names = ['Read', 'Preview', 'Draft']
    const tools = names
      .map((name, i) => pop(510 + i * 160, 70, on(1, 1 + i * 0.7), tag(name, yellow, 145)))
      .join('')
    const kept = ['Other projects', 'Your files', 'Your keys']
      .map((name, i) =>
        pop(
          1060,
          190 + i * 84,
          on(2, 0.4 + i * 0.6) * (1 - on(3, -0.3, 0.3)),
          tag(name, grey, 250) + group(125, -28, cross(), { scale: 0.6 }),
        ),
      )
      .join('')
    const draft = pop(
      between(660, 1040, on(3)),
      270,
      on(3) * (1 - on(5, -0.3, 0.3)),
      box(250, 280, white, 20, 'stroke-dasharray="14 12"') +
        words('Draft', -88, 28) +
        group(6, 12, hook(), { scale: 1.7 }) +
        words('16 mm', 116, 26),
    )
    const eye = pop(
      1040,
      460,
      on(4) * (1 - on(5, -0.3, 0.3)),
      group(-75, 0, tick()) + group(0, 0, words('or', 9, 28)) + group(75, 0, cross()),
    )
    const extra = pop(
      990,
      70,
      on(5, 0.4),
      box(145, 58, coral, 14, 'stroke-dasharray="10 9"') + words('+ Yours'),
    )
    return project + helper + tools + kept + draft + eye + extra
  },

  change({ on }) {
    const keep = on(4, 0.3)
    const speech = pop(
      640,
      200,
      on(0) * (1 - on(1, -0.3, 0.3)),
      box(620, 190, white, 30) +
        `<path d="M-120 92l-20 56 80-56Z" fill="${white}" stroke="${ink}" stroke-width="5" stroke-linejoin="round"/><path d="M-116 88h54v10h-54Z" fill="${white}"/>` +
        words('“Warn me when a spool', -10, 34) +
        words('is nearly empty.”', 36, 34),
    )
    const start = on(1)
    const main =
      group(
        0,
        0,
        `<path d="M120 400H${between(120, 1160, on(1, 0, 1.2))}" stroke="${ink}" stroke-width="12" stroke-linecap="round"/>`,
        { opacity: clamp(start * 3) },
      ) + pop(200, 400, start, group(0, 0, blob('happy')) + words('The real one', 88, 26))
    const reach = on(1, 0.8, 1.6)
    const back = on(4, 0.6, 1)
    const branch =
      `<path pathLength="100" d="M330 400C420 400 420 200 520 200H900" fill="none" stroke="${coral}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${100 * reach} 200" opacity="${clamp(reach * 4)}"/>` +
      `<path pathLength="100" d="M900 200C1000 200 1000 400 1080 400" fill="none" stroke="${mint}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${100 * back} 200" opacity="${clamp(back * 4)}"/>`
    const copy = pop(
      560,
      200,
      on(1, 1.3),
      group(0, 0, blob('happy', coral)) + words('The copy', -68, 26),
    )
    const tests = pop(730, 200, on(2), tick()) + pop(730, 262, on(2, 0.3), words('Tests', 9, 26))
    const you = pop(
      900,
      200,
      on(3),
      group(
        0,
        0,
        `<circle r="40" fill="${sky}" stroke="${ink}" stroke-width="5"/>` + words('You', 10, 26),
      ),
    )
    const kept = pop(1080, 400, on(4, 1.3), group(0, 0, tick()) + words('Keep', 72, 26))
    const thrown = pop(1080, 170, keep, group(0, 0, cross(grey)) + words('Throw away', 72, 26))
    const lock = pop(200, 270, on(5), tag('Safe', mint, 130))
    return speech + main + branch + copy + tests + you + kept + thrown + lock
  },

  see({ on }) {
    function row(y, icon, fill, badge) {
      return group(
        0,
        y,
        box(236, 74, white, 14) +
          group(-82, 0, tile(fill, icon), { scale: 0.8 }) +
          line('M-40-12H40', 'stroke-width="8"') +
          line('M-40 12H4', 'stroke-width="6" opacity="0.35"') +
          badge,
      )
    }
    const back = on(5, 0.3)
    const badge = pop(64, 14, back, box(96, 34, coral, 10) + words('14 Jan', 7, 20))
    const slip = row(-70, hook(), sky, badge)
    const mobile = pop(
      300,
      290,
      on(0),
      box(300, 500, white, 40) +
        box(264, 420, paper, 16) +
        words('Queue', -164, 32) +
        slip +
        row(24, cube(white), mint, ''),
    )
    const ringed = on(1, 0.3) * (1 - on(3, -0.3, 0.3)) + back
    const ring = group(
      300,
      220,
      `<rect x="-134" y="-52" width="268" height="104" rx="24" fill="none" stroke="${coral}" stroke-width="9"/>`,
      { opacity: clamp(ringed), scale: between(1.25, 1, clamp(ringed)) },
    )
    const speech = pop(
      820,
      220,
      on(2) * (1 - on(3, -0.3, 0.3)),
      box(560, 180, white, 30) +
        `<path d="M-278-14l-56 26 56 24Z" fill="${white}" stroke="${ink}" stroke-width="5" stroke-linejoin="round"/><path d="M-277-9h8v40h-8Z" fill="${white}"/>` +
        words('“Show the day', -14, 36) +
        words('I need it by.”', 34, 36),
    )
    const slabs = [
      ['Screens', yellow, 'show a date'],
      ['Requests', grey, 'no change'],
      ['Rules', mint, 'must be a real day'],
      ['Records', lilac, 'remember the date'],
    ]
    const stack = slabs
      .map(([name, fill, note], i) => {
        const p = on(3, 0.2 + i * 0.7)
        let mark = ''
        if (fill !== grey) mark = group(330, 0, tick(), { scale: on(4, 0.3 + i * 0.4) * 0.8 })
        return pop(
          810,
          130 + i * 100,
          p,
          box(560, 86, fill, 43) +
            `<text x="-240" y="11" font-size="32" fill="${ink}">${name}</text><text x="240" y="9" font-size="24" text-anchor="end" fill="${ink}">${note}</text>` +
            mark,
        )
      })
      .join('')
    return mobile + ring + speech + stack
  },

  pull({ on }) {
    const gone = on(1, -0.3, 0.3)
    const copy = pop(
      640,
      260,
      on(0) * (1 - gone),
      group(0, 0, blob('happy', coral), { scale: 2 }) + pop(130, -60, on(0, 0.9), tick()),
    )
    const merged = on(5, 0.8)
    const film = pop(
      -165,
      20,
      on(2, 0.9),
      box(250, 170, sky, 16) +
        `<path d="M-20-28v56L30 0Z" fill="${white}" stroke="${ink}" stroke-width="5" stroke-linejoin="round"/>`,
    )
    const text = group(
      20,
      -30,
      line('M0 0H270M0 34H270M0 68H180', 'stroke-width="9" opacity="0.4"'),
      { opacity: on(2, 0.2) },
    )
    const checks =
      pop(-190, 158, on(3, 0.5), group(-70, 0, tick(), { scale: 0.75 }) + words('Tests')) +
      pop(
        10,
        158,
        on(3, 1.3),
        group(-86, 0, tick(), { scale: 0.75 }) + words('Installer', 9, 26, 'dx="8"'),
      )
    let press = 0
    if (on(5) > 0) press = Math.sin(clamp(on(5, 0.3, 0.5)) * Math.PI) * 5
    const button = pop(
      240,
      158 + press,
      on(4),
      `<rect x="-95" y="${-24 - press}" width="190" height="62" rx="16" fill="${ink}"/>` +
        box(190, 62, mint, 16) +
        words('Merge', 10, 28),
    )
    const card = pop(
      560,
      285,
      on(1),
      box(760, 440, white, 26) +
        `<text x="-340" y="-146" font-size="34" fill="${ink}">Show the day I need it by</text>` +
        line('M-380-110H380', 'stroke-width="4" opacity="0.25"') +
        film +
        text +
        checks +
        button,
    )
    const comment = pop(
      1090,
      190,
      on(4, 0.8) * (1 - on(5, -0.2, 0.3)),
      box(280, 130, sky, 24) +
        `<path d="M-60 62l-24 40 60-40Z" fill="${sky}" stroke="${ink}" stroke-width="5" stroke-linejoin="round"/><path d="M-56 58h28v9h-28Z" fill="${sky}"/>` +
        words('Love it. Does it', -8, 25) +
        words('work on a phone?', 26, 25),
    )
    const real = pop(
      1100,
      300,
      merged,
      group(0, 0, blob('happy'), { scale: 1.6 }) + words('Yours', 110, 30),
    )
    return copy + card + comment + real
  },
}

// At the top, because a video player's controls cover the bottom.
function caption(text) {
  // Two even rows read faster than one long one.
  const rows = [text]
  if (text.length > 48) {
    const spaces = [...text.matchAll(/ /g)].map((found) => found.index)
    const middle = text.length / 2
    spaces.sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle))
    rows.splice(0, 1, text.slice(0, spaces[0]), text.slice(spaces[0] + 1))
  }
  const first = 80 - (rows.length - 1) * 21
  return (
    `<rect width="1280" height="136" fill="${ink}"/>` +
    rows
      .map(
        (row, i) =>
          `<text x="640" y="${first + i * 44}" text-anchor="middle" font-size="35" font-weight="700" fill="#fff">${row}</text>`,
      )
      .join('')
  )
}

// starts[i] is the second line i begins. make.mjs works these out from the words or the voice.
window.drawFilm = (name, starts, time) => {
  const { lines } = window.filmScript[name]
  let current = 0
  starts.forEach((start, i) => {
    if (time >= start) current = i
  })
  function on(index, delay = 0, length = 0.7) {
    return ease((time - starts[index] - delay) / length)
  }
  document.querySelector('#stage').innerHTML =
    `<rect width="1280" height="720" fill="${paper}"/>` +
    group(0, 136, films[name]({ on })) +
    caption(lines[current])
}
