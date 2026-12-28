import fs from 'node:fs'
import path from 'node:path'

const keptDays = 30
const secret = /[a-f0-9]{32,}/gi

export function logFolder(folder) {
  return path.join(folder, 'logs')
}

// One file a day, one event a line. Callers pass a short event and a name or a reason, never a
// message someone typed. Anything shaped like a key is hidden in case one slips into an error.
export function openLog(folder) {
  const logs = logFolder(folder)
  fs.mkdirSync(logs, { recursive: true, mode: 0o700 })
  removeOld(logs)
  return function write(area, level, event, detail = '') {
    const time = new Date().toISOString()
    const safe = String(detail).replace(secret, '[hidden]').slice(0, 1000)
    const line = JSON.stringify({ time, area, level, event, detail: safe }) + '\n'
    try {
      fs.appendFileSync(path.join(logs, time.slice(0, 10) + '.jsonl'), line, { mode: 0o600 })
    } catch (error) {
      // A full disk should not stop the app.
      console.error('Could not write the log: ' + error.message)
    }
  }
}

function logFiles(logs) {
  if (!fs.existsSync(logs)) return []
  return fs
    .readdirSync(logs)
    .filter((name) => /^\d{4}-\d\d-\d\d\.jsonl$/.test(name))
    .sort()
}

function removeOld(logs) {
  const oldest = new Date(Date.now() - keptDays * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  for (const name of logFiles(logs)) {
    if (name.slice(0, 10) < oldest) fs.rmSync(path.join(logs, name), { force: true })
  }
}

// The newest events first.
export function readLog(folder, limit = 1000) {
  const logs = logFolder(folder)
  const events = []
  for (const name of logFiles(logs).reverse()) {
    const lines = fs.readFileSync(path.join(logs, name), 'utf8').split('\n').reverse()
    for (const line of lines) {
      if (events.length === limit) return events
      try {
        if (line) events.push(JSON.parse(line))
      } catch {
        // The PC may have lost power halfway through a line.
      }
    }
  }
  return events
}
