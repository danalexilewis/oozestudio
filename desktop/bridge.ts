// What the control panel can see and ask for. The library page gets none of this.
export type ServerStatus = 'stopped' | 'starting' | 'running' | 'stopping' | 'failed'

export type PanelState = {
  platform: string
  version: string
  tab: string
  server: { status: ServerStatus; message: string; since: string; address: string }
  models: string
  phone: string
  startAtSignIn: boolean
  canStartAtSignIn: boolean
  update: { status: 'unknown' | 'checking' | 'current' | 'available' | 'failed'; version: string }
}

export type LogEvent = {
  time: string
  area: string
  level: 'info' | 'problem'
  event: string
  detail: string
}

export type Bridge = {
  state: () => Promise<PanelState>
  watch: (changed: (state: PanelState) => void) => void
  logs: () => Promise<LogEvent[]>
  // Rejects with a reason the person can act on.
  run: (command: string, value?: unknown) => Promise<void>
}

declare global {
  interface Window {
    oozestudio: Bridge
  }
}
