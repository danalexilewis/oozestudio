import { utilityProcess } from 'electron'

const restartLimit = 3
const restartWindow = 60 * 1000

function failure({ code, message }, port) {
  if (code === 'EADDRINUSE')
    return (
      'Something else is already using port ' +
      port +
      '. If Oozestudio is also open in a terminal, close that window. Then start it again here.'
    )
  return message || 'The server could not start.'
}

// Runs the companion in its own process, and starts it again if it stops by itself.
export function serverProcess({ script, port, log, launch, changed }) {
  const state = { status: 'stopped', message: '', since: '' }
  let child
  let crashes = []
  let retry
  let stopped = Promise.resolve()

  function set(status, message = '') {
    state.status = status
    state.message = message
    state.since = ''
    if (status === 'running') state.since = new Date().toISOString()
    changed()
  }

  function start() {
    // One that just failed takes a moment to leave.
    if (child && state.status === 'failed') void stopped.then(start)
    if (child) return
    clearTimeout(retry)
    set('starting')
    const { args, env } = launch()
    const current = utilityProcess.fork(script, args, {
      env,
      stdio: ['ignore', 'ignore', 'pipe'],
      serviceName: 'Oozestudio server',
    })
    child = current
    let refused = false
    let lastWords = ''
    current.stderr.on('data', (text) => {
      lastWords = (lastWords + text).slice(-800)
    })
    current.on('message', (message) => {
      if (message.ready) {
        if (state.status === 'starting') set('running')
        return
      }
      refused = true
      const reason = failure(message, port)
      log('App', 'problem', 'Server could not start', reason)
      set('failed', reason)
    })
    stopped = new Promise((resolve) => {
      current.on('exit', (code) => {
        child = undefined
        resolve()
        if (refused) return
        if (state.status === 'stopping') {
          log('App', 'info', 'Server stopped')
          set('stopped')
          return
        }
        log('App', 'problem', 'Server stopped by itself', lastWords.trim() || 'Code ' + code)
        recover()
      })
    })
  }

  function recover() {
    crashes = crashes.filter((time) => Date.now() - time < restartWindow)
    crashes.push(Date.now())
    if (crashes.length > restartLimit) {
      crashes = []
      set('failed', 'The server keeps stopping. Open Logs to see why.')
      return
    }
    set('starting', 'Starting again after a problem.')
    retry = setTimeout(start, 1000)
  }

  async function stop() {
    clearTimeout(retry)
    if (!child) {
      set('stopped')
      return
    }
    const current = child
    set('stopping')
    current.postMessage('stop')
    const force = setTimeout(() => current.kill(), 3000)
    await stopped
    clearTimeout(force)
    if (state.status === 'stopping') set('stopped')
  }

  async function restart() {
    await stop()
    start()
  }

  return { state, start, stop, restart, pid: () => child?.pid }
}
