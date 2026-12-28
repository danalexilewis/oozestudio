import fs from 'node:fs'
import path from 'node:path'
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

export class ChatError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export function token() {
  return randomBytes(32).toString('hex')
}

function digest(value) {
  return createHash('sha256').update(value).digest('hex')
}

export function openRecords(folder, name, defaults) {
  const file = path.join(folder, name)
  let state = defaults
  if (fs.existsSync(file)) state = JSON.parse(fs.readFileSync(file, 'utf8'))
  function save() {
    fs.writeFileSync(file + '.tmp', JSON.stringify(state), { mode: 0o600 })
    fs.renameSync(file + '.tmp', file)
  }
  return { state, save }
}

const cookieName = 'print_device'
const ttl = 30 * 24 * 60 * 60
const linkTTL = 5 * 60 * 1000

export function chatAuth(folder, publicOrigin) {
  const ownerFile = path.join(folder, 'chat-owner-key')
  if (!fs.existsSync(ownerFile)) fs.writeFileSync(ownerFile, token(), { mode: 0o600 })
  const ownerHash = Buffer.from(digest(fs.readFileSync(ownerFile, 'utf8').trim()), 'hex')
  const { state, save } = openRecords(folder, 'chat-devices.json', { devices: [], links: [] })

  function origin(req) {
    // Use the configured Serve URL or the local app. Forwarded headers alone
    // do not prove who made the request to the loopback listener.
    const claimed = req.headers.origin
    if (publicOrigin && claimed === publicOrigin) return claimed
    const local = 'http://' + req.headers.host
    if (/^http:\/\/(127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(local) && claimed === local)
      return claimed
    throw new ChatError(403, 'Open Oozestudio at its configured address.')
  }

  function signIn(res, label, library, owner = false) {
    const secret = token()
    const device = {
      id: crypto.randomUUID(),
      label,
      library,
      owner,
      hash: digest(secret),
      expires: Date.now() + ttl * 1000,
    }
    state.devices.push(device)
    save()
    res.setHeader(
      'Set-Cookie',
      cookieName + '=' + secret + '; Path=/chat; HttpOnly; Secure; SameSite=Strict; Max-Age=' + ttl,
    )
    return view(device)
  }

  function view({ id, label, library, owner }) {
    return { id, label, library, owner }
  }

  function device(req) {
    const cookie = req.headers.cookie
      ?.split(';')
      .map((value) => value.trim())
      .find((value) => value.startsWith(cookieName + '='))
    const secret = cookie?.slice(cookieName.length + 1)
    if (!secret || !/^[0-9a-f]{64}$/.test(secret))
      throw new ChatError(401, 'Pair this device first.')
    const key = digest(secret)
    const match = state.devices.find((d) => d.hash === key && d.expires > Date.now())
    if (!match) throw new ChatError(401, 'Device signed out. Pair again on the PC.')
    return match
  }

  function owner(device) {
    if (!device.owner) throw new ChatError(403, 'Open the owner session on your PC.')
  }

  function ownerSignIn(res, { key, label, library }) {
    if (!timingSafeEqual(Buffer.from(digest(key), 'hex'), ownerHash))
      throw new ChatError(403, 'Check the PC owner key.')
    return signIn(res, label, library, true)
  }

  function link(device, address) {
    owner(device)
    const secret = token()
    const expires = Date.now() + linkTTL
    state.links = state.links.filter((l) => l.expires > Date.now())
    state.links.push({ hash: digest(secret), expires, library: device.library, ownerId: device.id })
    save()
    return { url: address + '/#pair=' + secret, expires }
  }

  function pair(res, { code, label }) {
    const key = digest(code)
    const index = state.links.findIndex((l) => l.hash === key && l.expires > Date.now())
    if (index < 0)
      throw new ChatError(410, 'Pairing link expired or already used. Make another on the PC.')
    const [grant] = state.links.splice(index, 1)
    return signIn(res, label, grant.library)
  }

  function list(device) {
    owner(device)
    return state.devices
      .filter((d) => d.library === device.library && d.expires > Date.now())
      .map(view)
  }

  function revoke(requester, id) {
    if (requester.id !== id) owner(requester)
    state.devices = state.devices.filter((d) => d.library !== requester.library || d.id !== id)
    state.links = state.links.filter((l) => l.ownerId !== id)
    save()
  }

  return { origin, ownerSignIn, device, link, pair, list, revoke, owner, view }
}
