import type { ServerStatus } from '../bridge.ts'

export function computerName(platform: string) {
  if (platform === 'darwin') return 'This Mac'
  return 'This PC'
}

export function serverWords(status: ServerStatus) {
  if (status === 'running')
    return {
      short: 'Running',
      title: 'Oozestudio is running',
      note: 'Closing this window leaves it running.',
    }
  if (status === 'starting') return { short: 'Starting', title: 'Starting…', note: '' }
  if (status === 'stopping') return { short: 'Stopping', title: 'Stopping…', note: '' }
  if (status === 'failed')
    return { short: 'Needs attention', title: 'Oozestudio couldn’t start', note: '' }
  return {
    short: 'Stopped',
    title: 'Oozestudio is stopped',
    note: 'Your library still opens. Chat, PC jobs and your phone wait until you start it.',
  }
}
