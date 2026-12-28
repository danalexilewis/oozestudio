import { z } from 'zod'
const text = z.string()
const id = z.string().uuid()
const image = z.string().regex(/^(data:image\/|$)/)
const localFile = z.string().regex(/^(data:|$)/)
const part = z.object({
  id,
  name: text,
  chosen: id.optional(),
  reason: text,
  quantity: z.int().positive(),
})
const project = z.object({
  id,
  title: text.trim().min(1),
  goal: text,
  next: text,
  pinned: z.boolean(),
  archived: z.boolean(),
  parts: part.array().min(1),
  needsMeasure: z.boolean(),
  cover: image,
  // How the project is recognised. Without these, its name suggests an icon.
  icon: text.optional(),
  colour: text.optional(),
  picture: image.optional(),
})
const item = z.object({
  id,
  model: id,
  name: text,
  kind: text,
  source: text,
  tags: text,
  links: id.array(),
  hash: text,
  body: localFile,
  points: z.number().array().max(18000).optional(),
  thumb: image,
  pc: text,
  settings: text,
})
const filament = z.object({ material: text, colour: text })
const profile = z.object({
  printer: text,
  nozzle: text,
  plate: text,
  material: text,
  volume: text,
  // The filament on the last order slip. The next slip starts with it.
  colour: text.optional(),
  // What the person says is loaded, until they add a printer. Then each printer has its own.
  loaded: filament.array().optional(),
  machine: text.optional(),
  firmware: text.optional(),
  connection: text.optional(),
})
const printer = z.object({
  id,
  name: text.trim().min(1),
  // Which silhouette stands for it. One this version doesn't know is drawn as a plain box.
  shape: text,
  loaded: filament.array(),
})
const job = z.object({
  id,
  revision: id,
  hash: text,
  size: z.number().array().optional(),
  action: text,
  status: text,
  history: text.array(),
  output: localFile,
  name: text,
  settings: profile,
  parameter: text,
})
const attempt = z.object({
  id,
  project: id,
  revision: id,
  outcome: text,
  settings: text,
  notes: text,
  photo: image,
  time: text,
  previous: id.optional(),
})
export const tableId = 'libraries'
export const librariesTable = z.strictObject({
  id,
  generation: z.int().default(0),
  version: z.literal(1),
  sample: z.boolean(),
  projects: project.array(),
  items: item.array(),
  order: id.array(),
  printQueue: z
    .array(
      z.object({
        id,
        project: id,
        revision: id,
        quantity: z.int().positive(),
        // Slips saved before 0.6 have none of these. No state means waiting.
        filament: filament.optional(),
        note: text.optional(),
        nozzle: text.optional(),
        plate: text.optional(),
        state: z.enum(['waiting', 'printing']).optional(),
        // The printer it is on, while it prints.
        printer: id.optional(),
      }),
    )
    .optional(),
  jobs: job.array(),
  attempts: attempt.array(),
  profile: profile.extend({ printers: printer.array().optional() }),
  simulations: z.array(z.object({ id, revision: id, events: text.array() })),
})
export type Filament = z.infer<typeof filament>
export type Printer = z.infer<typeof printer>
export type Library = z.infer<typeof librariesTable>
export type Project = z.infer<typeof project>
export type Item = z.infer<typeof item>
export type Part = z.infer<typeof part>
export type Job = z.infer<typeof job>
export type Profile = z.infer<typeof profile>
export type Attempt = z.infer<typeof attempt>

export type PrintQueueEntry = NonNullable<Library['printQueue']>[number]
