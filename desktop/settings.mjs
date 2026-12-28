import fs from 'node:fs'
import path from 'node:path'

// Choices made in This PC. They sit beside the keys, so they outlast a reinstall.
export function openSettings(folder) {
  fs.mkdirSync(folder, { recursive: true, mode: 0o700 })
  const file = path.join(folder, 'desktop.json')
  let saved = {}
  try {
    saved = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    // The first start has no file. A damaged one only holds a few choices.
  }
  const values = { models: '', phone: '', toldAboutTray: false, ...saved }
  function save(changes) {
    Object.assign(values, changes)
    fs.writeFileSync(file + '.tmp', JSON.stringify(values, null, 2), { mode: 0o600 })
    fs.renameSync(file + '.tmp', file)
  }
  return { values, save }
}

// People copy the address with a path or a slash on the end. Only the first part matters.
export function phoneAddress(text) {
  const typed = text.trim()
  if (!typed) return ''
  let address
  try {
    address = new URL(typed)
  } catch {
    throw Error('Enter the whole address, starting with https://')
  }
  if (address.protocol !== 'https:')
    throw Error('The phone address must start with https://. Tailscale Serve gives you one.')
  return address.origin
}
