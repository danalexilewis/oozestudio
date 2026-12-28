export type PreviewTarget = {
  name: string
  kind: string
  body?: string
  thumb?: string
  points?: number[]
  load?: () => Promise<string>
}
