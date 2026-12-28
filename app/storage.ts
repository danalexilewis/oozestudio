import { newId } from './id.ts'
import type { Library } from './models/libraries.model.ts'
export type Store = { libraries: Library[] }
export function empty(sample = false): Library {
  return {
    id: newId(),
    generation: 0,
    version: 1,
    sample,
    projects: [],
    items: [],
    order: [],
    jobs: [],
    attempts: [],
    simulations: [],
    profile: { printer: '', nozzle: '', plate: '', material: '', volume: '' },
  }
}
