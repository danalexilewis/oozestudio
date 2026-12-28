// The music in the corner. A visitor can always turn it off.
const tracks = [
  { file: 'studio', name: 'Studio' },
  { file: 'tokyo-sunset', name: 'Tokyo Sunset' },
  { file: 'bubbles', name: 'Bubbles' },
  { file: 'ocean-breeze', name: 'Ocean Breeze' },
  { file: 'walking-away', name: 'Walking Away' },
  { file: 'warm-fuzz', name: 'Warm Fuzz' },
  { file: 'doodles', name: 'Doodles' },
]
const icons = {
  sound: 'M4 9v6h4l5 4V5L8 9ZM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11',
  muted: 'M4 9v6h4l5 4V5L8 9ZM17 9.5l5 5M22 9.5l-5 5',
  next: 'M5 5v14l10-7ZM19 5v14',
}

function radioButton(icon, label) {
  const button = document.createElement('button')
  button.type = 'button'
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg>'
  drawButton(button, icon, label)
  return button
}

function drawButton(button, icon, label) {
  button.querySelector('path').setAttribute('d', icons[icon])
  button.setAttribute('aria-label', label)
  button.title = label
}

function drawRadio() {
  const audio = new Audio()
  audio.preload = 'none'
  // Private windows can refuse storage. The radio only forgets its place.
  let kept = {}
  try {
    kept = JSON.parse(sessionStorage.getItem('radio-v3')) || {}
  } catch {}
  let current = 0
  if (tracks[kept.track]) current = kept.track
  // Remember an explicit mute, but let the music start for a new visitor.
  const muteKey = 'oozestudio-handbook-music-muted'
  let wantsMusic = true
  try {
    if (localStorage.getItem(muteKey) === 'true') wantsMusic = false
  } catch {}
  let started = !wantsMusic
  let needsGesture = false
  let hideName

  const radio = document.createElement('section')
  radio.className = 'radio'
  radio.setAttribute('aria-label', 'Music')
  const begin = document.createElement('button')
  begin.type = 'button'
  begin.className = 'radio-begin'
  begin.innerHTML = '<img src="icon.svg" alt="" width="36" height="36"><span>Play music</span>'
  const name = document.createElement('span')
  name.className = 'radio-name'
  name.setAttribute('role', 'status')
  const mute = radioButton('sound', 'Mute')
  const next = radioButton('next', 'Next track')
  radio.append(begin, name, mute, next)
  document.body.append(radio)
  const github = document.querySelector('.bar .github-link')
  if (github) radio.prepend(github)

  function draw(problem = '') {
    const playing = !audio.paused
    radio.dataset.started = started
    radio.dataset.playing = playing
    const title = problem || tracks[current].name
    name.title = title
    const ticker = document.createElement('span')
    ticker.className = 'radio-ticker'
    const first = document.createElement('span')
    first.textContent = title
    const repeat = first.cloneNode(true)
    repeat.setAttribute('aria-hidden', 'true')
    ticker.append(first, repeat)
    name.replaceChildren(ticker)
    mute.hidden = !started
    next.hidden = !started
    name.hidden = !started
    begin.disabled = started
    begin.querySelector('span').hidden = started
    if (playing) drawButton(mute, 'sound', 'Mute')
    else drawButton(mute, 'muted', 'Play')
  }

  // The name shows for a moment, then gets out of the way of the page.
  function showName() {
    clearTimeout(hideName)
    radio.dataset.named = true
    hideName = setTimeout(() => (radio.dataset.named = false), 4000)
  }

  function rememberMute(muted) {
    try {
      localStorage.setItem(muteKey, String(muted))
    } catch {}
  }

  async function play(automatic = false) {
    if (!wantsMusic) return
    const wanted = 'music/' + tracks[current].file + '.mp3'
    if (audio.getAttribute('src') !== wanted) audio.src = wanted
    try {
      await audio.play()
      if (!wantsMusic) {
        audio.pause()
        return
      }
      started = true
      needsGesture = false
      draw()
    } catch (error) {
      // Skipping to the next track interrupts this one. That isn't a problem.
      if (error.name === 'AbortError' || !wantsMusic) return
      // Browsers may require a click before playing sound. Leave a clear play button.
      if (automatic && error.name === 'NotAllowedError') {
        started = false
        needsGesture = true
        draw()
        return
      }
      started = true
      draw('Couldn’t play')
      showName()
    }
  }

  function skip() {
    const wasPlaying = !audio.paused || audio.ended
    current = (current + 1) % tracks.length
    draw()
    showName()
    try {
      sessionStorage.setItem('radio-v3', JSON.stringify({ track: current }))
    } catch {}
    if (wasPlaying) void play()
  }

  begin.addEventListener('click', () => {
    wantsMusic = true
    rememberMute(false)
    needsGesture = false
    started = true
    void play()
    draw()
    showName()
    mute.focus()
  })
  mute.addEventListener('click', () => {
    if (audio.paused) {
      wantsMusic = true
      rememberMute(false)
      void play()
    } else {
      wantsMusic = false
      needsGesture = false
      rememberMute(true)
      audio.pause()
    }
  })
  next.addEventListener('click', skip)
  audio.addEventListener('play', () => {
    if (!wantsMusic) {
      audio.pause()
      return
    }
    started = true
    draw()
  })
  audio.addEventListener('pause', () => draw())
  audio.addEventListener('ended', skip)
  function startAfterGesture(event) {
    if (!needsGesture || !wantsMusic || event.target.closest('.radio')) return
    if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return
    needsGesture = false
    void play(true)
  }
  document.addEventListener('click', startAfterGesture)
  document.addEventListener('keydown', startAfterGesture)
  draw()
  if (wantsMusic) void play(true)
  return { playing: () => !audio.paused }
}

const radio = drawRadio()

// Opening a page would stop the music. While it plays, swap the page's contents instead.
let shown = location.pathname
async function swapPage(address) {
  const answer = await fetch(address)
  if (!answer.ok) throw Error('Page missing')
  const page = new DOMParser().parseFromString(await answer.text(), 'text/html')
  const main = page.querySelector('main')
  if (!main) throw Error('Not a handbook page')
  for (const old of document.querySelectorAll('.skip, .bar, main, body > footer')) old.remove()
  document.title = page.title
  document.body.dataset.page = page.body.dataset.page
  document.body.prepend(main)
  window.drawPage()
  shown = new URL(address).pathname
  scrollTo({ top: 0, behavior: 'instant' })
  main.tabIndex = -1
  main.focus({ preventScroll: true })
}

document.addEventListener('click', async (event) => {
  const link = event.target.closest('a')
  if (!link || !link.hasAttribute('href') || !radio.playing() || event.button !== 0) return
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const address = new URL(link.href)
  if (address.origin !== location.origin || address.hash) return
  if (!/\/handbook\/(\w+\.html)?$/.test(address.pathname)) return
  event.preventDefault()
  try {
    await swapPage(address.href)
    history.pushState(null, '', address.href)
  } catch {
    location.href = address.href
  }
})

window.addEventListener('popstate', async () => {
  if (location.pathname === shown) return
  try {
    await swapPage(location.href)
  } catch {
    location.reload()
  }
})
