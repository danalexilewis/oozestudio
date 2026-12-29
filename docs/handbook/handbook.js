const pages = [
  { id: 'what', name: 'What you’ve got', fill: 'yellow' },
  { id: 'look', name: 'Look around Oozestudio', fill: 'coral' },
  { id: 'under', name: 'What’s under the screen', fill: 'sky' },
  { id: 'example', name: 'Watch one change happen', fill: 'mint' },
  { id: 'setup', name: 'Meet your building agent', fill: 'lilac' },
  { id: 'change', name: 'Make your first change', fill: 'coral' },
  { id: 'next', name: 'Keep going', fill: 'yellow' },
]
let here = 0
const githubStars = fetch('https://api.github.com/repos/danalexilewis/oozestudio')
  .then((response) => {
    if (!response.ok) throw Error('Stars unavailable')
    return response.json()
  })
  .then((repo) => repo.stargazers_count)
  .catch(() => undefined)
let finished = 0
try {
  finished = Math.max(
    0,
    Math.min(pages.length, Number(localStorage.getItem('handbook-finished')) || 0),
  )
} catch {}

function element(name, text = '', className = '') {
  const made = document.createElement(name)
  made.textContent = text
  if (className) made.className = className
  return made
}

function pageLink(page, className = '', onward = false) {
  const link = element('a', '', className)
  link.href = page.id + '.html'
  if (!onward && pages.indexOf(page) > finished) {
    link.removeAttribute('href')
    link.setAttribute('aria-disabled', 'true')
    link.title = 'Finish the earlier pages first'
  }
  link.style.setProperty('--fill', 'var(--' + page.fill + ')')
  return link
}

// The cover stacks the pages from the bottom up, in the order you'd print them.
function drawCover(stack) {
  pages.forEach((page, index) => {
    const link = pageLink(page)
    link.append(element('b', index + 1), page.name)
    if (index < finished) {
      const sticker = element('span', '✓ Done', 'sticker')
      link.append(sticker)
    }
    stack.prepend(link)
  })
  stack.append(element('span', 'Start at the bottom, like a print does.'))
}

function drawHeader() {
  const skip = element('a', 'Skip to the page', 'skip')
  skip.href = '#main'
  const top = element('header', '', 'bar')
  const previous = document.querySelector('.bar')
  const masthead = element('div', '', 'bar-top')
  const home = element('a', '', 'home')
  home.href = 'index.html'
  home.setAttribute('aria-label', 'Oozestudio handbook')
  const mascot = element('img')
  mascot.src = 'icon.svg'
  mascot.alt = ''
  mascot.width = 52
  mascot.height = 52
  home.append(mascot, element('span', 'OOZE'))
  const steps = element('nav')
  steps.setAttribute('aria-label', 'Pages')
  pages.forEach((page, index) => {
    const link = pageLink(page)
    link.textContent = index + 1
    if (index <= finished) link.title = page.name
    link.setAttribute('aria-label', index + 1 + '. ' + page.name)
    link.dataset.done = index < finished || index === here
    if (index === here) link.setAttribute('aria-current', 'page')
    steps.append(link)
  })
  const bottom = element('div', '', 'header-pages')
  const github = element('a', '', 'github-link')
  github.href = 'https://github.com/danalexilewis/oozestudio'
  github.setAttribute('aria-label', 'Oozestudio on GitHub')
  github.title = 'Oozestudio on GitHub'
  github.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .7a11.3 11.3 0 0 0-3.57 22c.57.1.77-.24.77-.54v-2.1c-3.15.68-3.82-1.33-3.82-1.33-.51-1.31-1.26-1.66-1.26-1.66-1.03-.7.08-.69.08-.69 1.14.08 1.74 1.17 1.74 1.17 1.01 1.73 2.66 1.23 3.31.94.1-.73.4-1.23.72-1.51-2.52-.29-5.17-1.26-5.17-5.59 0-1.24.44-2.25 1.16-3.04-.12-.29-.5-1.44.11-3 0 0 .95-.3 3.11 1.16a10.8 10.8 0 0 1 5.67 0c2.16-1.46 3.1-1.16 3.1-1.16.62 1.56.23 2.71.12 3 .72.79 1.16 1.8 1.16 3.04 0 4.34-2.65 5.3-5.18 5.58.41.35.77 1.04.77 2.1v3.09c0 .3.2.65.78.54A11.3 11.3 0 0 0 12 .7Z"/></svg>'
  githubStars.then((count) => {
    if (!Number.isInteger(count)) return
    github.append(
      element('span', '★ ' + Intl.NumberFormat('en', { notation: 'compact' }).format(count)),
    )
    github.setAttribute('aria-label', 'Oozestudio on GitHub, ' + count + ' stars')
  })
  bottom.append(steps)
  const actions = element('div', '', 'header-tools')
  actions.append(github)
  const radio = previous?.querySelector('.radio')
  if (radio) actions.append(radio)
  masthead.append(home, actions)
  top.append(masthead, bottom)
  if (previous) previous.remove()
  document.body.prepend(skip, top)
}

let lastScroll = 0
let turnAt = 0
let scrollingDown = false
window.addEventListener(
  'scroll',
  () => {
    const bar = document.querySelector('.bar')
    if (!bar) return
    const scroll = Math.max(0, window.scrollY)
    if (scroll === lastScroll) return
    const down = scroll > lastScroll
    if (down !== scrollingDown) turnAt = lastScroll
    if (scroll <= 12) delete bar.dataset.progressHidden
    else if (Math.abs(scroll - turnAt) >= 16) bar.dataset.progressHidden = down
    lastScroll = scroll
    scrollingDown = down
  },
  { passive: true },
)

function drawPageLinks() {
  const onward = element('nav', '', 'onward stack')
  onward.setAttribute('aria-label', 'Handbook pages')
  const next = pages[here + 1]
  pages.forEach((page, index) => {
    const isNext = index === here + 1
    let style = ''
    if (isNext) style = 'go'
    const link = pageLink(page, style, isNext)
    link.append(element('b', index + 1), page.name)
    if (!isNext && (index <= here || index < finished))
      link.append(element('span', '✓ Done', 'sticker'))
    if (isNext) link.append(element('span', 'Next →', 'sticker'))
    onward.prepend(link)
  })
  if (!next && here >= 0) {
    const finish = element('a', 'Finish handbook', 'go finish-handbook')
    finish.href = 'index.html'
    onward.append(finish)
  }
  document.querySelector('main').append(onward)
}

function drawFooter() {
  const footer = element('footer')
  const project = element('a', 'Oozestudio on GitHub')
  project.href = 'https://github.com/danalexilewis/oozestudio'
  const badge = element('span', '', 'built')
  badge.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h18M3 12h18M3 17h18"/></svg>'
  badge.append('Built on Strata')
  const music = element('a', 'Music by HoliznaCC0')
  music.href = 'https://freemusicarchive.org/music/holiznacc0/public-domain-lofi'
  footer.append(project, music, badge)
  document.body.append(footer)
}

function drawFilms() {
  for (const place of document.querySelectorAll('.film')) {
    const name = place.dataset.film
    const { title, lines } = window.filmScript[name]
    const video = element('video')
    video.controls = true
    video.playsInline = true
    video.preload = 'none'
    video.width = 1280
    video.height = 720
    video.poster = 'films/' + name + '.jpg'
    video.src = 'films/' + name + '.mp4'
    video.setAttribute('aria-label', 'Film: ' + title)
    const words = element('details')
    words.append(element('summary', 'Read it instead'), element('p', lines.join(' ')))
    place.append(video, words)
  }
}

function drawCopyButtons() {
  for (const button of document.querySelectorAll('[data-copy]')) {
    const label = button.textContent
    button.addEventListener('click', async () => {
      const text = document.getElementById(button.dataset.copy).textContent
      try {
        await navigator.clipboard.writeText(text.trim().replace(/\s+/g, ' '))
        button.textContent = 'Copied'
      } catch {
        button.textContent = 'Select the text to copy it'
      }
      setTimeout(() => (button.textContent = label), 2500)
    })
  }
}

const layers = [
  {
    name: 'Screens',
    fill: 'yellow',
    text: 'What you see and tap. This is the only layer you ever need to describe.',
    follow: 'You pick 14 January. The screen shows it, but nothing is saved yet.',
    card: '<img src="pictures/after.jpg" alt="" draggable="false">',
  },
  {
    name: 'Requests',
    fill: 'sky',
    text: 'The few things a screen is allowed to ask for. A screen can’t reach past this layer.',
    follow: 'The screen asks: “Please save this library.”',
    card: '<p>Save this library, please.</p>',
  },
  {
    name: 'Rules',
    fill: 'mint',
    text: 'What makes sense. If a rule says no, the save stops and your records aren’t touched.',
    follow: 'Is it a real day? Yes. Does the slip have a model? Yes. Carry on.',
    card: '<p>✓ It has a model</p><p>✓ At least one copy</p><p>✓ The date is a real day</p>',
  },
  {
    name: 'Records',
    fill: 'lilac',
    text: 'Your saved projects and print history. They need to keep opening when the app changes.',
    follow: 'Saved. Next time you open the app, the date is still there.',
    card: '<p>Project: Storage</p><p>Copies: 2</p><p>Filament: Green PLA</p><p>Needed by: 14 Jan</p>',
  },
]

let closePeel

function drawPeel(view) {
  const stack = view.querySelector('.peel-stack')
  const scene = view.querySelector('.peel-scene')
  const leader = view.querySelector('.peel-leader')
  const words = view.querySelector('#layer-words')
  const follow = view.querySelector('#follow')
  let timers = []
  let openedAt
  let arrive
  let separate
  let arrived = false
  let open = false
  let selected
  let leaderFrame = 0

  function segment(line, x1, y1, x2, y2) {
    line.style.left = Math.min(x1, x2) + 'px'
    line.style.top = Math.min(y1, y2) + 'px'
    line.style.width = Math.abs(x1 - x2) + 2 + 'px'
    line.style.height = Math.abs(y1 - y2) + 2 + 'px'
  }
  function drawLeader() {
    leaderFrame = 0
    const moving = stack.getAnimations().length > 0
    leader.hidden = !open || moving || !selected
    scene.dataset.explaining = !leader.hidden
    if (leader.hidden) return

    const origin = scene.getBoundingClientRect()
    const anchor = selected.querySelector('.plane-anchor').getBoundingClientRect()
    const bubble = words.getBoundingClientRect()
    const x = anchor.x - origin.x
    const y = anchor.y - origin.y
    const [out, turn, into] = leader.children
    if (bubble.top > anchor.y && bubble.left < anchor.x) {
      // On phones the line runs down beside the stack to the bubble below.
      const rail = bubble.right - origin.x - 24
      const tip = bubble.top - origin.y
      segment(out, x, y, rail, y)
      segment(turn, rail, y, rail, tip)
      into.hidden = true
      return
    }
    const left = bubble.left - origin.x
    const middle = bubble.top + bubble.height / 2 - origin.y
    const rail = left - 18
    segment(out, x, y, rail, y)
    segment(turn, rail, y, rail, middle)
    segment(into, rail, middle, left, middle)
    into.hidden = false
  }
  function scheduleLeader() {
    if (!leaderFrame) leaderFrame = requestAnimationFrame(drawLeader)
  }

  function choose(index, text = layers[index].text) {
    ;[...stack.children].forEach((plane, i) => {
      plane.dataset.chosen = i === index
      plane.setAttribute('aria-pressed', String(i === index))
    })
    selected = stack.children[index]
    words.style.setProperty('--fill', 'var(--' + layers[index].fill + ')')
    words.replaceChildren(element('b', layers[index].name), element('p', text))
    scheduleLeader()
  }
  function stop() {
    timers.forEach(clearTimeout)
    timers = []
  }
  function showStack(nextArrived, nextOpen) {
    if (nextArrived !== arrived) {
      arrived = nextArrived
      stack.dataset.arrived = arrived
    }
    if (nextOpen !== open) {
      open = nextOpen
      stack.dataset.open = open
      scheduleLeader()
    }
  }
  function openStack() {
    if (open) return
    openedAt = window.scrollY
    showStack(true, true)
  }

  layers.forEach((layer, index) => {
    const plane = element('div', '', 'plane')
    plane.tabIndex = 0
    plane.setAttribute('role', 'button')
    plane.setAttribute('aria-label', layer.name + ' layer')
    plane.style.setProperty('--fill', 'var(--' + layer.fill + ')')
    plane.style.setProperty('--level', layers.length - 1 - index)
    plane.innerHTML = '<b>' + layer.name + '</b><div>' + layer.card + '</div>'
    plane.append(element('span', '', 'plane-anchor'))
    plane.addEventListener('click', () => {
      stop()
      choose(index)
    })
    plane.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      event.preventDefault()
      stop()
      choose(index)
    })
    stack.append(plane)
  })

  function updateStack() {
    const scroll = Math.max(0, window.scrollY)
    if (openedAt !== undefined) {
      if (scroll >= separate || scroll < openedAt - 24 || scroll === 0) openedAt = undefined
      else return
    }
    // Close a little above the opening point so small scroll reversals don't restart it.
    const shouldOpen = scroll >= separate || (open && scroll >= separate - 24)
    showStack(scroll >= arrive || shouldOpen, shouldOpen)
  }
  function measureStack() {
    const height = window.innerHeight
    const top = view.getBoundingClientRect().top + window.scrollY
    arrive = Math.max(16, top - height * 0.88)
    separate = Math.max(arrive + 72, top - height * 0.48)
    updateStack()
    scheduleLeader()
  }
  window.addEventListener('scroll', updateStack, { passive: true })
  window.addEventListener('resize', measureStack)
  stack.addEventListener('focusin', openStack)
  stack.addEventListener('transitionend', scheduleLeader)

  follow.addEventListener('click', () => {
    stop()
    openStack()
    layers.forEach((layer, index) => {
      timers.push(setTimeout(() => choose(index, layer.follow), index * 3200))
    })
  })
  measureStack()
  choose(0)

  return () => {
    stop()
    cancelAnimationFrame(leaderFrame)
    window.removeEventListener('scroll', updateStack)
    window.removeEventListener('resize', measureStack)
  }
}

window.drawPage = () => {
  closePeel?.()
  closePeel = undefined
  here = pages.findIndex((page) => page.id === document.body.dataset.page)
  if (here > finished) {
    location.replace(pages[finished].id + '.html')
    return
  }
  drawHeader()
  const cover = document.querySelector('.stack')
  if (cover) drawCover(cover)
  else drawPageLinks()
  drawFilms()
  drawCopyButtons()
  drawFooter()
  const peel = document.querySelector('.peel-view')
  if (peel) closePeel = drawPeel(peel)
}
document.addEventListener(
  'click',
  (event) => {
    if (!event.target.closest('.onward .go')) return
    if (here < 0) return
    finished = Math.max(finished, here + 1)
    try {
      localStorage.setItem('handbook-finished', String(finished))
    } catch {}
  },
  true,
)
window.drawPage()
