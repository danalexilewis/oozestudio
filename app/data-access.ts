import { librariesModel } from './data-access/libraries.data.ts'
import type { Store } from './storage.ts'

// Every data access function in the app.
export function models(data: Store) {
  return { ...librariesModel(data) }
}
export type Models = ReturnType<typeof models>

// An operation can only call the data access functions it names here.
export function operation<K extends keyof Models, I, O>(
  uses: K[],
  run: (db: Pick<Models, K>, input: I) => O,
) {
  return {
    uses,
    bind(db: Pick<Models, K>) {
      const granted = Object.fromEntries(uses.map((key) => [key, db[key]])) as Pick<Models, K>
      return (input: I) => run(granted, input)
    },
  }
}
