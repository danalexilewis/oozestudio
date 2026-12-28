// Draws the films in the handbook. Needs ffmpeg: FFMPEG=/path/to/ffmpeg node docs/handbook/studio/make.mjs [film]
// To add a voice, put a recording of each line in voice/, named film-line, such as print-1.wav.
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const here = path.dirname(fileURLToPath(import.meta.url))
const output = path.join(here, '../films')
const ffmpeg = process.env.FFMPEG || 'ffmpeg'
const rate = 30
const pause = 0.6

function recording(name, index) {
  const file = path.join(here, 'voice', name + '-' + (index + 1) + '.wav')
  if (fs.existsSync(file)) return file
}

function seconds(file) {
  const { stderr } = spawnSync(ffmpeg, ['-i', file], { encoding: 'utf8' })
  const [, hours, minutes, rest] = /Duration: (\d+):(\d+):([\d.]+)/.exec(stderr)
  return Number(hours) * 3600 + Number(minutes) * 60 + Number(rest)
}

// Long enough to read without hurrying, or for the voice to finish.
function lineLength(text, voice) {
  const reading = Math.max(4, 1.6 + text.split(' ').length * 0.36)
  if (!voice) return reading
  return Math.max(reading, seconds(voice) + pause)
}

function run(args) {
  const child = spawn(ffmpeg, ['-y', '-loglevel', 'error', ...args], {
    stdio: ['pipe', 'inherit', 'inherit'],
  })
  const done = once(child, 'close').then(([code]) => {
    if (code !== 0) throw Error('ffmpeg could not make the film.')
  })
  return { child, done }
}

async function make(page, name, lines) {
  const voices = lines.map((text, index) => recording(name, index))
  const spoken = voices.filter(Boolean).length
  if (spoken && spoken !== lines.length)
    throw Error(name + ' has ' + spoken + ' recordings for ' + lines.length + ' lines.')
  const starts = []
  let length = 0
  lines.forEach((text, index) => {
    starts.push(length)
    length += lineLength(text, voices[index])
  })
  const sound = []
  if (spoken) {
    for (const file of voices) sound.push('-i', file)
    const placed = starts.map((start, i) => {
      const delay = Math.round(start * 1000 + 250)
      return `[${i + 1}:a]adelay=${delay}:all=1[a${i}]`
    })
    const mixed = starts.map((start, i) => `[a${i}]`).join('')
    const mix = `${placed.join(';')};${mixed}amix=${lines.length}:normalize=0,loudnorm=I=-16[voice]`
    sound.push('-filter_complex', mix, '-map', '0:v', '-map', '[voice]', '-c:a', 'aac')
  }
  const film = path.join(output, name + '.mp4')
  const { child, done } = run(
    ['-f', 'image2pipe', '-framerate', String(rate), '-c:v', 'mjpeg', '-i', '-', ...sound].concat(
      ['-c:v', 'libx264', '-crf', '23', '-preset', 'slow', '-pix_fmt', 'yuv420p'],
      ['-movflags', '+faststart', film],
    ),
  )
  for (let frame = 0; frame < length * rate; frame++) {
    await page.evaluate(
      ([film, at, time]) => window.drawFilm(film, at, time),
      [name, starts, frame / rate],
    )
    const picture = await page.screenshot({ type: 'jpeg', quality: 95 })
    if (!child.stdin.write(picture)) await once(child.stdin, 'drain')
  }
  child.stdin.end()
  await done
  // The still shown before it plays: near the end, when the picture is complete.
  await page.evaluate(
    ([film, at, time]) => window.drawFilm(film, at, time),
    [name, starts, length - 0.2],
  )
  await page.screenshot({ path: path.join(output, name + '.jpg'), type: 'jpeg', quality: 85 })
  console.log(name, Math.round(length) + ' seconds')
}

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
page.on('pageerror', (error) => console.error(error.message))
await page.goto(pathToFileURL(path.join(here, 'stage.html')).href)
const script = await page.evaluate(() => window.filmScript)
fs.mkdirSync(output, { recursive: true })
for (const [name, { lines }] of Object.entries(script)) {
  if (!process.argv[2] || process.argv[2] === name) await make(page, name, lines)
}
await browser.close()
