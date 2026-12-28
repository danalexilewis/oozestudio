// The server as the desktop app runs it: in its own process, so the window outlives a crash.
import { start } from './server.mjs'

const [folder, models] = process.argv.slice(2)

function finish(code) {
  // Leave a moment for running replies to stop and the last message to arrive.
  setTimeout(() => process.exit(code), 300)
}

try {
  const server = await start(folder, models, Number(process.env.PORT))
  process.parentPort.on('message', ({ data }) => {
    if (data !== 'stop') return
    server.close()
    server.closeAllConnections()
    finish(0)
  })
  process.parentPort.postMessage({ ready: true, port: server.address().port })
} catch (error) {
  process.parentPort.postMessage({ ready: false, code: error.code, message: error.message })
  finish(1)
}
