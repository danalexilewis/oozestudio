export type ConnectedDevice = { id: string; label: string; library: string; owner: boolean }
export type ChatProject = { id: string; title: string }
export type ProviderChoice = { id: string; label: string; available: boolean }
export type ChatSummary = {
  id: string
  project: string
  title: string
  provider: string
  updated: number
}
export type ChatHome = {
  device: ConnectedDevice
  projects: ChatProject[]
  sample: boolean
  providers: ProviderChoice[]
  conversations: ChatSummary[]
}
export type Candidate = {
  id: string
  library: string
  project: string
  sample: boolean
  provider: string
  name: string
  sourceName: string
  source: string
  sourceHash: string
  hash: string
  fromOpening: number
  opening: number
  thumb: string
}
export type ChatTurn = {
  id: string
  text: string
  status: 'queued' | 'working' | 'done' | 'failed' | 'stopped' | 'uncertain'
  reply: string
  error: string
  results: Candidate[]
}
export type Conversation = ChatSummary & {
  library: string
  sample: boolean
  version: number
  nativeSession?: string
  turns: ChatTurn[]
}
export type PendingMessage = { id: string; text: string }
