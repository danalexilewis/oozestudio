import {
  app,
  BaseWindow,
  WebContentsView,
  Menu,
  Notification,
  Tray,
  clipboard,
  dialog,
  ipcMain,
  nativeImage,
  session,
  shell,
} from 'electron'
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { homeFolder } from '../pc/home.mjs'
import { logFolder, openLog, readLog } from '../pc/log.mjs'
import { serverProcess } from './server-process.mjs'
import { openSettings, phoneAddress } from './settings.mjs'
import { downloads, isNewer, latestVersion } from './updates.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const folder = homeFolder()
// The library belongs to this exact address, so the port never moves by itself.
const port = Number(process.env.PORT || 4178)
const address = 'http://127.0.0.1:' + port
const stripHeight = 56
const day = 24 * 60 * 60 * 1000

let window
let panel
let library
let tray
let libraryLoaded = false
let quitting = false
let programs = process.env.PATH || ''
let tab = 'library'
let settings
let log
let server
const update = { status: 'unknown', version: '' }

function view() {
  return {
    platform: process.platform,
    version: app.getVersion(),
    tab,
    server: { ...server.state, address },
    models: settings.values.models,
    phone: settings.values.phone,
    startAtSignIn: app.getLoginItemSettings(signInItem()).openAtLogin,
    canStartAtSignIn: app.isPackaged && process.platform !== 'linux',
    update,
  }
}

function changed() {
  if (quitting) return
  if (server.state.status === 'running') loadLibrary()
  layout()
  drawTray()
  if (panel && !panel.webContents.isDestroyed()) panel.webContents.send('state', view())
}

// Programs opened from the Mac's Dock don't get the terminal's PATH, so Codex and Claude would
// look like they aren't installed.
function findPrograms() {
  if (process.platform === 'win32') return Promise.resolve(programs)
  const home = os.homedir()
  const usual = ['/opt/homebrew/bin', '/usr/local/bin', path.join(home, '.local/bin')]
  return new Promise((resolve) => {
    const asked = 'printf "\\n__PATH__%s\\n" "$PATH"'
    const options = { timeout: 4000 }
    execFile(process.env.SHELL || '/bin/sh', ['-ilc', asked], options, (error, output) => {
      const found = /^__PATH__(.*)$/m.exec(output || '')?.[1] || ''
      resolve([programs, found, ...usual].filter(Boolean).join(path.delimiter))
    })
  })
}

function launchSettings() {
  const env = { ...process.env, PATH: programs, PORT: String(port), PRINT_NODE: process.execPath }
  if (settings.values.phone) env.PRINT_PUBLIC_ORIGIN = settings.values.phone
  return { args: [folder, settings.values.models], env }
}

function loadLibrary() {
  if (libraryLoaded) return
  libraryLoaded = true
  if (!library) createLibrary()
  library.webContents.loadURL(address).catch(() => {
    libraryLoaded = false
  })
}

function layout() {
  if (!window || window.isDestroyed()) return
  const { width, height } = window.getContentBounds()
  panel.setBounds({ x: 0, y: 0, width, height })
  if (!library) return
  library.setBounds({ x: 0, y: stripHeight, width, height: Math.max(0, height - stripHeight) })
  library.setVisible(tab === 'library' && libraryLoaded)
}

function openTab(next) {
  tab = next
  changed()
  if (tab === 'library' && libraryLoaded) library.webContents.focus()
  else panel.webContents.focus()
}

function show() {
  if (window.isMinimized()) window.restore()
  window.show()
  window.focus()
}

// Links to other sites open in the person's browser. Nothing else can open in these pages.
function openOutside(url) {
  if (/^https?:\/\//.test(url)) void shell.openExternal(url)
}

function keepInside(contents, home) {
  contents.setWindowOpenHandler(({ url }) => {
    openOutside(url)
    return { action: 'deny' }
  })
  contents.on('will-navigate', (event) => {
    if (home && new URL(event.url).origin === home) return
    event.preventDefault()
    openOutside(event.url)
  })
}

// Made once the server answers. An empty page would hang anything that inspects the window.
function createLibrary() {
  library = new WebContentsView({ webPreferences: { sandbox: true } })
  library.setBackgroundColor('#e3f1f9')
  window.contentView.addChildView(library)
  keepInside(library.webContents, address)
}

function createWindow(hidden) {
  const frame = {}
  if (process.platform === 'darwin') {
    frame.titleBarStyle = 'hidden'
    frame.trafficLightPosition = { x: 18, y: 20 }
  }
  if (process.platform === 'win32') {
    frame.titleBarStyle = 'hidden'
    frame.titleBarOverlay = { color: '#17212e', symbolColor: '#ffffff', height: stripHeight }
  }
  window = new BaseWindow({
    title: 'Oozestudio',
    width: 1180,
    height: 820,
    minWidth: 480,
    minHeight: 480,
    show: !hidden,
    backgroundColor: '#e3f1f9',
    icon: path.join(here, 'icon.png'),
    ...frame,
  })
  window.setMenuBarVisibility(false)
  panel = new WebContentsView({
    webPreferences: { preload: path.join(here, 'preload.cjs'), sandbox: true },
  })
  window.contentView.addChildView(panel)
  keepInside(panel.webContents)
  void panel.webContents.loadFile(path.join(here, 'panel/index.html'))
  window.on('resize', layout)
  window.on('close', (event) => {
    if (quitting) return
    event.preventDefault()
    window.hide()
    explainTray()
  })
  layout()
}

function explainTray() {
  if (settings.values.toldAboutTray) return
  settings.save({ toldAboutTray: true })
  let place = 'by the clock'
  if (process.platform === 'darwin') place = 'in the menu bar'
  new Notification({
    title: 'Oozestudio is still running',
    body: 'Your phone can still reach it. Find it ' + place + ', and choose Quit to stop it.',
  }).show()
}

function drawTray() {
  if (!tray) return
  const { status } = server.state
  const running = status === 'running'
  let line = 'Stopped'
  if (running) line = 'Running'
  if (status === 'starting') line = 'Starting…'
  if (status === 'stopping') line = 'Stopping…'
  if (status === 'failed') line = 'Needs attention'
  tray.setToolTip('Oozestudio · ' + line)
  const items = [
    { label: 'Open Oozestudio', click: show },
    { type: 'separator' },
    { label: line, enabled: false },
  ]
  if (running) items.push({ label: 'Stop server', click: () => void server.stop() })
  if (status === 'stopped' || status === 'failed')
    items.push({ label: 'Start server', click: () => server.start() })
  items.push({ type: 'separator' }, { label: 'Quit Oozestudio', click: () => app.quit() })
  tray.setContextMenu(Menu.buildFromTemplate(items))
}

function createMenu() {
  let computer = 'This PC'
  if (process.platform === 'darwin') computer = 'This Mac'
  // Without these roles, copy and paste have no keyboard shortcuts on a Mac.
  const template = [
    { role: 'fileMenu' },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        { label: 'Library', accelerator: 'CmdOrCtrl+1', click: () => openTab('library') },
        { label: computer, accelerator: 'CmdOrCtrl+2', click: () => openTab('pc') },
        { label: 'Logs', accelerator: 'CmdOrCtrl+3', click: () => openTab('logs') },
        { type: 'separator' },
        {
          label: 'Reload library',
          accelerator: 'CmdOrCtrl+R',
          click: () => library?.webContents.reload(),
        },
        { role: 'togglefullscreen' },
      ],
    },
    { role: 'windowMenu' },
  ]
  if (process.platform === 'darwin') template.unshift({ role: 'appMenu' })
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

function signInItem() {
  if (process.platform === 'win32') return { args: ['--hidden'] }
  return {}
}

function startsHidden() {
  if (process.argv.includes('--hidden')) return true
  return process.platform === 'darwin' && app.getLoginItemSettings().wasOpenedAtLogin
}

async function checkForUpdate() {
  update.status = 'checking'
  changed()
  try {
    const found = await latestVersion()
    update.version = found
    update.status = 'current'
    if (isNewer(found, app.getVersion())) {
      update.status = 'available'
      log('App', 'info', 'New version found', found)
    }
  } catch (error) {
    update.status = 'failed'
    log('App', 'info', 'Update check failed', error.message)
  }
  changed()
}

function copyKey(name) {
  const file = path.join(folder, name)
  if (!fs.existsSync(file)) throw Error('Start the server first. It makes the key.')
  clipboard.writeText(fs.readFileSync(file, 'utf8').trim())
}

// Settings the server only reads as it starts.
async function apply(changes) {
  settings.save(changes)
  if (server.state.status === 'stopped') changed()
  else await server.restart()
}

const commands = {
  tab(next) {
    if (['library', 'pc', 'logs'].includes(next)) openTab(next)
  },
  start: () => server.start(),
  stop: () => server.stop(),
  restart: () => server.restart(),
  browser: () => shell.openExternal(address),
  pairingKey: () => copyKey('pairing-key'),
  chatKey: () => copyKey('chat-owner-key'),
  phone: (text) => apply({ phone: phoneAddress(String(text)) }),
  async chooseModels() {
    const choice = await dialog.showOpenDialog(window, { properties: ['openDirectory'] })
    if (!choice.canceled) await apply({ models: choice.filePaths[0] })
  },
  clearModels: () => apply({ models: '' }),
  startAtSignIn(on) {
    app.setLoginItemSettings({ ...signInItem(), openAtLogin: on === true })
    changed()
  },
  checkForUpdate,
  getUpdate: () => shell.openExternal(downloads),
  copyLogs(text) {
    clipboard.writeText(String(text))
  },
  async openLogs() {
    const problem = await shell.openPath(logFolder(folder))
    if (problem) throw Error(problem)
  },
}

function fromPanel(event) {
  return event.sender === panel.webContents
}

function listen() {
  ipcMain.handle('state', (event) => {
    if (fromPanel(event)) return view()
  })
  ipcMain.handle('logs', (event) => {
    if (fromPanel(event)) return readLog(folder)
  })
  // Sends the reason back as text. Electron wraps thrown errors in words nobody needs.
  ipcMain.handle('run', async (event, command, value) => {
    if (!fromPanel(event) || !Object.hasOwn(commands, command)) return 'Unknown command.'
    try {
      await commands[command](value)
    } catch (error) {
      return error.message
    }
  })
}

async function begin() {
  settings = openSettings(folder)
  log = openLog(folder)
  // In the built program the server sits outside the archive, so other programs can run it.
  const script = path.join(here, 'companion/companion.mjs').replace('app.asar', 'app.asar.unpacked')
  server = serverProcess({ script, port, log, launch: launchSettings, changed })
  // The server is on this PC, so a cached copy only risks showing the version before an update.
  // The library itself is kept in IndexedDB, which this leaves alone.
  await session.defaultSession.clearStorageData({ storages: ['serviceworkers', 'cachestorage'] })
  session.defaultSession.setPermissionRequestHandler((contents, permission, answer) => {
    answer(permission === 'clipboard-sanitized-write')
  })
  createMenu()
  listen()
  createWindow(startsHidden())
  let trayImage = 'tray.png'
  if (process.platform === 'win32') trayImage = 'tray-windows.png'
  tray = new Tray(nativeImage.createFromPath(path.join(here, trayImage)))
  // A Mac opens the menu on a click. Windows only does that on a right click.
  if (process.platform !== 'darwin') tray.on('click', show)
  drawTray()
  programs = await findPrograms()
  server.start()
  if (app.isPackaged && !process.env.PRINT_NO_UPDATE_CHECK) {
    void checkForUpdate()
    setInterval(checkForUpdate, day)
  }
}

if (app.requestSingleInstanceLock()) {
  app.setAppUserModelId('io.github.danalexilewis.oozestudio')
  app.on('second-instance', () => {
    if (window) show()
  })
  app.on('activate', () => {
    if (window) show()
  })
  app.on('before-quit', (event) => {
    if (quitting || !server) {
      quitting = true
      return
    }
    // Let the server finish first. Quitting straight away would leave a running reply behind.
    event.preventDefault()
    void server.stop().finally(() => {
      quitting = true
      app.quit()
    })
  })
  app
    .whenReady()
    .then(begin)
    .catch((error) => {
      dialog.showErrorBox('Oozestudio could not start', error.message)
      quitting = true
      app.exit(1)
    })
} else app.quit()
